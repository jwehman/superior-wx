"use strict";

(() => {

    const TZ = "America/Denver";
    const finite = Number.isFinite;

    let savedScroll = 0;
    let synchronizing = false;

    function synchronizeScroll(root) {

        const panels = Array.from(
            root.querySelectorAll(".wx15-scroll")
        );

        panels.forEach(panel => {

            panel.scrollLeft = savedScroll;

            panel.addEventListener("scroll", () => {

                if (synchronizing) return;

                const position = panel.scrollLeft;

                if (Math.abs(position-savedScroll) < 1)
                    return;

                synchronizing = true;
                savedScroll = position;

                panels.forEach(other => {

                    if (other !== panel)
                        other.scrollLeft = position;
                });

                synchronizing = false;

            }, {passive:true});
        });
    }


    const esc = v => String(v ?? "").replace(
        /[&<>"']/g,
        c => ({
            "&":"&amp;",
            "<":"&lt;",
            ">":"&gt;",
            '"':"&quot;",
            "'":"&#39;"
        })[c]
    );

    function localDate(v) {

        return new Intl.DateTimeFormat("en-CA", {
            timeZone: TZ,
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date(v));
    }

    function addDays(date, days) {

        const d = new Date(date + "T12:00:00Z");

        d.setUTCDate(d.getUTCDate() + days);

        return d.toISOString().slice(0,10);
    }

    function label(date) {

        return new Intl.DateTimeFormat("en-US", {
            timeZone: TZ,
            weekday: "short",
            month: "numeric",
            day: "numeric"
        }).format(new Date(date + "T12:00:00Z"));
    }

    function value(v, suffix="", decimals=0) {

        return finite(v)
            ? v.toFixed(decimals) + suffix
            : "—";
    }

    function condition(code) {

        if (!finite(code)) return ["—","Unavailable"];
        if (code === 0) return ["☀️","Clear"];
        if (code === 1) return ["🌤️","Mostly clear"];
        if (code === 2) return ["⛅","Partly cloudy"];
        if (code === 3) return ["☁️","Overcast"];
        if (code <= 48) return ["🌫️","Fog"];
        if (code <= 57) return ["🌦️","Drizzle"];
        if (code <= 67) return ["🌧️","Rain"];
        if (code <= 77) return ["❄️","Snow"];
        if (code <= 82) return ["🌧️","Showers"];
        if (code <= 86) return ["🌨️","Snow showers"];

        return ["⛈️","Thunderstorms"];
    }

    function nwsCondition(period) {

        if (!period) return ["—","Unavailable"];

        const text = period.shortForecast || "";
        const s = text.toLowerCase();

        if (/thunder/.test(s)) return ["⛈️",text];
        if (/snow|flurr/.test(s)) return ["🌨️",text];
        if (/rain|shower/.test(s)) return ["🌧️",text];
        if (/fog/.test(s)) return ["🌫️",text];
        if (/partly|mostly sunny/.test(s))
            return ["⛅",text];
        if (/cloud/.test(s)) return ["☁️",text];
        if (/sunny|clear/.test(s)) return ["☀️",text];

        return ["🌤️",text];
    }

    // Wind wording for the 15-day cards. Thresholds are our own choice, loosely
    // following NWS wording (breezy about 15, windy about 20, very windy about 30 mph).
    function windLevel(wind, gust) {

        const w = finite(wind) ? wind : 0;
        const g = finite(gust) ? gust : 0;

        if (w >= 30 || g >= 50) return "very windy";
        if (w >= 20 || g >= 40) return "windy";
        if (w >= 15 || g >= 30) return "breezy";

        return "";
    }

    // The card's precipitation chance is the highest hourly chance of the whole
    // calendar day, but the NWS daytime text only covers the day. When an hour
    // reaches 30% (our threshold; NWS says "chance" from 30%) and the daytime
    // text is dry, name the wet hours too: "Sunny, then chance light snow after 7 PM".
    function dayCondition(period, hours) {

        const base = nwsCondition(period);
        const wetWords = /thunder|snow|flurr|rain|shower|drizzle|sleet|freezing/i;

        if (wetWords.test(base[1])) return base;

        let wettest = null;

        for (const h of hours || []) {

            const pop = h.probabilityOfPrecipitation?.value;

            if (finite(pop) && pop >= 30 && wetWords.test(h.shortForecast || "")
                && (!wettest || pop > wettest.pop)) {

                wettest = {pop, text: h.shortForecast, start: h.startTime};
            }
        }

        if (!wettest) return base;

        const at = new Date(wettest.start).toLocaleTimeString("en-US",
            {hour:"numeric", timeZone:TZ});

        // first wet hour at that chance or more, for the "after" time
        const first = (hours || []).find(h =>
            finite(h.probabilityOfPrecipitation?.value)
            && h.probabilityOfPrecipitation.value >= 30
            && wetWords.test(h.shortForecast || ""));

        const after = first
            ? new Date(first.startTime).toLocaleTimeString("en-US",
                  {hour:"numeric", timeZone:TZ})
            : at;

        const wet = nwsCondition({shortForecast: wettest.text});

        return [wet[0],
                base[1] + ", then " + wettest.text.toLowerCase() + " after " + after];
    }

    function disagreement(v) {

        if (!finite(v)) return "#d1d5db";
        if (v < 3) return "#86efac";
        if (v < 7) return "#fde68a";
        if (v <= 12) return "#fdba74";

        return "#fca5a5";
    }

    function durationHours(v) {

        const m = String(v || "").match(
            /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
        );

        if (!m) return null;

        return Number(m[1] || 0)*24
             + Number(m[2] || 0)
             + Number(m[3] || 0)/60
             + Number(m[4] || 0)/3600;
    }

    function gridValues(forecast, key, date) {

        const series = forecast.grid?.series?.[key];

        if (!series?.values) return null;

        const unit = String(series.unit || "");

        const factor = unit.endsWith(":km_h-1")
            ? 0.621371192
            : unit.endsWith(":m_s-1")
                ? 2.23693629
                : null;

        if (factor === null) return null;

        const values = [];

        for (const p of series.values) {

            if (!finite(p.value)) continue;

            const [start,duration] =
                String(p.validTime || "").split("/");

            const a = Date.parse(start);
            const hours = durationHours(duration);

            if (!finite(a) || !hours) continue;

            for (let h=0; h<hours; h++) {

                if (localDate(a+h*3600000) === date) {

                    values.push(p.value*factor);
                    break;
                }
            }
        }

        return values.length
            ? Math.max(...values)
            : null;
    }


    function weatherIcon(text, wind = "") {

        const t = String(text || "").toLowerCase();
        const wet = /thunder|snow|flurr|rain|shower|drizzle|fog/.test(t);
        const gusty = !wet && (wind === "windy" || wind === "very windy");

        const sun = `
            <circle cx="24" cy="24" r="9"
                    fill="#ffda83"/>
            <g stroke="#ffda83"
               stroke-width="2.6"
               stroke-linecap="round">
                <path d="M24 5V10 M24 38V43
                         M5 24H10 M38 24H43
                         M10 10L14 14 M34 34L38 38
                         M10 38L14 34 M34 14L38 10"/>
            </g>`;

        const cloud = `
            <path d="M12 32
                     C3 32 4 20 13 19
                     C15 8 32 8 35 20
                     C48 20 48 34 36 34
                     H12Z"
                  fill="#e2e8f0"/>`;

        let body;

        if (gusty) {

            const lineColor = wind === "very windy" ? "#fbbf24" : "#f1f5f9";
            const small = /cloud|overcast/.test(t) && !/partly|mostly sunny|mostly clear/.test(t)
                ? `<g transform="translate(14,-2) scale(.62)">${cloud}</g>`
                : `<g transform="translate(26,-3) scale(.55)">${sun}</g>`;

            body = small + `
                <g fill="none"
                   stroke="${lineColor}"
                   stroke-width="3.2"
                   stroke-linecap="round">
                    <path d="M4 24H30 C40 24 40 14 32 16"/>
                    <path d="M2 33H38 C47 33 47 45 37 43"/>
                    <path d="M8 42H24"/>
                </g>`;

        } else if (/thunder/.test(t)) {

            body = cloud + `
                <path d="M25 30L17 42H25L20 49
                         L35 35H27L31 30Z"
                      fill="#fde68a"/>`;

        } else if (/snow|flurr/.test(t)) {

            body = cloud + `
                <g stroke="#fff"
                   stroke-width="2"
                   stroke-linecap="round">
                    <path d="M15 37V45 M11 41H19
                             M26 35V43 M22 39H30
                             M37 39V47 M33 43H41"/>
                </g>`;

        } else if (/rain|shower|drizzle/.test(t)) {

            body = cloud + `
                <g stroke="#a5e7ff"
                   stroke-width="3"
                   stroke-linecap="round">
                    <path d="M14 38L11 44
                             M26 38L23 44
                             M38 38L35 44"/>
                </g>`;

        } else if (/fog/.test(t)) {

            body = `
                <g stroke="#e2e8f0"
                   stroke-width="4"
                   stroke-linecap="round">
                    <path d="M8 16H40
                             M4 25H44
                             M10 34H38"/>
                </g>`;

        } else if (
            /partly|mostly sunny|mostly clear/.test(t)
        ) {

            body = `
                <g transform="translate(-7,-7) scale(.85)">
                    ${sun}
                </g>
                <g transform="translate(3,7) scale(.9)">
                    ${cloud}
                </g>`;

        } else if (/cloud|overcast/.test(t)) {

            body = cloud;

        } else if (/sunny|clear/.test(t)) {

            body = sun;

        } else {

            body = `
                <text x="24" y="30"
                      text-anchor="middle"
                      fill="#e2e8f0"
                      font-size="22">—</text>`;
        }

        return `
            <svg class="wx15-weather-svg"
                 viewBox="0 0 48 50"
                 aria-label="${esc(text)}"
                 role="img">
                ${body}
            </svg>`;
    }

    function dailyCard(d) {


        const [icon,baseText] = d.condition;
        const wind = windLevel(d.wind, d.gust);
        // wind goes before any "then ..." part: "Sunny, windy, then chance light snow after 7 PM"
        const cut = baseText.indexOf(", then ");
        const text = wind && !new RegExp(wind, "i").test(baseText)
            ? (cut >= 0
                ? baseText.slice(0, cut) + ", " + wind + baseText.slice(cut)
                : baseText + ", " + wind)
            : baseText;

        return `
            <article class="wx15-card
                ${d.source === "GFS" ? "wx15-model" : ""}">

                <div class="wx15-date">
                    ${esc(d.lead === 0 ? "Today" : label(d.date))}
                </div>

                <div class="wx15-lead">
                    D+${d.lead} · ${esc(d.source)}
                </div>

                <div class="wx15-icon"
                     title="${esc(text)}">${weatherIcon(baseText, wind)}</div>

                <div class="wx15-condition">
                    ${esc(text)}
                </div>

                <div class="wx15-temperature">
                    <strong>${value(d.high,"°")}</strong>
                    <span>${value(d.low,"°")}</span>
                </div>

                <div class="wx15-data">
                    Precip. chance ${value(d.pop,"%")}
                </div>

                <div class="wx15-data">
                    QPF ${value(d.precip,"″",2)}
                </div>

                <div class="wx15-data">
                    Wind ${value(d.wind," mph")}
                </div>

                <div class="wx15-data">
                    Gust ${value(d.gust," mph")}
                </div>

                <div class="wx15-spread"
                     style="color:${disagreement(d.spread)}">

                    Model high spread
                    ${value(d.spread,"°",1)}

                </div>

            </article>`;
    }


    function chart(title, days, fields, unit, decimals=0) {

        const values = days.flatMap(d =>
            fields.map(f => d[f.key])
        ).filter(finite);

        if (!values.length) {
            return `
                <div class="wx-panel">
                    <div class="wx-panel-title">
                        ${esc(title)}
                    </div>
                    Forecast unavailable.
                </div>`;
        }

        const isTemp = unit === "°F";
        const isPrecip = unit === " in";

        const STEP = 135;
        const W = days.length * STEP;
        const H = 218;
        const T = 26;
        const B = 43;
        const plotH = H-T-B;

        let min = isTemp
            ? Math.floor(Math.min(...values)/10)*10
            : 0;

        let max = isTemp
            ? Math.ceil(Math.max(...values)/10)*10
            : isPrecip
                ? Math.max(.1,Math.max(...values)*1.25)
                : Math.max(
                    20,
                    Math.ceil(Math.max(...values)/10)*10
                  );

        if (max <= min) max = min+10;

        const X = i => i*STEP+STEP/2;

        const Y = v =>
            T+(max-v)/(max-min)*plotH;

        let svg = "";

        // Subtle extended-model background shading.
        days.forEach((d,i) => {

            if (d.source === "GFS" && !isPrecip) {

                svg += `
                    <rect x="${i*STEP}"
                          y="0"
                          width="${STEP}"
                          height="${H}"
                          fill="#101a36"
                          opacity=".14"/>`;
            }
        });

        // Horizontal reference lines.
        for (let i=0; i<=4; i++) {

            const v = min+(max-min)*i/4;
            const y = Y(v);

            svg += `
                <line x1="0" x2="${W}"
                      y1="${y}" y2="${y}"
                      stroke="white"
                      stroke-opacity=".15"/>
                <text x="5"
                      y="${y-4}"
                      fill="white"
                      opacity=".55"
                      font-size="9">
                    ${value(v,unit,isPrecip?2:0)}
                </text>`;
        }

        // Vertical boundaries and date labels.
        days.forEach((d,i) => {

            const x = X(i);

            svg += `
                <line x1="${i*STEP}" x2="${i*STEP}"
                      y1="${T}" y2="${H-B}"
                      stroke="white"
                      stroke-opacity=".07"/>

                <text x="${x}" y="${H-22}"
                      text-anchor="middle"
                      fill="white"
                      font-size="12">
                    ${esc(d.lead===0?"Today":label(d.date))}
                </text>

                <text x="${x}" y="${H-7}"
                      text-anchor="middle"
                      fill="white"
                      opacity=".65"
                      font-size="10">
                    ${esc(d.source)}
                </text>`;
        });

        if (isPrecip) {

            // Discrete daily accumulation bars.
            days.forEach((d,i) => {

                const field = fields[0];
                const v = d[field.key];

                if (!finite(v)) {

                    svg += `
                        <text x="${X(i)}"
                              y="${H-B-8}"
                              text-anchor="middle"
                              fill="white">—</text>`;
                    return;
                }

                const y = Y(v);
                const barHeight = Math.max(0,Y(0)-y);

                svg += `
                    <rect x="${X(i)-22}"
                          y="${y}"
                          width="44"
                          height="${barHeight}"
                          rx="4"
                          fill="${field.color}">
                        <title>
                            ${esc(label(d.date))}:
                            ${value(v,unit,decimals)}
                        </title>
                    </rect>

                    <text x="${X(i)}"
                          y="${y-7}"
                          text-anchor="middle"
                          fill="white"
                          font-size="12">
                        ${value(v,"",decimals)}
                    </text>`;
            });

        } else {

            fields.forEach((field,fi) => {

                let path = "";
                let active = false;

                // Missing forecasts break the line.
                days.forEach((d,i) => {

                    const v = d[field.key];

                    if (!finite(v)) {
                        active = false;
                        return;
                    }

                    path +=
                        `${active?" L":" M"} ${X(i)} ${Y(v)}`;

                    active = true;
                });

                svg += `
                    <path d="${path}"
                          fill="none"
                          stroke="${field.color}"
                          stroke-width="3"
                          stroke-linecap="round"
                          stroke-linejoin="round"/>`;

                days.forEach((d,i) => {

                    const v = d[field.key];

                    if (!finite(v)) return;

                    const x = X(i);
                    const y = Y(v);

                    svg += `
                        <circle cx="${x}" cy="${y}"
                                r="4"
                                fill="${field.color}">
                            <title>
                                ${esc(label(d.date))}
                                ${esc(field.name)}:
                                ${value(v,unit,decimals)}
                            </title>
                        </circle>

                        <text x="${x}"
                              y="${y+(fi===0?-10:17)}"
                              text-anchor="middle"
                              fill="${field.color}"
                              font-size="12"
                              font-weight="650">
                            ${value(v,"",decimals)}
                        </text>`;
                });
            });
        }

        return `
            <div class="wx-panel wx15-panel">

                <div class="wx-panel-title">
                    ${esc(title)}
                </div>

                <div class="wx15-legend">

                    ${fields.map(f=>`
                        <span>
                            <i style="background:${f.color}"></i>
                            ${esc(f.name)}
                        </span>
                    `).join("")}

                </div>

                <div class="wx15-scroll">

                    <svg class="wx15-chart-svg"
                         width="${W}"
                         height="${H}"
                         viewBox="0 0 ${W} ${H}"
                         role="img"
                         aria-label="${esc(title)}">

                        ${svg}

                    </svg>

                </div>

            </div>`;
    }

    window.renderExtendedForecast = async function(nws,hourly) {

        const root = document.getElementById("wxExtended");

        if (!root) return;



        try {

            const response = await fetch(
                "extended_forecast.json?t=" + Date.now(),
                {cache:"no-store"}
            );

            if (!response.ok)
                throw new Error("Extended forecast unavailable");

            const ext = await response.json();

            const gfs = ext.providers?.gfs || {};
            const ecmwf = ext.providers?.ecmwf || {};

            const gm = new Map(
                (gfs.days || []).map(d => [d.target_date,d])
            );

            const em = new Map(
                (ecmwf.days || []).map(d => [d.target_date,d])
            );

            const today = localDate(Date.now());

            const periods = nws.daily?.periods || [];

            const days = [];

            for (let lead=0; lead<15; lead++) {

                const date = addDays(today,lead);
                const g = gm.get(date) || {};
                const e = em.get(date) || {};

                const nh = hourly.filter(p =>
                    localDate(p.startTime) === date
                );

                const temps = nh
                    .map(p => p.temperature)
                    .filter(finite);

                const np = periods.find(p =>
                    p.isDaytime &&
                    localDate(p.startTime) === date &&
                    Date.parse(p.endTime) > Date.now()
                );

                const pops = nh
                    .map(p => p.probabilityOfPrecipitation?.value)
                    .filter(finite);

                const useNWS =
                    lead < 7 && (np || temps.length > 0);

                days.push({

                    date,
                    lead,

                    source: useNWS ? "NWS" :
                        (gm.has(date) ? "GFS" : "—"),

                    high: useNWS
                        ? (np?.temperature ??
                           (temps.length
                               ? Math.max(...temps)
                               : null))
                        : g.high_f,

                    low: useNWS
                        ? (temps.length
                               ? Math.min(...temps)
                               : null)
                        : g.low_f,

                    condition: useNWS
                        ? dayCondition(np || nh[0], nh)
                        : condition(g.weather_code),

                    pop: useNWS && pops.length
                        ? Math.max(...pops)
                        : null,

                    // Keep precipitation model-specific.
                    precip: g.precipitation_in,

                    wind: useNWS
                        ? gridValues(nws,"windSpeed",date)
                        : g.wind_max_mph,

                    gust: useNWS
                        ? gridValues(nws,"windGust",date)
                        : g.gust_max_mph,

                    spread:
                        finite(g.high_f) && finite(e.high_f)
                            ? Math.abs(g.high_f-e.high_f)
                            : null
                });
            }

            const stale = [gfs,ecmwf].some(p => {

                const stamp = Date.parse(p.retrieved_at);

                return !finite(stamp) ||
                    Date.now()-stamp > 180*60000;
            });

            root.innerHTML = `

                <div class="wx-panel wx15-panel">

                    <div class="wx-panel-title">
                        15-day forecast · Scroll horizontally →
                    </div>

                    ${stale ? `
                        <div class="wx-warning">
                            Extended model data may be stale
                            or unavailable.
                        </div>
                    ` : ""}

                    <div class="wx15-scroll">

                        <div class="wx15-cards">
                            ${days.map(dailyCard).join("")}
                        </div>

                    </div>

                    <div class="wx-chart-caption">
                        NWS near-term outlook; NOAA GFS extended
                        outlook. QPF is GFS throughout.
                        NWS lows reflect available remaining
                        hourly coverage. Model days use
                        calendar-day extrema.
                    </div>

                </div>

                ${chart(
                    "15-day temperature outlook",
                    days,
                    [
                        {key:"high",name:"High",color:"#ffb86b"},
                        {key:"low",name:"Low",color:"#8ed9ff"}
                    ],
                    "°F"
                )}

                ${chart(
                    "15-day liquid precipitation · GFS",
                    days.map(d => ({...d,source:"GFS"})),
                    [
                        {
                            key:"precip",
                            name:"Liquid equivalent",
                            color:"#83d9ff"
                        }
                    ],
                    " in",
                    2
                )}

                ${chart(
                    "15-day wind and gust outlook",
                    days,
                    [
                        {
                            key:"wind",
                            name:"Sustained",
                            color:"#a5f3d0"
                        },
                        {
                            key:"gust",
                            name:"Gust",
                            color:"#ffb36b"
                        }
                    ],
                    " mph"
                )}

                <div class="wx-footer">

                    Extended forecasts:
                    NOAA GFS and ECMWF via
                    <a href="https://open-meteo.com/"
                       target="_blank"
                       rel="noopener">Open-Meteo</a>.

                    <br>

                    GFS retrieved:
                    ${esc(gfs.retrieved_at || "Unavailable")}

                    <br>

                    ECMWF retrieved:
                    ${esc(ecmwf.retrieved_at || "Unavailable")}

                    <br>

                    Model high spread is the absolute difference between GFS and ECMWF daily high forecasts. It is not a calibrated
                    probability or confidence interval.

                </div>
            `;


            synchronizeScroll(root);


        } catch (error) {

            root.textContent =
                "Extended forecast unavailable: " +
                error.message;
        }
    };

})();

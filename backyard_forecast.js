"use strict";

(() => {

    const TZ = "America/Denver";

    const esc = value => String(value ?? "")
        .replace(/[&<>"']/g, c => ({
            "&":"&amp;",
            "<":"&lt;",
            ">":"&gt;",
            '"':"&quot;",
            "'":"&#39;"
        })[c]);

    const finite = Number.isFinite;

    const temperature = value =>
        finite(value) ? Math.round(value) + "°" : "—";

    function localDate(value) {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: TZ,
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date(value));
    }

    function hourLabel(value) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: TZ,
            hour: "numeric",
            hour12: true
        }).format(new Date(value));
    }

    function dayLabel(value) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: TZ,
            weekday: "short"
        }).format(new Date(value));
    }

    function pop(period) {
        const value =
            period?.probabilityOfPrecipitation?.value;

        return finite(value) ? value : null;
    }


    function windColor(speed) {

        if (!finite(speed)) return "#ffffff";
        if (speed >= 60) return "#e9a8ff";
        if (speed >= 50) return "#ff8585";
        if (speed >= 40) return "#ffb36b";
        if (speed >= 30) return "#ffe16b";
        if (speed >= 20) return "#a5e7ff";

        return "#ffffff";
    }

    function windCategory(speed) {

        if (!finite(speed)) return "";
        if (speed >= 60) return "Severe gusts";
        if (speed >= 50) return "Very strong winds";
        if (speed >= 40) return "Strong winds";
        if (speed >= 30) return "Windy";
        if (speed >= 20) return "Breezy";

        return "Light winds";
    }

    function windIcon(color = "#e0f2fe") {

        return `
            <svg class="wx-wind-icon"
                 viewBox="0 0 50 50"
                 role="img"
                 aria-label="Wind">

                <g fill="none"
                   stroke="${color}"
                   stroke-width="3.4"
                   stroke-linecap="round">

                    <path d="M5 14H33
                             C46 14 46 2 36 5"/>

                    <path d="M3 25H41
                             C50 25 50 38 39 36"/>

                    <path d="M9 36H23
                             C33 36 33 48 24 45"/>

                </g>
            </svg>`;
    }

    let windForecast = [];

    function windDuration(value) {

        const m = String(value || "").match(
            /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
        );

        if (!m) return 0;

        return (
            Number(m[1] || 0)*86400 +
            Number(m[2] || 0)*3600 +
            Number(m[3] || 0)*60 +
            Number(m[4] || 0)
        )*1000;
    }

    function windIntervals(forecast, key) {

        const series = forecast.grid?.series?.[key];

        if (!series?.values) return [];

        const unit = String(series.unit || "");

        let factor;

        if (key === "windDirection") {

            if (!unit.includes("degree")) return [];

            factor = 1;

        } else if (unit.endsWith(":km_h-1")) {

            factor = 0.621371192;

        } else if (unit.endsWith(":m_s-1")) {

            factor = 2.23693629;

        } else {

            return [];
        }

        return series.values.map(p => {

            const [start,duration] =
                String(p.validTime || "").split("/");

            const a = Date.parse(start);
            const b = a + windDuration(duration);

            return {
                start: a,
                end: b,
                value: finite(p.value)
                    ? p.value*factor
                    : null
            };

        }).filter(p =>
            finite(p.start) &&
            finite(p.end) &&
            p.end > p.start &&
            finite(p.value)
        );
    }

    function windAt(intervals, time) {

        return intervals.find(p =>
            time >= p.start && time < p.end
        )?.value ?? null;
    }

    function compass(degrees) {

        if (!finite(degrees)) return "";

        const directions = [
            "N","NNE","NE","ENE",
            "E","ESE","SE","SSE",
            "S","SSW","SW","WSW",
            "W","WNW","NW","NNW"
        ];

        return directions[
            Math.round(((degrees%360+360)%360)/22.5)%16
        ];
    }

    function buildWindForecast(forecast, hourly) {

        const speeds = windIntervals(forecast,"windSpeed");
        const gusts = windIntervals(forecast,"windGust");
        const directions = windIntervals(forecast,"windDirection");

        return hourly.map(p => {

            const time = Date.parse(p.startTime);

            return {
                time,
                speed: windAt(speeds,time),
                gust: windAt(gusts,time),
                direction: compass(
                    windAt(directions,time)
                ) || p.windDirection || ""
            };

        });
    }

    function hourlyWind(period) {

        // NWS hours carry their own wind; Weather Underground's is looked up.
        if (period?.wind) return period.wind;

        return windForecast.find(w =>
            w.time === Date.parse(period.startTime)
        ) || {};
    }

    function dailyGust(day) {
        return finite(day.gust) ? day.gust : null;
    }

    function windBadge(period) {

        const w = hourlyWind(period);

        const speed = finite(w.speed)
            ? Math.round(w.speed) + " mph"
            : period.windSpeed || "—";

        return `
            <div class="wx-hour-wind">

                <div>
                    ${esc(w.direction || period.windDirection || "")}
                    ${esc(speed)}
                </div>

                ${finite(w.gust) ? `
                    <div class="wx-gust"
                         style="color:${windColor(w.gust)}">
                        G ${Math.round(w.gust)}
                    </div>
                ` : ""}

            </div>`;
    }

    function currentWindPanel(period) {

        const w = hourlyWind(period);

        return `
            <div class="wx-hero-wind">

                ${icon(period)}

                <div>

                    <div class="wx-hero-wind-title">
                        Weather Underground Wind Forecast
                    </div>

                    <div class="wx-hero-wind-speed">
                        ${esc(w.direction || period.windDirection || "")}
                        ${finite(w.speed)
                            ? Math.round(w.speed) + " mph"
                            : esc(period.windSpeed || "—")}
                    </div>

                    ${finite(w.gust) ? `
                        <div style="color:${windColor(w.gust)}">
                            Gusts ${Math.round(w.gust)} mph
                            · ${windCategory(w.gust)}
                        </div>
                    ` : ""}

                </div>
            </div>`;
    }

    function icon(period) {

        const description =
            String(period?.shortForecast || "").toLowerCase();

        const night = period?.isDaytime === false;

        const sun = `
            <circle cx="24" cy="24" r="10" fill="#ffd45a"/>
            <g stroke="#ffd45a" stroke-width="2.5"
               stroke-linecap="round">
                <path d="M24 4v6 M24 38v6 M4 24h6 M38 24h6
                         M10 10l4 4 M34 34l4 4
                         M10 38l4-4 M34 14l4-4"/>
            </g>`;

        const moon = `
            <path d="M31 5
                     A19 19 0 1 0 43 32
                     A17 17 0 0 1 31 5"
                  fill="#f3eac1"/>`;

        const cloud = `
            <path d="M12 33
                     C2 33 2 20 12 19
                     C12 5 32 5 35 18
                     C48 16 51 33 39 33Z"
                  fill="#f1f5f9"/>`;

        let body;

        if (/snow|flurr/.test(description)) {

            body = cloud + `
                <g fill="#e4f5ff">
                    <circle cx="15" cy="39" r="2.2"/>
                    <circle cx="24" cy="44" r="2.2"/>
                    <circle cx="34" cy="39" r="2.2"/>
                </g>`;

        } else if (/thunder/.test(description)) {

            body = cloud + `
                <path d="M25 30L17 42H25L21 49L36 35H27L31 30Z"
                      fill="#ffdc57"/>`;

        } else if (/rain|shower|drizzle/.test(description)) {

            body = cloud + `
                <g stroke="#a4e5ff" stroke-width="3"
                   stroke-linecap="round">
                    <path d="M16 38l-3 6 M26 38l-3 6 M36 38l-3 6"/>
                </g>`;

        } else if (/fog|haze/.test(description)) {

            body = cloud + `
                <g stroke="#e2e8f0" stroke-width="2">
                    <path d="M7 38H41 M12 44H36"/>
                </g>`;

        } else if (/partly|mostly sunny|mostly clear/.test(description)) {

            body = `
                <g transform="translate(-5,-7) scale(.8)">
                    ${night ? moon : sun}
                </g>
                <g transform="translate(7,9) scale(.85)">
                    ${cloud}
                </g>`;

        } else if (/cloud|overcast/.test(description)) {

            body = cloud;

        } else if (/sunny|clear/.test(description)) {

            body = night ? moon : sun;

        } else {

            body = cloud;
        }


        const w = hourlyWind(period);

        const windy =
            /wind|breez|blowing dust/.test(description) ||
            (finite(w.gust) && w.gust >= 30);

        if (windy) {

            if (!/snow|rain|shower|thunder/.test(description)) {

                return windIcon(windColor(w.gust));

            }

        }

        return `
            <svg class="wx-icon"
                 viewBox="0 0 50 50"
                 role="img"
                 aria-label="${esc(period?.shortForecast || "Weather forecast")}">
                ${body}
            </svg>`;
    }

    function renderHourly(periods) {

        return `
            <div class="wx-hourly">
                ${periods.map(p => `
                    <div class="wx-hour">
                        <div class="wx-hour-time">
                            ${esc(hourLabel(p.startTime))}
                        </div>
                        ${icon(p)}
                        <div class="wx-pop">
                            ${pop(p) > 0 ? pop(p) + "%" : ""}
                        </div>
                        <div class="wx-hour-temp">
                            ${temperature(p.temperature)}
                        </div>
                        ${windBadge(p)}
                    </div>
                `).join("")}
            </div>`;
    }

    function makeDays(daily, hourly) {

        const groups = [];

        for (const p of daily) {

            if (p.isDaytime) {

                groups.push({
                    date: p.startTime,
                    day: p,
                    night: null
                });

            } else if (groups.length) {

                groups[groups.length - 1].night = p;

            } else {

                groups.push({
                    date: p.startTime,
                    day: null,
                    night: p
                });
            }
        }

        return groups.slice(0,7).map(group => {

            const date = localDate(group.date);

            const hours = hourly.filter(
                p => localDate(p.startTime) === date
            );

            const temperatures = hours
                .map(p => p.temperature)
                .filter(finite);

            const high = group.day?.temperature ??
                (temperatures.length
                    ? Math.max(...temperatures)
                    : null);

            const low = group.night?.temperature ??
                (temperatures.length
                    ? Math.min(...temperatures)
                    : null);

            const probabilities = [
                pop(group.day), pop(group.night)
            ].filter(finite);

            return {
                ...group,
                hours,
                high,
                low,
                pop: probabilities.length
                    ? Math.max(...probabilities)
                    : null,
                condition: group.day || group.night
            };
        });
    }

    function metric(label,value,detail="") {

        return `
            <div class="wx-metric">
                <div class="wx-metric-label">
                    ${esc(label)}
                </div>
                <div class="wx-metric-value">
                    ${esc(value)}
                </div>
                <div class="wx-metric-detail">
                    ${esc(detail)}
                </div>
            </div>`;
    }

    async function loadForecast() {

        const root =
            document.getElementById("wxForecast");

        if (!root) return;

        try {

            const response = await fetch(
                "wu_outlook.json?t=" + Date.now(),
                {cache:"no-store"}
            );

            if (!response.ok)
                throw new Error("NWS forecast unavailable");

            const f = await response.json();

            const now = Date.now();

            const daily = f.days || [];

            const hourly = (f.hourly?.periods || [])
                .filter(p => Date.parse(p.endTime) > now);

            if (!hourly.length || !daily.length)
                throw new Error("Weather Underground forecast unavailable");

            if (now - Date.parse(f.generated_at) > 3 * 3600000)
                throw new Error("Weather Underground forecast is stale");

            windForecast = hourly.map(p => ({
                time: Date.parse(p.startTime),
                speed: p.windSpeedMph,
                gust: p.windGustMph,
                direction: p.windDirection
            }));

            const current = hourly[0];

            // Actual backyard Tempest observations.
            let observation = null;
            let backyardHistory = [];

            try {

                const obsResponse = await fetch(
                    "backyard.json?t=" + Date.now(),
                    {cache:"no-store"}
                );

                if (obsResponse.ok) {

                    const backyard = await obsResponse.json();
                    observation = backyard.current || null;
                    backyardHistory = [
                        ...(backyard.history_7d || []),
                        ...(backyard.history_24h || [])
                    ];
                }

            } catch (error) {
                console.warn("Tempest observation unavailable");
            }

            const observationAge =
                finite(observation?.epoch)
                    ? (Date.now()/1000 - observation.epoch)/60
                    : null;

            const observed =
                finite(observation?.temperature) &&
                finite(observationAge) &&
                observationAge >= 0 &&
                observationAge <= 30;

            const displayedTemperature = observed
                ? observation.temperature
                : current.temperature;

            const direction = degrees => {

                if (!finite(degrees)) return "";

                return [
                    "N","NNE","NE","ENE",
                    "E","ESE","SE","SSE",
                    "S","SSW","SW","WSW",
                    "W","WNW","NW","NNW"
                ][Math.round(degrees/22.5)%16];
            };

            const observedTime = observed
                ? new Date(observation.epoch*1000)
                    .toLocaleTimeString("en-US",{
                        timeZone:TZ,
                        hour:"numeric",
                        minute:"2-digit"
                    })
                : "";

            const sourceLabel = observed
                ? "Tempest · KCOSUPER57 · " +
                    observedTime + " MT · " +
                    Math.round(observationAge) + " min ago"
                : "Weather Underground current-hour forecast · " +
                    "Tempest unavailable or stale";

            const feelsLike = observed
                ? (
                    observation.temperature <= 50
                    ? observation.wind_chill
                    : observation.heat_index
                  )
                : null;



            let wxYesterdayReading = null;

            if (observed) {
                const localParts = epoch => {
                    const parts = new Intl.DateTimeFormat("en-CA", {
                        timeZone: TZ,
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        hourCycle: "h23"
                    }).formatToParts(new Date(epoch * 1000));

                    return Object.fromEntries(
                        parts.map(p => [p.type, p.value])
                    );
                };

                const currentParts = localParts(observation.epoch);

                const priorDate = new Date(Date.UTC(
                    Number(currentParts.year),
                    Number(currentParts.month) - 1,
                    Number(currentParts.day) - 1
                )).toISOString().slice(0, 10);

                const targetMinute =
                    Number(currentParts.hour) * 60 +
                    Number(currentParts.minute);

                let bestDifference = Infinity;

                for (const reading of backyardHistory) {
                    if (!finite(reading.epoch) ||
                        !finite(reading.temperature)) continue;

                    const parts = localParts(reading.epoch);

                    const date =
                        `${parts.year}-${parts.month}-${parts.day}`;

                    if (date !== priorDate) continue;

                    const minute =
                        Number(parts.hour) * 60 + Number(parts.minute);

                    const difference = Math.abs(minute - targetMinute);

                    if (difference <= 10 &&
                        difference < bestDifference) {
                        wxYesterdayReading = reading;
                        bestDifference = difference;
                    }
                }
            }

            const yesterdayChange = wxYesterdayReading
                ? Math.round(
                    displayedTemperature - wxYesterdayReading.temperature
                  )
                : null;

            const yesterdayLabel = yesterdayChange === null
                ? ""
                : yesterdayChange === 0
                    ? "Same temperature as yesterday"
                    : `${Math.abs(yesterdayChange)}°F ` +
                      (yesterdayChange > 0 ? "warmer" : "cooler") +
                      " than yesterday";

            const yesterdayTime = wxYesterdayReading
                ? new Date(wxYesterdayReading.epoch * 1000)
                    .toLocaleTimeString("en-US", {
                        timeZone: TZ,
                        hour: "numeric",
                        minute: "2-digit"
                    })
                : "";

            const nwsDetailsOpen = Boolean(
                document.getElementById("wxNWSHourlyDetails")?.open
            );

            const days = daily.slice(0,7).map(d => ({
                date: d.date + "T12:00:00Z",
                high: d.high,
                low: d.low,
                pop: d.pop,
                condition: {
                    shortForecast: d.condition || "Cloudy",
                    isDaytime: true
                },
                hours: hourly.filter(
                    p => localDate(p.startTime) ===
                         localDate(d.date + "T12:00:00Z")
                ),
                day: {
                    name: "Weather Underground daily forecast",
                    detailedForecast: d.narrative
                },
                night: null,
                gust: null
            }));

            const today = days[0];

            const allTemperatures = days
                .flatMap(d => [d.low,d.high])
                .filter(finite);

            const min = Math.min(...allTemperatures);
            const max = Math.max(...allTemperatures);
            const range = Math.max(1,max-min);

            const condition =
                current.shortForecast.toLowerCase();

            root.className =
                /snow|flurr/.test(condition) ? "wx-snow" :
                /rain|shower/.test(condition) ? "wx-rain" :
                !current.isDaytime ? "wx-night" :
                /cloud|overcast/.test(condition) ? "wx-cloudy" :
                "";

            const warnings = Object.entries(f.health || {})
                .filter(([key,value]) => value.status !== "ok")
                .map(([key,value]) =>
                    `${key}: ${value.status}`
                );

            let nws = null;

            try {
                const response = await fetch(
                    "operational_forecast.json?t=" + Date.now(),
                    {cache:"no-store"}
                );
                if (response.ok) nws = await response.json();
            } catch (_) {}

            // Weather Underground supplies about one day of hours here. Use the
            // NWS hours for any day where they cover more of it.
            const nwsHours = nws &&
                now - Date.parse(nws.generated_at) <= 3 * 3600000
                ? (nws.hourly?.periods || [])
                    .filter(p => Date.parse(p.endTime) > now)
                : [];

            const nwsWind = nwsHours.length
                ? buildWindForecast(nws, nwsHours) : [];

            const nwsByDay = {};

            nwsHours.forEach((p,i) => {
                (nwsByDay[localDate(p.startTime)] ||= [])
                    .push({...p, wind: nwsWind[i]});
            });

            days.forEach(d => {

                const other = nwsByDay[localDate(d.date)] || [];

                d.hoursSource = "Weather Underground";

                if (other.length > d.hours.length + 1) {
                    d.hours = other;
                    d.hoursSource = "National Weather Service";
                }
            });

            const alerts = (nws?.alerts?.items || [])
                .filter(a =>
                    Date.parse(a.ends || a.expires) > now
                );

            root.innerHTML = `

                <div class="wx-hero">

                    <div class="wx-location">
                        Superior, Colorado
                    </div>

                    <div class="wx-current-temp">
                        ${temperature(displayedTemperature)}
                    </div>

                    <div style="margin:5px 0 12px; line-height:1.7;">
                        ${finite(feelsLike) ? `
                            <div style="font-size:1rem; opacity:.95;">
                                Feels like ${temperature(feelsLike)}F
                            </div>
                        ` : ""}

                        ${yesterdayLabel ? `
                            <div style="font-size:.95rem; opacity:.95;"
                                 title="Tempest observation yesterday at ${esc(yesterdayTime)} MT">
                                ${yesterdayChange > 0 ? "↑" :
                                  yesterdayChange < 0 ? "↓" : "↔"}
                                ${esc(yesterdayLabel)}
                            </div>
                        ` : ""}
                    </div>

                    <div class="wx-current-condition">
                        ${esc(current.shortForecast)}
                    </div>

                    <div class="wx-source">
                        Weather condition from Weather Underground
                    </div>

                    ${currentWindPanel(current)}

                    <div class="wx-high-low">
                        H:${temperature(today.high)}
                        &nbsp;
                        L:${temperature(today.low)}
                    </div>

                    <div class="wx-source">
                        ${esc(sourceLabel)}
                    </div>

                    <div class="wx-source">
                        Weather Underground forecast:
                        ${temperature(current.temperature)}F
                        ${observed
                            ? " · Difference: " +
                              (displayedTemperature -
                               current.temperature > 0 ? "+" : "") +
                              Math.round(
                                  displayedTemperature -
                                  current.temperature
                              ) + "°F"
                            : ""}
                    </div>




                </div>

                ${warnings.length ? `
                    <div class="wx-warning">
                        Forecast data status:
                        ${esc(warnings.join("; "))}
                    </div>` : ""}

                ${alerts.map(a => `
                    <div class="wx-alert">
                        <strong>${esc(a.event)}</strong>
                        <p>${esc(a.headline)}</p>
                        <details>
                            <summary>Alert details</summary>
                            <p>${esc(a.description)}</p>
                            <p>${esc(a.instruction)}</p>
                        </details>
                    </div>
                `).join("")}

                <div class="wx-panel">

                    <div class="wx-panel-title">
                        Next 24 hours · Weather Underground
                    </div>

                    ${renderHourly(hourly.slice(0,24))}

                </div>

                <div class="wx-panel">

                    <div class="wx-panel-title">
                        Seven-day forecast · Weather Underground · Tap a day for details
                    </div>

                    ${days.map((d,i) => {

                        const low = finite(d.low)
                            ? d.low : d.high;

                        const high = finite(d.high)
                            ? d.high : d.low;

                        const left = finite(low)
                            ? (Math.min(low,high)-min)/range*100
                            : 0;

                        const width = finite(high)
                            ? Math.abs(high-low)/range*100
                            : 0;

                        return `

                            <div class="wx-day"
                                 role="button"
                                 tabindex="0"
                                 data-day="${i}"
                                 aria-expanded="false">

                                <div class="wx-day-name">
                                    ${localDate(d.date) ===
                                      localDate(now)
                                      ? "Today"
                                      : dayLabel(d.date)}

                                    ${finite(dailyGust(d)) ? `
                                        <span class="wx-day-gust"
                                              style="color:${windColor(dailyGust(d))}">
                                            G ${Math.round(dailyGust(d))} mph
                                        </span>
                                    ` : ""}

                                </div>

                                ${icon(d.condition)}

                                <div class="wx-pop">
                                    ${d.pop > 0 ? d.pop+"%" : ""}
                                </div>

                                <div class="wx-low">
                                    ${temperature(d.low)}
                                </div>

                                <div class="wx-track">
                                    <div class="wx-range"
                                         style="left:${left}%;
                                         width:${Math.max(2,width)}%">
                                    </div>
                                </div>

                                <div class="wx-high">
                                    ${temperature(d.high)}
                                </div>

                            </div>

                            <div class="wx-day-detail"
                                 id="wxDay${i}" hidden>

                                ${d.hours.length
                                    ? `<div class="wx-hours-source">Hourly forecast: ${esc(d.hoursSource)}</div>` +
                                      renderHourly(d.hours)
                                    : "Hourly forecast unavailable."}

                                ${[d.day,d.night]
                                    .filter(Boolean)
                                    .map(p => `
                                        <div class="wx-narrative">
                                            <strong>${esc(p.name)}</strong>
                                            <br>
                                            ${esc(p.detailedForecast)}
                                        </div>
                                    `).join("")}

                            </div>
                        `;
                    }).join("")}

                </div>

                <div id="wxExtended"></div>
                
                <div id="wxExtended"></div>

                <div class="wx-metric-grid">

                    ${metric(
                        "Wind",
                        observed &&
                        finite(observation.wind_speed)
                            ? Math.round(
                                observation.wind_speed
                              ) + " mph"
                            : current.windSpeed || "—",

                        observed &&
                        finite(observation.wind_speed)
                            ? (
                                observation.wind_speed < 1
                                ? "Calm"
                                : direction(
                                    observation.wind_direction
                                  )
                              ) +
                              (finite(observation.wind_gust)
                                ? " · Gust " +
                                  Math.round(
                                    observation.wind_gust
                                  ) + " mph"
                                : "") + " · Tempest"
                            : (current.windDirection || "") +
                              " · Weather Underground forecast"
                    )}

                    ${metric(
                        "Humidity",
                        observed &&
                        finite(observation.humidity)
                            ? observation.humidity+"%"
                            : finite(
                                current.relativeHumidity?.value
                              )
                                ? current.relativeHumidity.value+"%"
                                : "—",

                        observed &&
                        finite(observation.humidity)
                            ? "Tempest observation"
                            : "Weather Underground hourly forecast"
                    )}

                    ${metric(
                        "Precipitation",
                        finite(pop(current))
                            ? pop(current)+"%"
                            : "—",
                        "Current-hour probability"
                    )}

                    ${metric(
                        "Dew point",
                        observed &&
                        finite(observation.dew_point)
                            ? temperature(
                                observation.dew_point
                              )+"F"
                            : finite(current.dewpoint?.value)
                                ? temperature(
                                    current.dewpoint.value*1.8+32
                                  )+"F"
                                : "—",

                        observed &&
                        finite(observation.dew_point)
                            ? "Tempest observation"
                            : "Weather Underground hourly forecast"
                    )}

                </div>

                <div class="wx-footer">

                    Forecast provided by The Weather Company
                    / Weather Underground.
                    <br>
                    Retrieved:
                    ${esc(new Date(f.generated_at)
                        .toLocaleString("en-US",{timeZone:TZ}))}
                    Mountain Time.
                    <br>
                    Official alerts from
                    <a href="https://www.weather.gov/bou/"
                       target="_blank" rel="noopener">NWS Boulder</a>.
                </div>
            `;


            if (window.renderExtendedForecast && nws) {
                const nwsHourly = (nws.hourly?.periods || [])
                    .filter(p => Date.parse(p.endTime) > now);
                window.renderExtendedForecast(nws, nwsHourly);
            }

            root.querySelectorAll("[data-day]").forEach(row => {

                const toggle = () => {

                    const detail = document.getElementById(
                        "wxDay" + row.dataset.day
                    );

                    detail.hidden = !detail.hidden;

                    row.setAttribute(
                        "aria-expanded",
                        String(!detail.hidden)
                    );
                };

                row.addEventListener("click",toggle);

                row.addEventListener("keydown",event => {
                    if (event.key === "Enter" ||
                        event.key === " ") {
                        event.preventDefault();
                        toggle();
                    }
                });
            });

        } catch(error) {

            root.textContent =
                "Weather forecast unavailable: " + error.message;
        }
    }

    window.loadBackyardForecast = loadForecast;

    loadForecast();

    setInterval(loadForecast,600000);

})();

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
                        <div class="wx-source">
                            ${esc(p.windSpeed || "")}
                        </div>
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
                "operational_forecast.json?t=" + Date.now(),
                {cache:"no-store"}
            );

            if (!response.ok)
                throw new Error("NWS forecast unavailable");

            const f = await response.json();

            const now = Date.now();

            const daily = (f.daily?.periods || [])
                .filter(p => Date.parse(p.endTime) > now);

            const hourly = (f.hourly?.periods || [])
                .filter(p => Date.parse(p.endTime) > now);

            if (!hourly.length || !daily.length)
                throw new Error("Forecast has expired");

            const current = hourly[0];

            // Actual backyard Tempest observations.
            let observation = null;

            try {

                const obsResponse = await fetch(
                    "backyard.json?t=" + Date.now(),
                    {cache:"no-store"}
                );

                if (obsResponse.ok) {

                    const backyard = await obsResponse.json();
                    observation = backyard.current || null;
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
                : "NWS current-hour forecast · " +
                    "Tempest unavailable or stale";

            const feelsLike = observed
                ? (
                    observation.temperature <= 50
                    ? observation.wind_chill
                    : observation.heat_index
                  )
                : null;


            const days = makeDays(daily,hourly);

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

            const alerts = (f.alerts?.items || [])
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

                    <div class="wx-current-condition">
                        ${esc(current.shortForecast)}
                    </div>

                    <div class="wx-source">
                        Weather condition from NWS
                    </div>

                    <div class="wx-high-low">
                        H:${temperature(today.high)}
                        &nbsp;
                        L:${temperature(today.low)}
                    </div>

                    <div class="wx-source">
                        ${esc(sourceLabel)}
                    </div>

                    <div class="wx-source">
                        NWS forecast:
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

                    ${finite(feelsLike) &&
                      Math.abs(feelsLike -
                               displayedTemperature) >= 1
                        ? `<div class="wx-source">
                               Feels like
                               ${temperature(feelsLike)}F
                           </div>`
                        : ""}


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
                        Next 24 hours
                    </div>

                    ${renderHourly(hourly.slice(0,24))}

                </div>

                <div class="wx-panel">

                    <div class="wx-panel-title">
                        Seven-day forecast · Tap a day for details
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
                                    ? renderHourly(d.hours)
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

                <div id="wxForecastCharts"></div>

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
                              " · NWS forecast"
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
                            : "NWS hourly forecast"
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
                            : "NWS hourly forecast"
                    )}

                </div>

                <div class="wx-footer">

                    Forecast provided by the National Weather Service.
                    Grid ${esc(f.location.grid_id)}
                    ${esc(f.location.grid_x)},
                    ${esc(f.location.grid_y)}.
                    <br>

                    Retrieved:
                    ${esc(new Date(f.generated_at)
                        .toLocaleString("en-US",{timeZone:TZ}))}
                    Mountain Time.
                    <br>

                    <a href="https://www.weather.gov/bou/"
                       target="_blank"
                       rel="noopener">
                        NWS Boulder
                    </a>

                </div>
            `;

            if (window.renderForecastCharts) {
                window.renderForecastCharts(f, hourly);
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

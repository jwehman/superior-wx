"use strict";

window.renderForecastCharts = function(forecast, hourly) {

    const root = document.getElementById("wxForecastCharts");
    if (!root) return;

    const TZ = "America/Denver";
    const finite = Number.isFinite;
    const now = Date.now();
    const end = now + 7 * 86400000;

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

    function dayLabel(t) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: TZ,
            weekday: "short"
        }).format(new Date(t));
    }

    function fullLabel(t) {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: TZ,
            weekday: "short",
            hour: "numeric",
            minute: "2-digit"
        }).format(new Date(t));
    }

    const temperatures = hourly
        .filter(p => finite(p.temperature))
        .map(p => ({
            x: Date.parse(p.startTime),
            y: p.temperature
        }))
        .filter(p => finite(p.x));

    const precipitation = hourly
        .filter(p =>
            finite(p.probabilityOfPrecipitation?.value)
        )
        .map(p => ({
            x: Date.parse(p.startTime),
            y: p.probabilityOfPrecipitation.value
        }))
        .filter(p => finite(p.x));



    function windPoints(key) {

        const series = forecast.grid?.series?.[key];

        if (!series?.values?.length) return [];

        const unit = String(series.unit || "");

        const factor = unit.endsWith(":km_h-1")
            ? 0.621371192
            : unit.endsWith(":m_s-1")
                ? 2.23693629
                : null;

        if (factor === null) return [];

        const intervals = series.values
            .map(p => {

                const [start,duration] =
                    String(p.validTime || "").split("/");

                const a = Date.parse(start);
                const hours = durationHours(duration);

                return {
                    start: a,
                    end: a + (hours || 0)*3600000,
                    value: p.value
                };

            })
            .filter(p =>
                finite(p.start) &&
                finite(p.end) &&
                p.end > p.start &&
                finite(p.value) &&
                p.value >= 0
            );

        return hourly.map(p => {

            const time = Date.parse(p.startTime);

            const interval = intervals.find(i =>
                time >= i.start && time < i.end
            );

            return {
                x: time,
                y: interval
                    ? Math.round(interval.value*factor)
                    : null
            };

        }).filter(p =>
            finite(p.x) &&
            finite(p.y)
        );
    }

    const windSpeeds = windPoints("windSpeed");
    const windGusts = windPoints("windGust");

    const windMax = Math.max(
        30,
        Math.ceil(Math.max(
            0,
            ...windSpeeds.map(p => p.y),
            ...windGusts.map(p => p.y)
        )/10)*10
    );

    const chartModels = [];

    function lineChart(
        title,
        points,
        color,
        unit,
        fixedMin = null,
        fixedMax = null,
        fill = false
    ) {

        if (points.length < 2) {
            return `
                <div class="wx-panel">
                    <div class="wx-panel-title">
                        ${esc(title)}
                    </div>
                    Forecast unavailable.
                </div>`;
        }

        const W = 760;
        const H = 220;
        const L = 43;
        const R = 17;
        const T = 15;
        const B = 32;

        const xMin = points[0].x;
        const xMax = points[points.length-1].x;

        const values = points.map(p => p.y);

        let yMin = fixedMin ??
            Math.floor(Math.min(...values)/10)*10;

        let yMax = fixedMax ??
            Math.ceil(Math.max(...values)/10)*10;

        if (yMax <= yMin) yMax = yMin+10;

        const X = t => L +
            (t-xMin)/(xMax-xMin)*(W-L-R);

        const Y = v => T +
            (yMax-v)/(yMax-yMin)*(H-T-B);

        let svg = "";

        for (let i=0; i<=5; i++) {

            const value =
                yMin+(yMax-yMin)*i/5;

            const y = Y(value);

            svg += `
                <line x1="${L}" y1="${y}"
                      x2="${W-R}" y2="${y}"
                      stroke="white"
                      stroke-opacity=".16"/>

                <text x="${L-7}" y="${y+4}"
                      text-anchor="end"
                      fill="#e2e8f0"
                      font-size="11">
                    ${Math.round(value)}${unit}
                </text>`;
        }

        let previousDay = "";

        for (const p of points) {

            const day = dayLabel(p.x);

            if (day === previousDay) continue;

            previousDay = day;

            const x = X(p.x);

            svg += `
                <line x1="${x}" y1="${T}"
                      x2="${x}" y2="${H-B}"
                      stroke="white"
                      stroke-opacity=".12"/>

                <text x="${x+3}" y="${H-10}"
                      fill="#e2e8f0"
                      font-size="11">
                    ${esc(day)}
                </text>`;
        }

        const path = points.map((p,i) =>
            `${i ? "L" : "M"}${X(p.x)},${Y(p.y)}`
        ).join(" ");

        if (fill) {

            svg += `
                <path d="${path}
                    L${X(xMax)},${H-B}
                    L${X(xMin)},${H-B}Z"
                    fill="${color}"
                    fill-opacity=".20"/>`;
        }

        svg += `
            <path d="${path}"
                  fill="none"
                  stroke="${color}"
                  stroke-width="2.8"
                  stroke-linejoin="round"
                  stroke-linecap="round"/>`;



        const chartId = chartModels.length;

        chartModels.push({
            points,
            W, H, L, R, T, B,
            X, Y,
            color,
            unit
        });

        svg += `
            <g class="wx-inspection"
               visibility="hidden"
               pointer-events="none">

                <line class="wx-crosshair"
                      y1="${T}" y2="${H-B}"
                      stroke="white"
                      stroke-width="1.5"
                      stroke-dasharray="5 4"
                      stroke-opacity=".85"/>

                <circle class="wx-selected-point"
                        r="5"
                        fill="${color}"
                        stroke="white"
                        stroke-width="2"/>

            </g>

            <rect x="${L}"
                  y="${T}"
                  width="${W-L-R}"
                  height="${H-T-B}"
                  fill="transparent"
                  class="wx-chart-hitarea"/>
        `;

        return `
            <div class="wx-panel">

                <div class="wx-panel-title">
                    ${esc(title)}
                </div>

                <svg viewBox="0 0 ${W} ${H}"
                     class="wx-forecast-svg"
                     data-chart-id="${chartId}"
                     role="img"
                     aria-label="${esc(title)}">

                    ${svg}

                </svg>

                <div class="wx-chart-readout"
                     data-readout-id="${chartId}"
                     aria-live="off">

                    <span>Hourly forecast</span>
                    <strong>—</strong>

                </div>

                <div class="wx-chart-caption">
                    Hover, click or drag to inspect hourly values.
                    NWS forecast.
                </div>

            </div>`;
    }

    function durationHours(value) {

        const m = String(value || "").match(
            /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
        );

        if (!m) return null;

        return (
            Number(m[1] || 0)*24 +
            Number(m[2] || 0) +
            Number(m[3] || 0)/60 +
            Number(m[4] || 0)/3600
        );
    }

    function accumulation(key) {

        const series =
            forecast.grid?.series?.[key];

        if (!series?.values?.length) {
            return null;
        }

        // NWS accumulation fields normally use millimeters.
        // Do not guess if the unit differs.

        const unit = String(series.unit || "");

        if (!/[:/]mm$/.test(unit)) {
            return null;
        }

        let total = 0;
        let samples = 0;
        let partialIntervals = 0;

        const daily = {};

        for (const p of series.values) {

            if (!finite(p.value) || p.value < 0)
                continue;

            const [start,duration] =
                p.validTime.split("/");

            const a = Date.parse(start);
            const hours = durationHours(duration);

            if (!finite(a) || !hours || hours <= 0)
                continue;

            const b = a + hours*3600000;

            if (b <= now || a >= end)
                continue;

            // Do not prorate precipitation at forecast
            // boundaries or assume uniform distribution.

            if (a < now || b > end) {
                partialIntervals++;
                continue;
            }

            const inches = p.value/25.4;

            total += inches;
            samples++;

            const label = new Intl.DateTimeFormat("en-US",{
                timeZone:TZ,
                weekday:"short",
                month:"numeric",
                day:"numeric"
            }).format(new Date(a));

            daily[label] =
                (daily[label] || 0) + inches;
        }

        return samples ? {
            total,
            daily,
            samples,
            partialIntervals
        } : null;
    }

    function accumulationChart(label, result, color) {

        if (!result) {

            return `
                <div class="wx-panel">
                    <div class="wx-panel-title">
                        ${esc(label)}
                    </div>
                    Quantitative forecast unavailable.
                </div>`;
        }

        const values = Object.entries(result.daily);
        const max = Math.max(
            .01,
            ...values.map(v => v[1])
        );

        return `
            <div class="wx-panel">

                <div class="wx-panel-title">
                    ${esc(label)}
                </div>

                <div class="wx-acc-total">
                    ${result.total.toFixed(2)} in
                </div>

                ${values.map(([day,value]) => `
                    <div class="wx-acc-row">

                        <span>${esc(day)}</span>

                        <div class="wx-acc-track">
                            <div style="
                                width:${value/max*100}%;
                                background:${color}">
                            </div>
                        </div>

                        <strong>
                            ${value.toFixed(2)} in
                        </strong>

                    </div>
                `).join("")}

                <div class="wx-chart-caption">
                    Total of available complete NWS
                    accumulation intervals within
                    the next seven days.
                    Intervals are grouped by their
                    starting date.
                    ${result.partialIntervals
                        ? " Boundary intervals excluded."
                        : ""}
                </div>

            </div>`;
    }

    root.innerHTML =

        lineChart(
            "Seven-day temperature outlook",
            temperatures,
            "#ffda83",
            "°",
            null,
            null,
            true
        ) +

        lineChart(
            "Hourly precipitation probability",
            precipitation,
            "#a5e7ff",
            "%",
            0,
            100,
            true
        ) +


        lineChart(
            "Seven-day sustained wind outlook",
            windSpeeds,
            "#a5f3d0",
            " mph",
            0,
            windMax,
            true
        ) +

        lineChart(
            "Seven-day wind gust outlook",
            windGusts,
            "#ffb36b",
            " mph",
            0,
            windMax,
            true
        ) +

        `<div class="wx-acc-grid">` +

        accumulationChart(
            "Liquid precipitation (rain and snow equivalent)",
            accumulation("quantitativePrecipitation"),
            "#83d9ff"
        ) +

        accumulationChart(
            "Snowfall accumulation",
            accumulation("snowfallAmount"),
            "#f1f5f9"
        ) +

        `</div>`;

    root.querySelectorAll("svg[data-chart-id]")
        .forEach(svg => {

        const id = Number(svg.dataset.chartId);
        const m = chartModels[id];

        if (!m) return;

        const group =
            svg.querySelector(".wx-inspection");

        const crosshair =
            svg.querySelector(".wx-crosshair");

        const point =
            svg.querySelector(".wx-selected-point");

        const hit =
            svg.querySelector(".wx-chart-hitarea");

        const readout = root.querySelector(
            '[data-readout-id="' + id + '"]'
        );

        let locked = false;
        let dragging = false;

        function inspect(event) {

            const matrix = svg.getScreenCTM();

            if (!matrix) return;

            const position = svg.createSVGPoint();

            position.x = event.clientX;
            position.y = event.clientY;

            const local = position.matrixTransform(
                matrix.inverse()
            );

            const x = Math.max(
                m.L,
                Math.min(m.W-m.R, local.x)
            );

            let nearest = m.points[0];
            let distance = Infinity;

            for (const p of m.points) {

                const delta = Math.abs(m.X(p.x)-x);

                if (delta < distance) {
                    distance = delta;
                    nearest = p;
                }
            }

            const px = m.X(nearest.x);
            const py = m.Y(nearest.y);

            group.setAttribute("visibility", "visible");

            crosshair.setAttribute("x1", px);
            crosshair.setAttribute("x2", px);

            point.setAttribute("cx", px);
            point.setAttribute("cy", py);

            readout.querySelector("span").textContent =
                fullLabel(nearest.x) + " MT";

            readout.querySelector("strong").textContent =
                nearest.y + m.unit +
                (m.unit === "°" ? "F" : "");

            readout.classList.add("wx-readout-active");
        }

        function clearInspection() {

            group.setAttribute("visibility", "hidden");

            readout.querySelector("span").textContent =
                "Hourly forecast";

            readout.querySelector("strong").textContent =
                "—";

            readout.classList.remove("wx-readout-active");
        }

        hit.addEventListener("pointermove", event => {

            if (event.pointerType === "mouse") {

                if (!locked || dragging)
                    inspect(event);

            } else if (dragging) {

                inspect(event);
            }
        });

        hit.addEventListener("pointerdown", event => {

            if (event.pointerType === "mouse" && locked) {

                locked = false;
                clearInspection();
                return;
            }

            dragging = true;
            locked = true;

            hit.setPointerCapture(event.pointerId);

            inspect(event);

        });

        hit.addEventListener("pointerup", event => {

            dragging = false;

            if (hit.hasPointerCapture(event.pointerId))
                hit.releasePointerCapture(event.pointerId);

        });

        hit.addEventListener("pointercancel", () => {
            dragging = false;
        });

        hit.addEventListener("pointerleave", () => {

            if (!locked && !dragging)
                clearInspection();

        });

    });


};

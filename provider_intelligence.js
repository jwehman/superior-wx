"use strict";

(() => {

    const TZ = "America/Denver";

    const COLORS = {
        nws: "#2563eb",
        gfs: "#047857",
        ecmwf: "#7c3aed",
        apple: "#111827",
        weather_underground: "#c2410c",
        XL163: "#334155",
        KCOSUPER57: "#dc2626"
    };

    const NAMES = {
        nws: "NWS",
        gfs: "GFS",
        ecmwf: "ECMWF",
        apple: "Apple Weather",
        weather_underground: "Weather Underground",
        XL163: "Xcel XL163",
        KCOSUPER57: "Backyard"
    };

    const finite = Number.isFinite;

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

    const fmt = (v,n=1,s="") =>
        finite(v) ? v.toFixed(n)+s : "—";

    let data = null;
    let wuConditions = new Map();

    const state = {
        target: null,
        field: "high_f",
        station: "XL163",
        frequency: "all",
        mode: "forecast",
        metric: "mae",
        lead: "1",
        window: "all",
        providers: new Set(),
        initialized: false
    };


    const PREF_KEY = "superior-provider-intelligence-v2";

    function readPreferences() {

        try {

            return JSON.parse(
                localStorage.getItem(PREF_KEY) || "{}"
            );

        } catch (_) {

            return {};
        }
    }

    function savePreferences() {

        try {

            const sections = {};

            document.querySelectorAll(
                "#providerIntelligence details[id]"
            ).forEach(e => {

                sections[e.id] = e.open;
            });

            localStorage.setItem(
                PREF_KEY,
                JSON.stringify({
                    target:state.target,
                    field:state.field,
                    station:state.station,
                    frequency:state.frequency,
                    mode:state.mode,
                    metric:state.metric,
                    lead:state.lead,
                    window:state.window,
                    providers:Array.from(state.providers),
                    sections
                })
            );

        } catch (_) {}
    }

    function restorePreferences() {

        const prefs = readPreferences();

        const allowed = {

            field:["high_f","low_f"],
            station:["XL163","KCOSUPER57"],
            frequency:["all","standard"],
            mode:["forecast","error"],
            metric:["mae","rmse","bias","correlation"],
            window:["7","30","90","365","all"]
        };

        Object.entries(allowed).forEach(([key,values])=>{

            if (values.includes(prefs[key]))
                state[key] = prefs[key];
        });

        if (
            typeof prefs.lead === "string" &&
            Number(prefs.lead)>=1 &&
            Number(prefs.lead)<=15
        ) {
            state.lead = prefs.lead;
        }

        if (
            data.convergence.some(
                r=>r.target_date===prefs.target
            )
        ) {
            state.target = prefs.target;
        }

        if (Array.isArray(prefs.providers)) {

            state.providers = new Set(
                prefs.providers.filter(
                    p=>data.providers.includes(p)
                )
            );
        }
    }

    function configureSections() {

        const container = root();
        const prefs = readPreferences();

        const settings = [
            ["piComparison","piComparisonSection",
                "Live Provider Comparison",true],

            ["piDivergence","piDivergenceSection",
                "Forecast Divergence",true],

            ["piEvolutionPanel","piEvolutionSection",
                "Forecast Evolution & Convergence",true],

            ["piAccuracy","piAccuracySection",
                "Provider Accuracy by Lead Time",false],

            ["piRankings","piRankingsSection",
                "Matched-Provider Leaderboard",false]
        ];

        const master = document.createElement("details");

        master.id = "piMasterSection";
        master.className = "pi-collapse pi-master";

        const masterSummary =
            document.createElement("summary");

        masterSummary.textContent =
            "Provider comparison and forecast analysis";

        master.appendChild(masterSummary);

        const body = document.createElement("div");

        body.className = "pi-collapse-body";
        master.appendChild(body);

        const summary = el("piSummary");

        summary.after(master);

        settings.forEach(([id,sectionId,title,initial])=>{

            const target = el(id);

            if (!target) return;

            const panel = target.classList.contains("pi-panel")
                ? target
                : target.closest(".pi-panel");

            if (!panel) return;

            const details = document.createElement("details");

            details.id = sectionId;
            details.className = "pi-collapse";

            const heading =
                document.createElement("summary");

            heading.textContent = title;

            const inner = document.createElement("div");

            inner.className = "pi-collapse-body";

            const oldHeading = panel.querySelector("h3");

            if (oldHeading)
                oldHeading.remove();

            inner.appendChild(panel);

            details.appendChild(heading);
            details.appendChild(inner);
            body.appendChild(details);

            details.open =
                prefs.sections?.[sectionId] ?? initial;
        });

        const coverage = el("piCoverageDetails");

        if (coverage)
            body.appendChild(coverage);

        master.open =
            prefs.sections?.piMasterSection ?? true;

        container.querySelectorAll("details[id]")
            .forEach(details=>{

                if (
                    typeof prefs.sections?.[details.id]
                        === "boolean"
                ) {
                    details.open =
                        prefs.sections[details.id];
                }

                details.addEventListener(
                    "toggle",savePreferences
                );
            });
    }

    function root() {
        return document.getElementById(
            "providerIntelligence"
        );
    }

    function el(id) {
        return document.getElementById(id);
    }

    function today() {
        return new Intl.DateTimeFormat("en-CA",{
            timeZone:TZ,
            year:"numeric",
            month:"2-digit",
            day:"2-digit"
        }).format(new Date());
    }

    function dateLabel(date) {
        return new Intl.DateTimeFormat("en-US",{
            timeZone:TZ,
            month:"short",
            day:"numeric"
        }).format(new Date(date+"T12:00:00Z"));
    }

    function timeLabel(value) {
        const d = new Date(value);

        if (!finite(d.getTime())) return "Unavailable";

        return new Intl.DateTimeFormat("en-US",{
            timeZone:TZ,
            month:"short",
            day:"numeric",
            hour:"numeric",
            minute:"2-digit"
        }).format(d)+" MT";
    }

    function spreadColor(v) {
        if (!finite(v)) return "#94a3b8";
        if (v < 3) return "#15803d";
        if (v < 7) return "#a16207";
        if (v < 12) return "#c2410c";
        return "#b91c1c";
    }

    function stat(label,value) {
        return `
            <div class="pi-stat">
                <span>${esc(label)}</span>
                <strong>${esc(value)}</strong>
            </div>`;
    }

    function empty(message) {
        return `<div class="pi-empty">
            ${esc(message)}
        </div>`;
    }

    function options(items,selected) {

        return items.map(([value,label])=>`
            <option value="${esc(value)}"
                ${String(selected)===String(value)
                    ?"selected":""}>
                ${esc(label)}
            </option>
        `).join("");
    }

    function select(id,label,items,selected) {

        return `
            <label>
                ${esc(label)}
                <select id="${esc(id)}">
                    ${options(items,selected)}
                </select>
            </label>`;
    }

    function providerLegend(providers) {

        return `
            <div class="pi-legend">
                ${providers.map(p=>`
                    <span>
                        <i style="background:${COLORS[p]}"></i>
                        ${esc(NAMES[p]||p)}
                    </span>
                `).join("")}
            </div>`;
    }

    function renderSummary() {

        const counts = data.counts || {};

        const eligible = data.observation_days.filter(
            r=>r.station==="XL163" && r.eligible
        ).length;

        el("piSummary").innerHTML =
            stat("Forecast records",
                counts.archived_forecasts||0) +
            stat("Verified parameters",
                counts.verified_parameter_records||0) +
            stat("XL163 eligible days",eligible) +
            stat("Providers",data.providers.length);
    }

    function renderComparison() {

        const providers = data.providers;

        const rows = data.latest_comparison;

        if (!rows.length) {
            el("piComparison").innerHTML =
                empty("No current forecasts.");
            return;
        }

        el("piComparison").innerHTML = `
            <div class="pi-scroll">
                <table class="pi-table">
                    <thead>
                        <tr>
                            <th>Target date</th>
                            <th>Lead</th>
                            ${providers.map(p=>`
                                <th style="color:${COLORS[p]}">
                                    ${esc(NAMES[p])} H / L
                                </th>
                            `).join("")}
                            <th>High spread</th>
                            <th>Low spread</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.map(r=>`
                            <tr class="pi-target
                                ${r.target_date===state.target
                                    ?"pi-selected":""}"
                                data-target="${esc(r.target_date)}">

                                <td>${esc(dateLabel(r.target_date))}</td>
                                <td class="pi-lead">D+${r.lead_days}</td>

                                ${providers.map(p=>{

                                    const v = r.providers[p]||{};

                                    return `
                                        <td style="color:${COLORS[p]}"
                                            title="${esc(
                                                timeLabel(v.retrieved_at)
                                            )}">
                                            ${fmt(v.high_f,0,"°")}
                                            /
                                            ${fmt(v.low_f,0,"°")}
                                            ${p === "weather_underground" &&
                                              wuConditions.has(r.target_date)
                                                ? `<div style="font-size:0.78em;
                                                       margin-top:4px;
                                                       white-space:normal">
                                                       ${esc(wuConditions.get(r.target_date))}
                                                   </div>`
                                                : ""}
                                        </td>`;
                                }).join("")}

                                <td style="color:${
                                    spreadColor(r.high_spread_f)
                                }">
                                    ${fmt(r.high_spread_f,1,"°")}
                                    <span class="pi-lead">
                                        (${r.high_provider_count})
                                    </span>
                                </td>

                                <td style="color:${
                                    spreadColor(r.low_spread_f)
                                }">
                                    ${fmt(r.low_spread_f,1,"°")}
                                    <span class="pi-lead">
                                        (${r.low_provider_count})
                                    </span>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

            <div class="pi-note">
                Calendar-day high and low forecasts.
                Click a target date to inspect its evolution.
                Parentheses show contributing provider counts.
                Retrieval times may differ.
            </div>
            ${providers.includes("apple") ? `
                <div class="pi-note">
                    Weather data provided by
                    <a href="https://developer.apple.com/weatherkit/data-source-attribution/"
                       target="_blank"
                       rel="noopener">Apple Weather</a>.
                </div>
            ` : ""}
            `;

        el("piComparison").querySelectorAll(
            "[data-target]"
        ).forEach(row=>{

            row.addEventListener("click",()=>{

                state.target = row.dataset.target;

                const master = el("piMasterSection");
                const evolution = el("piEvolutionSection");

                if (master) master.open = true;
                if (evolution) evolution.open = true;

                savePreferences();


                if (el("piTarget"))
                    el("piTarget").value = state.target;

                renderComparison();
                renderConvergence();

                el("piEvolutionPanel").scrollIntoView({
                    behavior:"smooth",
                    block:"nearest"
                });
            });
        });
    }


    let chartSequence = 0;

    const chartModels = new Map();

    function initializeCharts() {

        root().querySelectorAll(
            "svg[data-pi-chart]"
        ).forEach(svg=>{

            if (svg.dataset.bound) return;

            const model = chartModels.get(
                svg.dataset.piChart
            );

            if (!model) return;

            svg.dataset.bound = "1";

            const readout = el(
                "pi-readout-"+svg.dataset.piChart
            );

            if (!readout) return;

            const layer = svg.querySelector(
                ".pi-inspection"
            );

            let locked = false;
            let dragging = false;

            function clear() {

                layer.innerHTML = "";

                readout.classList.remove(
                    "pi-inspection-active"
                );

                readout.textContent =
                    "Hover, click or drag to inspect forecast values.";
            }

            function inspect(event) {

                const matrix = svg.getScreenCTM();

                if (!matrix) return;

                const point = svg.createSVGPoint();

                point.x = event.clientX;
                point.y = event.clientY;

                const local = point.matrixTransform(
                    matrix.inverse()
                );

                const desired = Math.max(
                    model.L,
                    Math.min(model.W-model.R,local.x)
                );

                const candidates = model.series.flatMap(
                    s=>s.points
                ).filter(
                    p=>finite(p.x)&&finite(p.y)
                );

                if (!candidates.length) return;

                let nearest = candidates[0];

                candidates.forEach(p=>{

                    if (
                        Math.abs(model.X(p.x)-desired)
                        <
                        Math.abs(model.X(nearest.x)-desired)
                    ) {
                        nearest = p;
                    }
                });

                const x = model.X(nearest.x);

                let graphic = `
                    <line class="pi-crosshair"
                          x1="${x}" x2="${x}"
                          y1="${model.T}"
                          y2="${model.H-model.B}"/>`;

                const readings = [];

                model.series.forEach(s=>{

                    const p = s.points.find(
                        p=>p.x===nearest.x && finite(p.y)
                    );

                    if (!p) return;

                    graphic += `
                        <circle class="pi-inspection-dot"
                                cx="${x}"
                                cy="${model.Y(p.y)}"
                                r="5"
                                fill="${s.color}"/>`;

                    readings.push(`
                        <span style="color:${s.color}">
                            ${esc(s.name)}:
                            <strong>
                                ${fmt(p.y,2)}
                                ${esc(model.config.unit||"")}
                            </strong>
                        </span>`);
                });

                const heading =
                    nearest.label ||
                    (model.config.xLabel
                        ?model.config.xLabel(nearest.x)
                        :String(nearest.x));

                layer.innerHTML = graphic;

                readout.innerHTML = `
                    <strong>${esc(heading)}</strong>
                    <div class="pi-inspection-values">
                        ${readings.join("")}
                    </div>`;

                readout.classList.add(
                    "pi-inspection-active"
                );
            }

            svg.addEventListener("pointermove",event=>{

                if (dragging ||
                    (!locked && event.pointerType==="mouse")
                ) inspect(event);
            });

            svg.addEventListener("pointerdown",event=>{

                if (locked && event.pointerType==="mouse") {

                    locked = false;
                    dragging = false;
                    clear();
                    return;
                }

                locked = true;
                dragging = true;

                svg.setPointerCapture(event.pointerId);

                inspect(event);
            });

            svg.addEventListener("pointerup",event=>{

                dragging = false;

                if (svg.hasPointerCapture(event.pointerId))
                    svg.releasePointerCapture(event.pointerId);
            });

            svg.addEventListener("pointercancel",()=>{

                dragging = false;
                locked = false;
                clear();
            });

            svg.addEventListener("pointerleave",()=>{

                if (!locked && !dragging)
                    clear();
            });

        });
    }

    function plot(series,config={}) {

        const points = series.flatMap(s=>s.points)
            .filter(p=>finite(p.x)&&finite(p.y));

        if (!points.length)
            return empty("No eligible data available.");

        const W = 900;
        const H = 280;
        const L = 58;
        const R = 25;
        const T = 20;
        const B = 47;

        let x0 = config.xMin ??
            Math.min(...points.map(p=>p.x));

        let x1 = config.xMax ??
            Math.max(...points.map(p=>p.x));

        let y0 = config.yMin ??
            Math.floor(Math.min(...points.map(p=>p.y))/5)*5;

        let y1 = config.yMax ??
            Math.ceil(Math.max(...points.map(p=>p.y))/5)*5;

        if (x1<=x0) {
            x0 -= config.singlePadding||.5;
            x1 += config.singlePadding||.5;
        }

        if (y1<=y0) {
            y0 -= 1;
            y1 += 1;
        }

        const X = x=>L+(x-x0)/(x1-x0)*(W-L-R);
        const Y = y=>T+(y1-y)/(y1-y0)*(H-T-B);

        let svg = "";

        for (let i=0;i<=5;i++) {

            const v = y0+(y1-y0)*i/5;
            const y = Y(v);

            svg += `
                <line x1="${L}" x2="${W-R}"
                      y1="${y}" y2="${y}"
                      stroke="#94a3b8"
                      stroke-opacity=".17"/>

                <text x="${L-8}" y="${y+4}"
                      text-anchor="end"
                      font-size="11" fill="#94a3b8">
                    ${fmt(v,config.yDecimals??0)}
                </text>`;
        }

        const ticks = config.ticks ||
            Array.from({length:6},(_,i)=>
                x0+(x1-x0)*i/5
            );

        ticks.forEach(v=>{

            const x = X(v);

            if (x<L || x>W-R) return;

            svg += `
                <line x1="${x}" x2="${x}"
                      y1="${T}" y2="${H-B}"
                      stroke="#94a3b8"
                      stroke-opacity=".10"/>

                <text x="${x}" y="${H-21}"
                      text-anchor="middle"
                      font-size="10" fill="#94a3b8">
                    ${esc(config.xLabel
                        ? config.xLabel(v)
                        : fmt(v,0))}
                </text>`;
        });

        if (finite(config.reference)) {

            const y = Y(config.reference);

            if (y>=T && y<=H-B) {

                svg += `
                    <line x1="${L}" x2="${W-R}"
                          y1="${y}" y2="${y}"
                          stroke="#334155"
                          stroke-width="1.5"
                          stroke-dasharray="6 5"
                          opacity=".7"/>`;
            }
        }

        series.forEach(s=>{

            let path = "";
            let active = false;
            let previousX = null;

            s.points.forEach(p=>{

                if (!finite(p.x)||!finite(p.y)) {

                    active=false;
                    previousX=null;
                    return;
                }

                if (
                    previousX!==null &&
                    config.maxGap &&
                    p.x-previousX>config.maxGap
                ) active=false;

                path += `${active?" L":" M"} ${X(p.x)} ${Y(p.y)}`;

                active=true;
                previousX=p.x;
            });

            svg += `
                <path d="${path}"
                      fill="none"
                      stroke="${s.color}"
                      stroke-width="2.5"
                      stroke-linejoin="round"
                      stroke-linecap="round"/>`;

            s.points.forEach(p=>{

                if (!finite(p.x)||!finite(p.y)) return;

                svg += `
                    <circle cx="${X(p.x)}"
                            cy="${Y(p.y)}"
                            r="3.6"
                            fill="${s.color}">
                        <title>${esc(s.name)}:
                            ${fmt(p.y,config.pointDecimals??1)}
                            ${esc(config.unit||"")}
                            ${esc(p.label||"")}
                        </title>
                    </circle>`;
            });
        });


        const chartId = String(++chartSequence);

        chartModels.set(chartId,{
            series,config,X,Y,W,H,L,R,T,B
        });

        // Limit retained chart models.
        if (chartModels.size>50) {

            chartModels.delete(
                chartModels.keys().next().value
            );
        }

        return `
            <div class="pi-scroll">
                <svg class="pi-chart"
                     data-pi-chart="${chartId}"
                     viewBox="0 0 ${W} ${H}"
                     role="img"
                     aria-label="${esc(config.title||"Forecast chart")}">

                    ${svg}
                    <g class="pi-inspection"></g>
                </svg>
            </div>

            <div class="pi-chart-readout"
                 id="pi-readout-${chartId}">
                Hover, click or drag to inspect forecast values.
            </div>`;
    }

    function renderDivergence() {

        const rows = data.latest_comparison;

        if (!rows.length) return;

        const series = [
            {
                name:"High spread",
                color:"#c2410c",
                points:rows.map(r=>({
                    x:r.lead_days,
                    y:r.high_spread_f,
                    label:r.target_date
                }))
            },
            {
                name:"Low spread",
                color:"#2563eb",
                points:rows.map(r=>({
                    x:r.lead_days,
                    y:r.low_spread_f,
                    label:r.target_date
                }))
            }
        ];

        el("piDivergence").innerHTML = `
            <div class="pi-legend">
                <span><i style="background:#fb923c"></i>
                    High spread</span>
                <span><i style="background:#60a5fa"></i>
                    Low spread</span>
            </div>
            ${plot(series,{
                title:"Forecast provider temperature spread",
                xMin:0,
                xMax:Math.max(...rows.map(r=>r.lead_days)),
                yMin:0,
                ticks:rows.map(r=>r.lead_days),
                xLabel:v=>"D+"+v,
                unit:"°F"
            })}
            <div class="pi-note">
                Spread is the highest minus lowest available
                provider prediction. At least two providers
                are required. Spread is not a calibrated
                confidence interval.
            </div>`;
    }

    function renderConvergence() {

        const target = data.convergence.find(
            r=>r.target_date===state.target
        );

        if (!target) {
            el("piEvolution").innerHTML =
                empty("Select a target date.");
            return;
        }

        const actual = target.actuals[state.station];

        const selected = data.providers.filter(
            p=>state.providers.has(p)
        );

        const series = selected.map(p=>{

            let rows = target.providers[p]||[];

            if (state.frequency==="standard") {
                rows = rows.filter(r=>r.standard_snapshot);
            }

            return {
                name:NAMES[p],
                color:COLORS[p],
                points:rows.map(r=>({

                    x:Date.parse(r.retrieved_at),

                    y:state.mode==="error"
                        ? r.errors?.[state.station]?.[state.field]
                        : r[state.field],

                    label:timeLabel(r.retrieved_at)
                }))
            };
        });

        const finalActual = actual?.eligible
            ? actual[state.field]
            : null;

        const reference = state.mode==="error"
            ? 0
            : finalActual;

        // Include the verified observation in the
        // vertical axis range when displaying forecasts.
        const vals = series.flatMap(s=>s.points)
            .map(p=>p.y)
            .filter(finite);

        if (finite(reference)) vals.push(reference);

        let chart = empty(
            "No forecast history for this selection."
        );

        if (vals.length) {

            chart = plot(series,{
                title:"Forecast evolution",
                reference,
                yMin:Math.floor(Math.min(...vals)/5)*5,
                yMax:Math.ceil(Math.max(...vals)/5)*5,
                singlePadding:3600000,
                xLabel:v=>new Intl.DateTimeFormat("en-US",{
                    timeZone:TZ,
                    month:"numeric",
                    day:"numeric",
                    hour:"numeric"
                }).format(new Date(v)),
                unit:"°F"
            });
        }

        let observationText =
            "No completed observation available.";

        if (actual) {

            if (actual.eligible) {

                observationText =
                    "Verified observation: "+
                    fmt(actual[state.field],1,"°F")+
                    " · Coverage "+
                    fmt(actual.coverage_pct,1,"%");

            } else {

                observationText =
                    "Observed so far / incomplete coverage: "+
                    fmt(actual[state.field],1,"°F")+
                    " · Not eligible for formal verification.";
            }
        }

        el("piEvolution").innerHTML = `
            ${providerLegend(selected)}

            <div class="pi-note">
                ${esc(NAMES[state.station])}:
                ${esc(observationText)}
            </div>

            ${chart}

            <div class="pi-note">
                Horizontal axis is actual forecast retrieval
                time in Mountain Time.
                ${state.mode==="error"
                    ?"Positive error means forecast too warm."
                    :"Dashed reference is the eligible observed temperature, when available."}
            </div>`;

        initializeCharts();

        renderRevisionTable(target,selected);
    }

    function renderRevisionTable(target,selected) {

        const rows = [];

        selected.forEach(p=>{

            let values = target.providers[p]||[];

            if (state.frequency==="standard")
                values = values.filter(
                    r=>r.standard_snapshot
                );

            values.forEach(r=>rows.push({
                provider:p,
                ...r
            }));
        });

        rows.sort((a,b)=>
            Date.parse(b.retrieved_at)-
            Date.parse(a.retrieved_at)
        );

        el("piRevisions").innerHTML = rows.length
            ? `
                <div class="pi-scroll">
                    <table class="pi-table">
                        <thead>
                            <tr>
                                <th>Retrieved (MT)</th>
                                <th>Provider</th>
                                <th>Lead</th>
                                <th>Forecast</th>
                                <th>Revision</th>
                                <th>Error</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows.slice(0,100).map(r=>`
                                <tr>
                                    <td>${esc(timeLabel(
                                        r.retrieved_at
                                    ))}</td>
                                    <td style="color:${
                                        COLORS[r.provider]
                                    }">
                                        ${esc(NAMES[r.provider])}
                                    </td>
                                    <td>D+${r.lead_days}</td>
                                    <td>${fmt(
                                        r[state.field],1,"°"
                                    )}</td>
                                    <td>${fmt(
                                        r[state.field+"_revision"],
                                        1,"°"
                                    )}</td>
                                    <td>${fmt(
                                        r.errors?.[state.station]
                                            ?.[state.field],
                                        1,"°"
                                    )}</td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>

                <div class="pi-note">
                    Most recent 100 selected records.
                    Revision is relative to the preceding
                    available archived provider value,
                    not necessarily the previous displayed row.
                </div>`
            : empty("No revision history yet.");
    }

    function metrics(pairs) {

        const n = pairs.length;

        if (!n) return {
            count:0,
            mae:null,
            rmse:null,
            bias:null,
            correlation:null
        };

        const errors = pairs.map(r=>
            r.forecast-r.actual
        );

        const sum = a=>a.reduce((s,v)=>s+v,0);
        const mean = a=>sum(a)/a.length;

        let correlation = null;

        if (n>=5) {

            const fm = mean(pairs.map(r=>r.forecast));
            const am = mean(pairs.map(r=>r.actual));

            const num = sum(pairs.map(r=>
                (r.forecast-fm)*(r.actual-am)
            ));

            const den = Math.sqrt(
                sum(pairs.map(r=>(r.forecast-fm)**2))*
                sum(pairs.map(r=>(r.actual-am)**2))
            );

            if (den>0)
                correlation=Math.max(-1,Math.min(1,num/den));
        }

        return {
            count:n,
            mae:mean(errors.map(Math.abs)),
            rmse:Math.sqrt(mean(errors.map(e=>e*e))),
            bias:mean(errors),
            correlation
        };
    }

    function filteredVerified() {

        let records = data.verified.filter(r=>
            r.station===state.station &&
            r.parameter===state.field &&
            state.providers.has(r.provider)
        );

        if (state.window!=="all") {

            const cutoff = new Date(today()+"T12:00:00Z");

            cutoff.setUTCDate(
                cutoff.getUTCDate()-Number(state.window)
            );

            const date = cutoff.toISOString().slice(0,10);

            records = records.filter(r=>
                r.target_date>=date
            );
        }

        return records;
    }

    function renderAccuracy() {

        const records = filteredVerified();

        const providers = data.providers.filter(
            p=>state.providers.has(p)
        );

        const leads = Array.from(
            new Set(records.map(r=>r.lead_days))
        ).sort((a,b)=>a-b);

        if (!leads.length) {

            el("piAccuracy").innerHTML = empty(
                "No verified forecasts for this selection."
            );

            renderRankings(records,providers);
            return;
        }

        const groups = new Map();

        providers.forEach(p=>{

            leads.forEach(lead=>{

                groups.set(
                    p+"_"+lead,
                    metrics(records.filter(r=>
                        r.provider===p &&
                        r.lead_days===lead
                    ))
                );
            });
        });

        const series = providers.map(p=>({
            name:NAMES[p],
            color:COLORS[p],
            points:leads.map(lead=>({
                x:lead,
                y:groups.get(p+"_"+lead)?.[state.metric],
                label:"D+"+lead
            }))
        }));

        const cfg = {
            title:"Forecast accuracy by lead time",
            ticks:leads,
            xLabel:v=>"D+"+v,
            unit:state.metric==="correlation"?"":"°F"
        };

        if (state.metric==="correlation") {
            cfg.yMin=-1;
            cfg.yMax=1;
            cfg.yDecimals=1;
        } else if (state.metric==="bias") {
            cfg.reference=0;
        } else {
            cfg.yMin=0;
        }

        el("piAccuracy").innerHTML = `
            ${providerLegend(providers)}
            ${plot(series,cfg)}

            <div class="pi-scroll">
                <table class="pi-table">
                    <thead>
                        <tr>
                            <th>Provider</th>
                            <th>Lead</th>
                            <th>N</th>
                            <th>MAE</th>
                            <th>RMSE</th>
                            <th>Bias</th>
                            <th>Pearson R</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${providers.flatMap(p=>
                            leads.map(lead=>{

                                const m = groups.get(
                                    p+"_"+lead
                                );

                                if (!m.count) return "";

                                return `
                                    <tr>
                                        <td style="color:${
                                            COLORS[p]
                                        }">
                                            ${esc(NAMES[p])}
                                        </td>
                                        <td>D+${lead}</td>
                                        <td>${m.count}</td>
                                        <td>${fmt(m.mae,2)}</td>
                                        <td>${fmt(m.rmse,2)}</td>
                                        <td>${fmt(m.bias,2)}</td>
                                        <td>${fmt(
                                            m.correlation,3
                                        )}</td>
                                    </tr>`;
                            })
                        ).join("")}
                    </tbody>
                </table>
            </div>

            <div class="pi-note">
                Individual-provider statistics may use
                different verification dates.
                These values are not directly comparable
                rankings. N is the sample count.
                Correlation requires at least five samples.
            </div>`;

        initializeCharts();

        renderRankings(records,providers);
    }

    function renderRankings(records,providers) {

        if (providers.length<2) {

            el("piRankings").innerHTML =
                empty("Select at least two providers.");

            return;
        }

        const targets = new Map();

        records.filter(r=>
            r.lead_days===Number(state.lead)
        ).forEach(r=>{

            if (!targets.has(r.target_date))
                targets.set(r.target_date,new Map());

            targets.get(r.target_date).set(
                r.provider,r
            );
        });

        const matched = Array.from(
            targets.values()
        ).filter(rows=>
            providers.every(p=>rows.has(p))
        );

        if (!matched.length) {

            el("piRankings").innerHTML = empty(
                "No matched verification dates yet. "+
                "Rankings will populate as the archive grows."
            );

            return;
        }

        const wins = new Map(
            providers.map(p=>[p,0])
        );

        matched.forEach(rows=>{

            const min = Math.min(
                ...providers.map(p=>Math.abs(
                    rows.get(p).forecast-
                    rows.get(p).actual
                ))
            );

            const winners = providers.filter(p=>
                Math.abs(
                    Math.abs(
                        rows.get(p).forecast-
                        rows.get(p).actual
                    )-min
                )<1e-9
            );

            winners.forEach(p=>
                wins.set(p,wins.get(p)+1/winners.length)
            );
        });

        const rankings = providers.map(p=>({
            provider:p,
            ...metrics(matched.map(r=>r.get(p))),
            win:100*wins.get(p)/matched.length
        })).sort((a,b)=>a.mae-b.mae);

        el("piRankings").innerHTML = `
            ${matched.length<10?`
                <div class="pi-warning">
                    Preliminary results:
                    fewer than ten matched dates.
                </div>
            `:""}

            <div class="pi-scroll">
                <table class="pi-table">
                    <thead>
                        <tr>
                            <th>Provider</th>
                            <th>Matched N</th>
                            <th>MAE</th>
                            <th>RMSE</th>
                            <th>Bias</th>
                            <th>Win rate</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rankings.map(r=>`
                            <tr>
                                <td style="color:${
                                    COLORS[r.provider]
                                }">
                                    ${esc(NAMES[r.provider])}
                                </td>
                                <td>${r.count}</td>
                                <td>${fmt(r.mae,2)}</td>
                                <td>${fmt(r.rmse,2)}</td>
                                <td>${fmt(r.bias,2)}</td>
                                <td>${fmt(r.win,1,"%")}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

            <div class="pi-note">
                Sorted by MAE using identical target dates
                for every selected provider.
                Tied wins receive fractional credit.
            </div>`;
    }

    function renderCoverage() {

        const rows = data.observation_days
            .slice()
            .sort((a,b)=>
                b.date.localeCompare(a.date)
            );

        el("piCoverage").innerHTML = `
            <div class="pi-scroll">
                <table class="pi-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Station</th>
                            <th>High</th>
                            <th>Low</th>
                            <th>Coverage</th>
                            <th>Max gap</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.slice(0,60).map(r=>`
                            <tr>
                                <td>${esc(r.date)}</td>
                                <td>${esc(NAMES[r.station])}</td>
                                <td>${fmt(r.high_f,1,"°")}</td>
                                <td>${fmt(r.low_f,1,"°")}</td>
                                <td>${fmt(r.coverage_pct,1,"%")}</td>
                                <td>${fmt(
                                    r.maximum_gap_minutes,0," min"
                                )}</td>
                                <td class="${r.eligible
                                    ?"pi-good":"pi-warning"}">
                                    ${r.eligible
                                        ?"Eligible"
                                        :r.day_closed
                                            ?"Incomplete"
                                            :"In progress"}
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>

            <div class="pi-note">
                Latest 60 station-days.
                Eligibility requires a completed local day,
                at least 95% sampling coverage,
                a maximum 30-minute gap,
                and adequate coverage near both midnights.
            </div>`;
    }

    function bind(id,key,fn) {

        el(id).addEventListener("change",e=>{

            state[key]=e.target.value;
            savePreferences();
            fn();
        });
    }

    function render() {

        if (!state.initialized) {

            state.providers = new Set(data.providers);

            state.target =
                data.latest_comparison.find(
                    r=>r.lead_days===7
                )?.target_date ||
                data.latest_comparison[0]?.target_date ||
                data.convergence.at(-1)?.target_date;

            restorePreferences();

            state.initialized=true;
        }

        const dates = data.convergence.map(r=>[
            r.target_date,r.target_date
        ]);

        root().innerHTML = `

            <h2>Multi-Provider Forecast Intelligence</h2>

            <div class="pi-subtitle">
                ${data.providers.map(p=>esc(NAMES[p]||p)).join(" · ")} · Superior, Colorado
                <br>
                Analysis generated:
                ${esc(timeLabel(data.generated_at))}
            </div>

            <div id="piSummary" class="pi-summary"></div>

            <div class="pi-panel">

                <h3>Live Provider Comparison</h3>
                <div id="piComparison"></div>

            </div>

            <div class="pi-panel">

                <h3>Forecast Divergence</h3>
                <div id="piDivergence"></div>

            </div>

            <div class="pi-panel" id="piEvolutionPanel">

                <h3>Forecast Evolution &amp; Convergence</h3>

                <div class="pi-controls">

                    ${select("piTarget","Target date",
                        dates,state.target)}

                    ${select("piField","Temperature",[
                        ["high_f","Daily high"],
                        ["low_f","Daily low"]
                    ],state.field)}

                    ${select("piStation","Observation reference",[
                        ["XL163","Xcel XL163"],
                        ["KCOSUPER57","Backyard"]
                    ],state.station)}

                    ${select("piFrequency","Snapshots",[
                        ["all","All available"],
                        ["standard","8 AM only"]
                    ],state.frequency)}

                    ${select("piMode","Chart mode",[
                        ["forecast","Forecast value"],
                        ["error","Forecast error"]
                    ],state.mode)}

                </div>

                <div class="pi-checks">
                    ${data.providers.map(p=>`
                        <label style="color:${COLORS[p]}">
                            <input type="checkbox"
                                   data-provider="${esc(p)}"
                                   ${state.providers.has(p)
                                       ?"checked":""}>
                            ${esc(NAMES[p])}
                        </label>
                    `).join("")}
                </div>

                <div id="piEvolution"></div>

                <details class="pi-details" id="piRevisionDetails">
                    <summary>Forecast revision history</summary>
                    <div id="piRevisions"></div>
                </details>

            </div>

            <div class="pi-panel">

                <h3>Provider Accuracy by Lead Time</h3>

                <div class="pi-controls">

                    ${select("piMetric","Metric",[
                        ["mae","Mean absolute error"],
                        ["rmse","RMSE"],
                        ["bias","Mean bias"],
                        ["correlation","Pearson R"]
                    ],state.metric)}

                    ${select("piWindow","Verification window",[
                        ["7","7 days"],
                        ["30","30 days"],
                        ["90","90 days"],
                        ["365","365 days"],
                        ["all","All available"]
                    ],state.window)}

                </div>

                <div class="pi-note">
                    Uses the temperature, observation
                    station and provider selections above.
                </div>

                <div id="piAccuracy"></div>

            </div>

            <div class="pi-panel">

                <h3>Matched-Provider Leaderboard</h3>

                <div class="pi-controls">
                    ${select(
                        "piLead",
                        "Forecast lead",
                        Array.from({length:15},(_,i)=>[
                            String(i+1),"D+"+(i+1)
                        ]),
                        state.lead
                    )}
                </div>

                <div id="piRankings"></div>

            </div>

            <details class="pi-details" id="piCoverageDetails">

                <summary>Observation Coverage &amp; Quality</summary>
                <div id="piCoverage"></div>

            </details>

            <div class="pi-note">

                Formal verification uses calendar-day
                temperatures from standardized 8 AM snapshots.
                D+0 is excluded from rankings.
                Public analysis excludes commercial
                Weather Underground forecast data.
                Model data from
                <a href="https://open-meteo.com/"
                   target="_blank"
                   rel="noopener"
                   style="color:#93c5fd">Open-Meteo</a>.

            </div>`;

        bind("piTarget","target",()=>{
            renderComparison();
            renderConvergence();
        });

        bind("piField","field",()=>{
            renderConvergence();
            renderAccuracy();
        });

        bind("piStation","station",()=>{
            renderConvergence();
            renderAccuracy();
        });

        bind("piFrequency","frequency",renderConvergence);
        bind("piMode","mode",renderConvergence);
        bind("piMetric","metric",renderAccuracy);
        bind("piWindow","window",renderAccuracy);
        bind("piLead","lead",renderAccuracy);

        root().querySelectorAll("[data-provider]")
            .forEach(box=>{

                box.addEventListener("change",()=>{

                    if (box.checked)
                        state.providers.add(box.dataset.provider);
                    else

                        state.providers.delete(box.dataset.provider);

                    savePreferences();

                    renderConvergence();
                    renderAccuracy();
                });
            });

        configureSections();

        renderSummary();
        renderComparison();
        renderDivergence();
        initializeCharts();
        renderConvergence();
        renderAccuracy();
        renderCoverage();
    }

    async function load() {

        const container = root();

        if (!container) return;

        try {

            const response = await fetch(
                "provider_verification.json?t="+Date.now(),
                {cache:"no-store"}
            );

            if (!response.ok)
                throw new Error("Analysis unavailable");

            const updated = await response.json();

            if (!Array.isArray(updated.providers) ||
                !Array.isArray(updated.convergence))
                throw new Error("Unexpected analysis schema");

            try {
                const wuResponse = await fetch(
                    "wu_outlook.json?t="+Date.now(),
                    {cache:"no-store"}
                );

                if (!wuResponse.ok)
                    throw new Error("WU outlook unavailable");

                const wu = await wuResponse.json();

                wuConditions = new Map(
                    (wu.days || [])
                        .filter(d => d.date && d.condition)
                        .map(d => [d.date, d.condition])
                );

            } catch(error) {
                wuConditions = new Map();
                console.warn("WU descriptions unavailable", error);
            }

            data=updated;

            render();

        } catch(error) {

            if (!data)
                container.textContent =
                    "Provider intelligence unavailable: "+
                    error.message;
        }
    }

    load();
    setInterval(load,600000);

})();

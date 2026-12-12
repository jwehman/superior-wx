"use strict";

(() => {

const root=document.getElementById("adDashboard");
const KEY="superior-aviation-weather-v1";
const TZ="America/Denver";

let analysis,matched;

const X={
    temperature_f:"Temperature (°F)",
    dewpoint_f:"Dew point (°F)",
    wind_kt:"Sustained wind (kt)",
    gust_kt:"Reported gust (kt)",
    visibility_mi:"Visibility (mi)",
    ceiling_ft:"Cloud ceiling (ft AGL)"
};

const Y={
    events:"Aircraft events",
    departures:"Departures",
    landings:"Landings",
    touch_and_goes:"Touch-and-goes",
    audible_minutes:"Audible minutes",
    aircraft_minutes:"Aircraft-minutes",
    above_5_minutes:"≥5 dBA above ambient",
    above_10_minutes:"≥10 dBA above ambient",
    above_20_minutes:"≥20 dBA above ambient",
    pattern_2_minutes:"2+ aircraft in pattern",
    pattern_3_minutes:"3+ aircraft in pattern",
    pattern_5_minutes:"5+ aircraft in pattern",
    peak_estimated_dba:"Peak estimated dBA"
};

const WINDOWS={
    all_hours:"All hours",
    daytime:"Daytime · 8 AM–6 PM",
    morning:"Morning · 6–9 AM",
    evening:"Evening · 5–9 PM",
    weekday_daytime:"Weekday daytime",
    weekend_daytime:"Weekend daytime"
};

const AIRPORTS=[
    "KBJC","KAPA","KBDU","KEIK","KLMO"
];

const ACTIVITY=[
    "events","departures","landings","touch_and_goes"
];

const NOISE=[
    "audible_minutes",
    "aircraft_minutes",
    "above_5_minutes",
    "above_10_minutes",
    "above_20_minutes",
    "pattern_2_minutes",
    "pattern_3_minutes",
    "pattern_5_minutes",
    "peak_estimated_dba"
];

let state={
    dataset:"noise",
    airport:"KBJC",
    independent:"wind_kt",
    dependent:"audible_minutes",
    window:"daytime",
    coefficient:"pearson_r",
    sections:{}
};

try{
    Object.assign(
        state,
        JSON.parse(localStorage.getItem(KEY)||"{}")
    );
}catch(_){}

function save(){
    try{
        localStorage.setItem(KEY,JSON.stringify(state));
    }catch(_){}
}

function el(id){return document.getElementById(id);}

function finite(v){
    return typeof v==="number"&&Number.isFinite(v);
}

function esc(v){
    return String(v??"").replace(/[&<>"']/g,c=>({
        "&":"&amp;","<":"&lt;",">":"&gt;",
        '"':"&quot;","'":"&#39;"
    }[c]));
}

function fmt(v,d=2){
    return finite(v)
        ?v.toLocaleString("en-US",{
            maximumFractionDigits:d
        })
        :"—";
}

function signed(v){
    return finite(v)
        ?(v>0?"+":"")+v.toFixed(3)
        :"—";
}

function dependentVariables(){
    return state.dataset==="noise"?NOISE:ACTIVITY;
}

function airport(){
    return state.dataset==="noise"
        ?"KBJC_reference":state.airport;
}

function predicate(r){

    switch(state.window){

        case "daytime":
            return r.hour>=8&&r.hour<18;

        case "morning":
            return r.hour>=6&&r.hour<9;

        case "evening":
            return r.hour>=17&&r.hour<21;

        case "weekday_daytime":
            return !r.weekend&&r.hour>=8&&r.hour<18;

        case "weekend_daytime":
            return r.weekend&&r.hour>=8&&r.hour<18;

        default:
            return true;
    }
}

function sourceRows(){

    const rows=state.dataset==="noise"
        ?matched.noise
        :matched.activity.filter(
            r=>r.airport===state.airport
        );

    return rows.filter(predicate);
}

function currentCorrelation(){

    return analysis.correlations.find(r=>
        r.dataset===state.dataset&&
        r.airport===airport()&&
        r.window===state.window&&
        r.independent===state.independent&&
        r.dependent===state.dependent
    );
}

function section(id,title,open=false){

    return `<details class="ad-details"
                     id="${id}"
                     ${(state.sections[id]??open)?"open":""}>
        <summary>${esc(title)}</summary>
        <div class="ad-body" id="${id}Body"></div>
    </details>`;
}

function stats(items){

    return `<div class="ad-stats">${
        items.map(([label,value])=>`
            <div class="ad-stat">
                <span>${esc(label)}</span>
                <strong>${esc(value)}</strong>
            </div>
        `).join("")
    }</div>`;
}

function options(obj){
    return Object.entries(obj).map(
        ([key,label])=>`
            <option value="${key}">
                ${esc(label)}
            </option>`
    ).join("");
}

function shell(){

    if(!dependentVariables().includes(state.dependent))
        state.dependent=dependentVariables()[0];

    root.innerHTML=`

        <div class="ad-panel">

            <h2>Weather–Aviation Statistical Observatory</h2>

            <p id="awFreshness" class="ad-note"></p>

            <div id="awOverview"></div>

            <div class="aw-controls">

                <label>Analysis dataset
                    <select id="awDataset">
                        <option value="noise">
                            Residential aircraft exposure
                        </option>
                        <option value="aviation">
                            Airport activity
                        </option>
                    </select>
                </label>

                <label>Airport
                    <select id="awAirport">
                        ${AIRPORTS.map(a=>
                            `<option>${a}</option>`
                        ).join("")}
                    </select>
                </label>

                <label>Weather variable
                    <select id="awIndependent">
                        ${options(X)}
                    </select>
                </label>

                <label>Dependent variable
                    <select id="awDependent"></select>
                </label>

                <label>Analysis window
                    <select id="awWindow">
                        ${options(WINDOWS)}
                    </select>
                </label>

                <label>Matrix coefficient
                    <select id="awCoefficient">
                        <option value="pearson_r">
                            Pearson r
                        </option>
                        <option value="spearman_rho">
                            Spearman ρ
                        </option>
                    </select>
                </label>

            </div>

            <div id="awSelectionNote"
                 class="aw-highlight"></div>

            <div id="awSelectedStatistics"></div>

        </div>

        ${section("awScatter",
            "Interactive Regression Explorer",true)}

        ${section("awMatrix",
            "Weather Correlation Matrix",true)}

        ${section("awWind",
            "Sustained Wind Sensitivity",true)}

        ${section("awFlight",
            "Flight Category and Aircraft Activity",true)}

        ${section("awGust",
            "Wind Gust Sensitivity")}

        ${section("awSector",
            "Wind Direction and Aircraft Exposure")}

        ${section("awTemperature",
            "Temperature Sensitivity")}

        ${section("awHistory",
            "Daily Weather and Aircraft Exposure")}

        ${section("awBaseline",
            "Historical Weekday / Hour Exposure Baseline")}

        ${section("awQuality",
            "Statistical Sample Quality")}

        ${section("awMethod",
            "Methodology and Limitations")}

    `;

    el("awDataset").value=state.dataset;
    el("awAirport").value=state.airport;
    el("awIndependent").value=state.independent;
    el("awWindow").value=state.window;
    el("awCoefficient").value=state.coefficient;

    updateDependent();

    const controls={
        awDataset:"dataset",
        awAirport:"airport",
        awIndependent:"independent",
        awDependent:"dependent",
        awWindow:"window",
        awCoefficient:"coefficient"
    };

    for(const [id,key] of Object.entries(controls)){

        el(id).onchange=e=>{

            state[key]=e.target.value;

            if(key==="dataset")
                updateDependent();

            save();
            render();
        };
    }

    root.querySelectorAll("details").forEach(d=>{

        d.addEventListener("toggle",()=>{

            state.sections[d.id]=d.open;
            save();
        });
    });
}

function updateDependent(){

    if(!dependentVariables().includes(state.dependent))
        state.dependent=dependentVariables()[0];

    el("awDependent").innerHTML=
        dependentVariables().map(key=>`
            <option value="${key}">
                ${esc(Y[key])}
            </option>
        `).join("");

    el("awDependent").value=state.dependent;

    el("awAirport").disabled=state.dataset==="noise";
}

function renderOverview(){

    const c=analysis.counts;

    el("awOverview").innerHTML=stats([
        ["Matched activity hours",fmt(c.matched_activity_hours,0)],
        ["Matched exposure hours",fmt(c.matched_noise_hours,0)],
        ["METAR observations",fmt(c.weather_observations,0)],
        ["Correlation records",fmt(c.correlation_records,0)]
    ]);

    const r=currentCorrelation();

    el("awSelectedStatistics").innerHTML=stats([
        ["Pearson r",signed(r?.pearson_r)],
        ["Spearman ρ",signed(r?.spearman_rho)],
        ["R²",finite(r?.r_squared)
            ?fmt(r.r_squared*100,1)+"%":"—"],
        ["Samples",fmt(r?.samples,0)],
        ["Regression slope",signed(r?.slope)]
    ]);

    el("awFreshness").textContent=
        "Generated: "+
        new Date(analysis.generated_at).toLocaleString(
            "en-US",{timeZone:TZ}
        )+" MT";

    const sourceNote=state.dataset==="noise"
        ?"Modeled residential aircraft exposure."
        :"Airport activity samples include recorded movements and source-qualified hours with no detected movements.";

    const proxy=state.dataset==="aviation"&&
        state.airport!=="KBJC"
        ?" KBJC weather is a regional proxy for this airport."
        :"";

    el("awSelectionNote").textContent=
        sourceNote+" "+WINDOWS[state.window]+
        ". "+X[state.independent]+" versus "+
        Y[state.dependent]+"."+proxy;
}

function renderScatter(){

    const container=el("awScatterBody");

    const rows=sourceRows().filter(r=>
        finite(r[state.independent])&&
        finite(r[state.dependent])
    );

    if(!rows.length){

        container.innerHTML=
            '<p class="ad-note">No matched observations.</p>';

        return;
    }

    const W=1000,H=420,L=85,R=28,T=25,B=70;

    const xx=rows.map(r=>r[state.independent]);
    const yy=rows.map(r=>r[state.dependent]);

    let xmin=Math.min(...xx);
    let xmax=Math.max(...xx);
    let ymin=Math.min(...yy);
    let ymax=Math.max(...yy);

    if(xmin===xmax){
        xmin-=1;
        xmax+=1;
    }

    if(ymin===ymax){
        ymin-=1;
        ymax+=1;
    }

    const xp=(xmax-xmin)*.04;
    const yp=(ymax-ymin)*.05;

    xmin-=xp;xmax+=xp;
    ymin-=yp;ymax+=yp;

    const x=v=>L+(v-xmin)/(xmax-xmin)*(W-L-R);

    const y=v=>H-B-
        (v-ymin)/(ymax-ymin)*(H-T-B);

    let svg="";

    for(let i=0;i<=5;i++){

        const xv=xmin+(xmax-xmin)*i/5;
        const yv=ymin+(ymax-ymin)*i/5;

        svg+=`
            <line x1="${x(xv)}" x2="${x(xv)}"
                  y1="${T}" y2="${H-B}"
                  stroke="#e2e8f0"/>

            <line x1="${L}" x2="${W-R}"
                  y1="${y(yv)}" y2="${y(yv)}"
                  stroke="#e2e8f0"/>

            <text class="aw-axis"
                  x="${x(xv)}" y="${H-B+22}"
                  text-anchor="middle">
                ${fmt(xv,1)}
            </text>

            <text class="aw-axis"
                  x="${L-12}" y="${y(yv)+4}"
                  text-anchor="end">
                ${fmt(yv,1)}
            </text>`;
    }

    svg+=`<defs>
        <clipPath id="awPlotClip">
            <rect x="${L}" y="${T}"
                  width="${W-L-R}"
                  height="${H-T-B}"/>
        </clipPath>
    </defs>`;

    svg+='<g clip-path="url(#awPlotClip)">';

    rows.forEach((r,i)=>{

        const color=r.weekend?"#9333ea":"#2563eb";

        svg+=`<circle
            data-point="${i}"
            cx="${x(r[state.independent])}"
            cy="${y(r[state.dependent])}"
            r="3.2"
            fill="${color}"
            opacity=".35">
            <title>${esc(r.hour_start)}
            · ${fmt(r[state.independent])}
            · ${fmt(r[state.dependent])}</title>
        </circle>`;
    });

    const regression=currentCorrelation();

    if(finite(regression?.slope)&&
       finite(regression?.intercept)){

        const y1=regression.intercept+
                 regression.slope*xmin;

        const y2=regression.intercept+
                 regression.slope*xmax;

        svg+=`<line
            x1="${x(xmin)}" y1="${y(y1)}"
            x2="${x(xmax)}" y2="${y(y2)}"
            stroke="#dc2626"
            stroke-width="2.5"
            pointer-events="none"/>`;
    }

    svg+="</g>";

    svg+=`
        <text class="aw-axis"
              x="${(L+W-R)/2}" y="${H-15}"
              text-anchor="middle">
            ${esc(X[state.independent])}
        </text>

        <text class="aw-axis"
              transform="translate(20 ${(T+H-B)/2}) rotate(-90)"
              text-anchor="middle">
            ${esc(Y[state.dependent])}
        </text>`;

    container.innerHTML=`

        <div class="aw-legend">
            <span style="color:#2563eb">● Weekday</span>
            <span style="color:#9333ea">● Weekend</span>
            <span style="color:#dc2626">━ Linear regression</span>
        </div>

        <div class="ad-scroll">
            <svg id="awScatterPlot"
                 class="aw-chart"
                 viewBox="0 0 ${W} ${H}">
                ${svg}
            </svg>
        </div>

        <div class="ad-readout" id="awScatterReadout">
            Hover or click an observation to inspect its
            timestamp and meteorological conditions.
        </div>

        <p class="ad-note">
            Each point represents one matched hourly observation.
            Overlapping points may obscure other observations.
            Regression is descriptive and unadjusted for confounders.
        </p>`;

    let locked=false;

    function inspect(event){

        const point=event.target.closest("[data-point]");

        if(!point)return;

        const r=rows[Number(point.dataset.point)];

        el("awScatterReadout").innerHTML=`
            <strong>${esc(r.hour_start)}</strong>
            · ${esc(r.weekday)}
            · ${esc(X[state.independent])}:
              ${fmt(r[state.independent])}
            · ${esc(Y[state.dependent])}:
              ${fmt(r[state.dependent])}
            <br>
            ${esc(r.flight_category||"Unknown flight category")}
            · Wind: ${fmt(r.wind_kt)} kt
            · Gust: ${fmt(r.gust_kt)} kt
            · Visibility: ${fmt(r.visibility_mi)} mi
            · METAR age: ${fmt(r.weather_age_minutes)} min
        `;
    }

    el("awScatterPlot").onpointerover=e=>{
        if(!locked)inspect(e);
    };

    el("awScatterPlot").onclick=e=>{

        if(locked){
            locked=false;
            return;
        }

        inspect(e);
        locked=true;
    };
}

function correlationColor(v){

    if(!finite(v))return "#f1f5f9";

    const a=.08+.82*Math.abs(v);

    return v>=0
        ?`rgba(29,78,216,${a})`
        :`rgba(185,28,28,${a})`;
}

function renderMatrix(){

    const variables=dependentVariables();

    const records=analysis.correlations.filter(r=>
        r.dataset===state.dataset&&
        r.airport===airport()&&
        r.window===state.window
    );

    const lookup=new Map(
        records.map(r=>[
            r.independent+"|"+r.dependent,r
        ])
    );

    el("awMatrixBody").innerHTML=`

        <div class="aw-legend">
            <span>−1</span>
            <div class="aw-correlation-scale"></div>
            <span>+1</span>
            <span>Click a cell to inspect its regression.</span>
        </div>

        <div class="ad-scroll">
        <table class="aw-matrix">

        <thead><tr>
            <th>Weather variable</th>
            ${variables.map(y=>
                `<th>${esc(Y[y])}</th>`
            ).join("")}
        </tr></thead>

        <tbody>

        ${Object.entries(X).map(([x,label])=>`

            <tr>
                <th>${esc(label)}</th>

                ${variables.map(y=>{

                    const r=lookup.get(x+"|"+y);
                    const v=r?.[state.coefficient];

                    const selected=
                        state.independent===x&&
                        state.dependent===y;

                    return `<td
                        data-x="${x}"
                        data-y="${y}"
                        class="${selected?"aw-selected":""}"
                        style="background:${correlationColor(v)};
                        color:${Math.abs(v||0)>.65?"white":"#172b44"}">
                        <strong>${signed(v)}</strong>
                        <small>n=${fmt(r?.samples,0)}</small>
                    </td>`;

                }).join("")}
            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;

    el("awMatrixBody").querySelectorAll("[data-x]")
        .forEach(cell=>{

            cell.onclick=()=>{

                state.independent=cell.dataset.x;
                state.dependent=cell.dataset.y;

                el("awIndependent").value=state.independent;
                el("awDependent").value=state.dependent;

                save();
                render();

                el("awScatter").open=true;

                el("awScatter").scrollIntoView({
                    behavior:"smooth",
                    block:"start"
                });
            };
        });
}

function conditionalMetric(){

    const allowed=state.dataset==="noise"
        ?[
            "audible_minutes","aircraft_minutes",
            "above_10_minutes","above_20_minutes"
        ]
        :["events","touch_and_goes"];

    return allowed.includes(state.dependent)
        ?state.dependent:allowed[0];
}

function distribution(id,variable,order){

    const metric=conditionalMetric();

    const record=analysis.distributions.find(r=>
        r.dataset===state.dataset&&
        r.airport===airport()&&
        r.variable===variable&&
        r.metric===metric
    );

    if(!record?.groups?.length){

        el(id).innerHTML=
            '<p class="ad-note">No qualifying distribution.</p>';

        return;
    }

    const groups=record.groups.slice().sort(
        (a,b)=>order.indexOf(a.group)-order.indexOf(b.group)
    );

    const max=Math.max(1,...groups.map(r=>r.mean));

    const baseline=groups.find(
        g=>g.group===order[0]
    )?.mean;

    el(id).innerHTML=`

        <p class="ad-note">
            ${esc(Y[metric])} per sampled daytime hour.
            These precomputed distributions use the
            daytime window regardless of the explorer's
            selected time window.
        </p>

        <div class="ad-scroll">
        <table class="ad-table">

        <thead><tr>
            <th>Condition</th>
            <th>Mean</th>
            <th>Median</th>
            <th>Samples</th>
            <th>Change vs first category</th>
            <th>Relative mean</th>
        </tr></thead>

        <tbody>

        ${groups.map((g,i)=>`

            <tr>
                <td>${esc(g.group)}</td>
                <td><strong>${fmt(g.mean)}</strong></td>
                <td>${fmt(g.median)}</td>
                <td class="${g.samples<30
                    ?"aw-sample-limited":""}">
                    ${fmt(g.samples,0)}
                </td>
                <td>${finite(baseline)&&baseline>0
                    ?fmt((g.mean-baseline)/baseline*100,1)+"%"
                    :"—"}</td>
                <td>
                    <div class="aw-bar">
                        <i style="
                            width:${100*g.mean/max}%;
                            background:${g.samples<30
                                ?"#94a3b8":"#2563eb"}">
                        </i>
                    </div>
                </td>
            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>

        <p class="ad-note">
            Samples below 30 are highlighted as limited.
            Gray bars indicate limited sample groups.
        </p>`;
}

function renderHistory(){

    const rows=analysis.daily_comparison.slice(-30).reverse();

    el("awHistoryBody").innerHTML=`

        <p class="ad-note">
            Recent daily comparisons. Weather summaries
            cover daytime reports; movement and noise totals
            cover the full calendar day. Missing values
            remain unavailable.
        </p>

        <div class="ad-scroll">
        <table class="ad-table">

        <thead><tr>
            <th>Date</th>
            <th>Mean temp °F</th>
            <th>Mean wind kt</th>
            <th>Max gust kt</th>
            <th>VFR reports</th>
            <th>KBJC T&G</th>
            <th>Audible min</th>
            <th>≥20 dBA min</th>
        </tr></thead>

        <tbody>

        ${rows.map(r=>`

            <tr>
                <td>${r.date}</td>

                <td>${r.weather_screen_pass
                    ?fmt(r.mean_report_temperature_f,1):"—"}</td>

                <td>${r.weather_screen_pass
                    ?fmt(r.mean_report_wind_kt,1):"—"}</td>

                <td>${r.weather_screen_pass
                    ?fmt(r.maximum_reported_gust_kt,0):"—"}</td>

                <td>${r.weather_screen_pass&&
                    finite(r.vfr_report_pct)
                    ?fmt(r.vfr_report_pct,1)+"%":"—"}</td>

                <td>${fmt(r.airports?.KBJC?.touch_and_goes,0)}</td>
                <td>${fmt(r.noise?.audible_minutes,0)}</td>
                <td>${fmt(r.noise?.above_20_minutes,0)}</td>
            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;
}

function renderBaseline(){

    const days=[
        "Monday","Tuesday","Wednesday",
        "Thursday","Friday","Saturday","Sunday"
    ];

    const lookup=new Map(
        analysis.noise_baseline.map(r=>[
            r.weekday+"|"+r.hour,r
        ])
    );

    el("awBaselineBody").innerHTML=`

        <p class="ad-note">
            Historical mean modeled audible minutes
            per hour by weekday and local clock hour.
            This is a historical baseline, not a forecast.
            No weather adjustment has been applied.
        </p>

        <div class="ad-scroll">
        <table class="aw-heatmap">

        <thead><tr>
            <th>Weekday</th>

            ${Array.from({length:24},(_,h)=>
                `<th>${String(h).padStart(2,"0")}</th>`
            ).join("")}

        </tr></thead>

        <tbody>

        ${days.map(day=>`

            <tr>
                <th>${day.slice(0,3)}</th>

                ${Array.from({length:24},(_,h)=>{

                    const r=lookup.get(day+"|"+h);

                    if(!r)
                        return '<td style="background:#f1f5f9">—</td>';

                    const v=r.mean_audible_minutes;
                    const a=Math.min(1,v/60);

                    return `<td
                        title="${day} ${h}:00 · ${fmt(v,1)} min · n=${r.samples}"
                        style="background:rgba(194,65,12,${.05+.9*a});
                        color:${a>.6?"white":"#172b44"}">
                        ${fmt(v,1)}
                    </td>`;

                }).join("")}

            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;
}

function renderQuality(){

    const categories=[
        ["Airport activity",analysis.rejections.activity],
        ["Modeled residential exposure",analysis.rejections.noise]
    ];

    el("awQualityBody").innerHTML=categories.map(
        ([name,values])=>`

            <h3>${esc(name)}</h3>

            <table class="ad-table">
                <thead><tr>
                    <th>Exclusion reason</th>
                    <th>Records</th>
                </tr></thead>
                <tbody>

                ${Object.entries(values).map(([k,v])=>`
                    <tr>
                        <td>${esc(k.replaceAll("_"," "))}</td>
                        <td>${fmt(v,0)}</td>
                    </tr>
                `).join("")}

                </tbody>
            </table>

        `
    ).join("");

    const sampling=analysis.airport_sampling||{};

    el("awQualityBody").insertAdjacentHTML(
        "afterbegin",
        `<div id="awSamplingSummary">
        <h3>Qualified hourly sampling frame</h3>

        <div class="ad-scroll">
        <table class="ad-table">
        <thead><tr>
            <th>Airport</th>
            <th>Matched hours</th>
            <th>Event-bearing hours</th>
            <th>Zero-detected hours</th>
            <th>Zero share</th>
        </tr></thead>

        <tbody>
        ${Object.entries(sampling).map(([airport,r])=>{
            const n=r.matched_hours||0;
            const z=r.zero_activity_hours||0;

            return `<tr>
                <td>${esc(airport)}</td>
                <td>${fmt(n,0)}</td>
                <td>${fmt(r.event_bearing_hours||0,0)}</td>
                <td>${fmt(z,0)}</td>
                <td>${n?fmt(100*z/n,1)+"%":"—"}</td>
            </tr>`;
        }).join("")}
        </tbody>
        </table>
        </div>

        <p class="ad-note">
            Zero-detected-activity hours require qualified
            monitoring from the selected historical or live
            source. They do not prove that no aircraft operated.
        </p>
        </div>`
    );

    const comparisons=(analysis.matched_wind_comparisons||[])
        .filter(r=>r.dataset===state.dataset&&
                   r.airport===airport());

    el("awQualityBody").insertAdjacentHTML(
        "beforeend",
        `<h3>Matched-sample wind and gust comparison</h3>

        <table class="ad-table">
        <thead><tr>
            <th>Metric</th>
            <th>Samples</th>
            <th>Sustained wind r</th>
            <th>Reported gust r</th>
        </tr></thead>

        <tbody>
        ${comparisons.map(r=>`
            <tr>
                <td>${esc(Y[r.metric]||r.metric)}</td>
                <td>${fmt(r.samples,0)}</td>
                <td>${signed(r.sustained_wind.pearson_r)}</td>
                <td>${signed(r.reported_gust.pearson_r)}</td>
            </tr>
        `).join("")}
        </tbody>
        </table>

        <p class="ad-note">
            Both coefficients use identical daytime observations
            containing sustained wind and reported gust values.
            Results remain descriptive and conditional on
            gust-reporting conditions.
        </p>`
    );
}

function renderMethod(){

    el("awMethodBody").innerHTML=`

        <div class="aw-methodology">

        ${Object.entries(analysis.methodology).map(([k,v])=>`

            <p>
                <strong>${esc(k.replaceAll("_"," "))}:</strong>
                ${esc(v)}
            </p>

        `).join("")}

        </div>

        <div class="ad-warning">
            Current correlations are descriptive associations.
            The aircraft activity dataset includes qualified
            zero-detected-movement hours. Heartbeat coverage
            does not guarantee complete ADS-B reception. Historical policy changes,
            weather, seasonality and time of day may be
            confounded. Acoustic exposure is modeled,
            not measured. Prediction and causal inference
            require additional validation.
        </div>`;
}

function render(){

    renderOverview();
    renderScatter();
    renderMatrix();

    distribution(
        "awWindBody","wind_speed",
        ["0–4 kt","5–9 kt","10–14 kt",
         "15–19 kt","20–24 kt","25+ kt"]
    );

    distribution(
        "awGustBody","wind_gust",
        ["Below 15 kt","15–24 kt",
         "25–34 kt","35+ kt"]
    );

    distribution(
        "awFlightBody","flight_category",
        ["VFR","MVFR","IFR","LIFR"]
    );

    distribution(
        "awSectorBody","wind_sector",
        ["N","NE","E","SE","S","SW","W","NW"]
    );

    distribution(
        "awTemperatureBody","temperature",
        ["Below 32°F","32–44°F","45–59°F",
         "60–74°F","75–89°F","90°F+"]
    );

    renderHistory();
    renderBaseline();
    renderQuality();
    renderMethod();
}

async function load(){

    const stamp=Date.now();

    const [a,m]=await Promise.all([
        "aviation_weather_analysis.json",
        "aviation_weather_matched.json"
    ].map(async name=>{

        const response=await fetch(
            name+"?t="+stamp,
            {cache:"no-store"}
        );

        if(!response.ok)
            throw new Error(
                name+": HTTP "+response.status
            );

        return response.json();
    }));

    if(a.generated_at!==m.generated_at)
        throw new Error("Inconsistent analytical export timestamps");

    analysis=a;
    matched=m;

    if(!el("awDataset"))
        shell();

    render();
}

load().catch(e=>{

    root.textContent=
        "Aviation Weather Intelligence unavailable: "+
        e.message;
});

setInterval(()=>{

    load().catch(e=>{

        if(el("awFreshness"))
            el("awFreshness").textContent=
                "Refresh failed: "+e.message;

    });

},600000);

})();

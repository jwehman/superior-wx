"use strict";

(() => {

const root=document.getElementById("adDashboard");
const TZ="America/Denver";
const KEY="superior-aircraft-forecast-v1";

let forecast,verification,diagnostics;

let state={
    metric:"audible_minutes",
    day:"all",
    sections:{}
};

const labels={
    audible_minutes:"Audible aircraft minutes",
    above_10_minutes:"≥10 dBA above ambient",
    above_20_minutes:"≥20 dBA above ambient"
};

try{
    Object.assign(
        state,
        JSON.parse(localStorage.getItem(KEY)||"{}")
    );
}catch(_){}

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

function fmt(v,d=1){
    return finite(v)
        ?v.toLocaleString("en-US",{
            maximumFractionDigits:d
        })
        :"—";
}

function duration(v){

    if(!finite(v))return "—";

    const n=Math.round(v);

    return n>=60
        ?Math.floor(n/60)+"h "+n%60+"m"
        :n+"m";
}

function save(){
    try{
        localStorage.setItem(KEY,JSON.stringify(state));
    }catch(_){}
}

function dateLabel(value){

    return new Date(
        value+"T12:00:00Z"
    ).toLocaleDateString(
        "en-US",{
            timeZone:TZ,
            weekday:"short",
            month:"short",
            day:"numeric"
        }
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

function shell(){

    root.innerHTML=`

        <div class="ad-panel">

        <h2>Seven-Day Aircraft Exposure Outlook</h2>

        <p id="afFreshness" class="ad-note"></p>

        <div class="af-banner">
            Experimental forecast. Historical model testing
            demonstrated conditional predictive skill using
            observed weather. Operational forecast accuracy
            is now being evaluated prospectively.
            Predicted minutes describe modeled exposure,
            not measured sound levels.
        </div>

        <div id="afCards" class="af-cards"></div>

        <div class="aw-controls">

            <label>Exposure metric
                <select id="afMetric">
                    ${Object.entries(labels).map(([k,v])=>
                        `<option value="${k}">${esc(v)}</option>`
                    ).join("")}
                </select>
            </label>

            <label>Forecast date
                <select id="afDay"></select>
            </label>

        </div>

        </div>

        ${section("afHourly",
            "Hourly Aircraft Exposure Forecast",true)}

        ${section("afHeatmap",
            "Seven-Day Hourly Exposure Heatmap",true)}

        ${section("afDaily",
            "Daily Forecast Details",true)}

        ${section("afWeather",
            "Forecast Weather Inputs")}

        ${section("afValidation",
            "Historical Model Validation")}

        ${section("afVerification",
            "Legacy Pooled Forecast Verification",false)}

        ${section("afMethod",
            "Forecast Methodology and Limitations")}

    `;

    el("afMetric").value=state.metric;

    el("afMetric").onchange=e=>{
        state.metric=e.target.value;
        save();
        render();
    };

    el("afDay").onchange=e=>{
        state.day=e.target.value;
        save();
        render();
    };

    root.querySelectorAll("details").forEach(d=>{
        d.addEventListener("toggle",()=>{
            state.sections[d.id]=d.open;
            save();
        });
    });
}

function renderCards(){

    el("afCards").innerHTML=forecast.daily.map(r=>{

        const label=r.exposure_classification||"Partial";

        const style=label.toLowerCase()
            .replaceAll(" ","-");

        const v=r.predicted_exposure_minutes;

        return `<div class="af-card">

            <h3>${dateLabel(r.date)}</h3>

            <span class="af-label af-${style}">
                ${esc(label)}
            </span>

            <strong>${duration(v.audible_minutes)}</strong>

            <small>Modeled audible exposure</small>

            <small>≥10 dBA:
                ${duration(v.above_10_minutes)}
            </small>

            <small>≥20 dBA:
                ${duration(v.above_20_minutes)}
            </small>

            <small>Wind:
                ${fmt(r.mean_daytime_wind_kt)} kt
            </small>

            <small>Gust:
                ${fmt(r.maximum_daytime_gust_kt)} kt
            </small>

            <small>
                ${r.usable_hours} forecast hours
            </small>

        </div>`;

    }).join("");
}

function renderHourly(){

    const rows=forecast.hourly.filter(r=>
        !r.partial_current_hour&&
        (state.day==="all"||r.date===state.day)
    );

    if(!rows.length){

        el("afHourlyBody").innerHTML=
            "<p>No qualifying forecast hours.</p>";

        return;
    }

    const W=1100,H=340,L=60,R=25,T=25,B=55;

    const x=i=>L+i/Math.max(1,rows.length-1)*(W-L-R);
    const y=v=>H-B-v/60*(H-T-B);

    let svg="";

    for(let v=0;v<=60;v+=10){

        svg+=`<line
            x1="${L}" x2="${W-R}"
            y1="${y(v)}" y2="${y(v)}"
            stroke="#e2e8f0"/>

            <text x="${L-9}" y="${y(v)+4}"
                text-anchor="end"
                fill="#64748b" font-size="12">
                ${v}
            </text>`;
    }

    rows.forEach((r,i)=>{

        if(i===0||r.hour===0){

            svg+=`<line
                x1="${x(i)}" x2="${x(i)}"
                y1="${T}" y2="${H-B}"
                stroke="#cbd5e1"/>

                <text x="${x(i)}" y="${H-16}"
                    font-size="11"
                    fill="#64748b"
                    text-anchor="middle">
                    ${r.date.slice(5)}
                </text>`;
        }

        if(state.day!=="all"&&r.hour%3===0){

            svg+=`<text
                x="${x(i)}"
                y="${H-B+19}"
                font-size="11"
                fill="#64748b"
                text-anchor="middle">
                ${String(r.hour).padStart(2,"0")}:00
            </text>`;
        }
    });

    let path="";
    let previousValid=false;

    rows.forEach((r,i)=>{

        const v=r.exposure[state.metric];

        if(!finite(v.predicted_minutes)){

            previousValid=false;
            return;
        }

        if(finite(v.experimental_lower)&&
           finite(v.experimental_upper)){

            svg+=`<line
                x1="${x(i)}" x2="${x(i)}"
                y1="${y(v.experimental_lower)}"
                y2="${y(v.experimental_upper)}"
                stroke="#93c5fd"
                stroke-width="4"
                opacity=".45"/>`;
        }

        path+=(previousValid?" L":" M")+
            x(i)+" "+y(v.predicted_minutes);

        previousValid=true;
    });

    svg+=`<path d="${path}"
        fill="none"
        stroke="#2563eb"
        stroke-width="2.5"/>`;

    rows.forEach((r,i)=>{

        const value=r.exposure[state.metric]
            .predicted_minutes;

        if(!finite(value))return;

        svg+=`<circle
            data-index="${i}"
            cx="${x(i)}"
            cy="${y(value)}"
            r="4"
            fill="#2563eb">

            <title>${esc(r.hour_start)}
                · ${fmt(value)} minutes</title>

        </circle>`;
    });

    el("afHourlyBody").innerHTML=`

        <div class="aw-legend">

            <span style="color:#2563eb">
                ━ ${esc(labels[state.metric])}
            </span>

            <span style="color:#64748b">
                │ Experimental daytime residual range
            </span>

        </div>

        <div class="ad-scroll">

        <svg id="afPlot" class="af-chart"
            viewBox="0 0 ${W} ${H}">
            ${svg}
        </svg>

        </div>

        <div class="ad-readout" id="afReadout">
            Hover over a forecast point for details.
        </div>

        <p class="ad-note">
            Residual ranges are not independently calibrated
            operational forecast probability intervals.
        </p>`;

    el("afPlot").onpointerover=e=>{

        const point=e.target.closest("[data-index]");

        if(!point)return;

        const r=rows[Number(point.dataset.index)];

        const v=r.exposure[state.metric];

        el("afReadout").innerHTML=`

            <strong>${esc(r.hour_start)}</strong>

            · Predicted: ${fmt(v.predicted_minutes)}
            minutes

            · Wind: ${fmt(r.wind_kt)} kt

            · Gust: ${fmt(r.gust_kt)} kt

            · ${esc(r.flight_category||"Unknown flight category")}

            <br>

            ${esc(r.short_forecast||"")}

            · Input quality:
            ${esc(r.weather_input_status.replaceAll("_"," "))}
        `;
    };
}

function renderHeatmap(){

    const lookup=new Map();

    for(const r of forecast.hourly){

        if(!r.partial_current_hour){

            lookup.set(
                r.date+"|"+r.hour,
                r
            );
        }
    }

    el("afHeatmapBody").innerHTML=`

        <p class="ad-note">
            ${esc(labels[state.metric])} per local hour.
            Blank cells indicate elapsed or unavailable hours.
        </p>

        <div class="ad-scroll">

        <table class="af-hourly">

        <thead><tr>

            <th>Date</th>

            ${Array.from({length:24},(_,h)=>
                `<th>${String(h).padStart(2,"0")}</th>`
            ).join("")}

        </tr></thead>

        <tbody>

        ${forecast.daily.map(day=>`

            <tr>

                <th>${dateLabel(day.date)}</th>

                ${Array.from({length:24},(_,h)=>{

                    const r=lookup.get(day.date+"|"+h);

                    const v=r?.exposure?.[state.metric]
                        ?.predicted_minutes;

                    if(!finite(v)){

                        return '<td style="background:#f1f5f9">·</td>';
                    }

                    const a=v/60;

                    return `<td
                        title="${day.date} ${h}:00 · ${fmt(v)} min"
                        style="background:rgba(194,65,12,${.06+.9*a});
                        color:${a>.65?"white":"#172b44"}">

                        ${fmt(v,0)}

                    </td>`;

                }).join("")}

            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;
}

function renderDaily(){

    el("afDailyBody").innerHTML=`

        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Date</th>
            <th>Classification</th>
            <th>Usable hours</th>
            <th>Audible</th>
            <th>≥10 dBA</th>
            <th>≥20 dBA</th>
            <th>Wind kt</th>
            <th>Gust kt</th>
            <th>Known flight category hours</th>
        </tr></thead>

        <tbody>

        ${forecast.daily.map(r=>{

            const v=r.predicted_exposure_minutes;

            return `<tr>

                <td>${r.date}</td>

                <td>
                    ${esc(r.exposure_classification||"Partial")}
                </td>

                <td>
                    ${r.usable_hours}/${r.expected_full_day_hours}
                </td>

                <td>${duration(v.audible_minutes)}</td>
                <td>${duration(v.above_10_minutes)}</td>
                <td>${duration(v.above_20_minutes)}</td>

                <td>${fmt(r.mean_daytime_wind_kt)}</td>
                <td>${fmt(r.maximum_daytime_gust_kt)}</td>

                <td>${r.known_flight_category_hours}</td>

            </tr>`;

        }).join("")}

        </tbody>
        </table>
        </div>

        <p class="ad-note">
            Partial-day totals include remaining complete
            forecast hours only. Daily exposure classes
            are descriptive display categories.
        </p>`;
}

function renderWeather(){

    const rows=forecast.hourly.filter(r=>
        !r.partial_current_hour&&
        (state.day==="all"||r.date===state.day)
    );

    el("afWeatherBody").innerHTML=`

        <p class="ad-note">
            Source: ${esc(forecast.weather_source)}
            <br>
            Forecast updated:
            ${esc(forecast.weather_updated_at||"Unavailable")}
            <br>
            Forecast model input profiles:
            ${Object.entries(forecast.model_profile_counts||{})
                .map(([k,v])=>
                    esc(k.replaceAll("_"," "))+
                    ": "+fmt(v,0)+" hours"
                ).join(" · ")}
        </p>

        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Missing weather variable</th>
            <th>Forecast hours</th>
        </tr></thead>

        <tbody>

        ${Object.entries(
            forecast.weather_missing_inputs||{}
        ).map(([k,v])=>`

            <tr>
                <td>${esc(k.replaceAll("_"," "))}</td>
                <td>${fmt(v,0)}</td>
            </tr>

        `).join("")}

        </tbody>
        </table>

        <table class="ad-table">

        <thead><tr>
            <th>Time</th>
            <th>Temperature °F</th>
            <th>Wind kt</th>
            <th>Gust kt</th>
            <th>Visibility mi</th>
            <th>Ceiling ft</th>
            <th>Flight category</th>
        </tr></thead>

        <tbody>

        ${rows.map(r=>`

            <tr>

                <td>${esc(r.hour_start.slice(0,16))}</td>

                <td>${fmt(r.temperature_f)}</td>
                <td>${fmt(r.wind_kt)}</td>
                <td>${fmt(r.gust_kt)}</td>
                <td>${fmt(r.visibility_mi)}</td>
                <td>${fmt(r.ceiling_ft,0)}</td>

                <td>${esc(r.flight_category||"Unknown")}</td>

            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;
}

function renderValidation(){

    el("afValidationBody").innerHTML=`

        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Target</th>
            <th>Model</th>
            <th>Conditional hourly MAE</th>
            <th>Improvement vs calendar</th>
            <th>Original interval coverage</th>
            <th>Matched daytime dates</th>
            <th>Matched daytime MAE</th>
        </tr></thead>

        <tbody>

        ${Object.entries(diagnostics.targets).map(([k,r])=>`

            <tr>

                <td>${esc(labels[k]||k)}</td>
                <td>${esc(r.model)}</td>

                <td>${fmt(r.hourly_test_mae)} min</td>

                <td>${fmt(r.hourly_test_skill_pct)}%</td>

                <td>
                    ${fmt(r.original_interval_coverage_pct)}%
                </td>

                <td>
                    ${r.matched_daytime_evaluation.days}
                </td>

                <td>
                    ${fmt(r.matched_daytime_evaluation.mae)} min
                </td>

            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>

        <p class="ad-note">
            Historical validation used observed weather,
            not archived forecast weather.
            Residual intervals have subsequently been
            recalibrated and require independent verification.
        </p>`;
}

function renderVerification(){

    const rows=verification.summaries.filter(
        r=>r.target===state.metric
    );

    el("afVerificationBody").innerHTML=`

        <div class="ad-stats">

            <div class="ad-stat">
                <span>Archived forecast runs</span>
                <strong>
                    ${fmt(verification.forecast_archive_runs,0)}
                </strong>
            </div>

            <div class="ad-stat">
                <span>Archived hourly predictions</span>
                <strong>
                    ${fmt(verification.archived_hourly_predictions,0)}
                </strong>
            </div>

            <div class="ad-stat">
                <span>Verified records</span>
                <strong>
                    ${fmt(verification.qualified_verification_records,0)}
                </strong>
            </div>

            <div class="ad-stat">
                <span>Verification dates</span>
                <strong>
                    ${fmt(verification.verification_dates,0)}
                </strong>
            </div>

        </div>

        <h3>${esc(labels[state.metric])} — daytime</h3>

        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Forecast lead</th>
            <th>Samples</th>
            <th>Dates</th>
            <th>MAE</th>
            <th>RMSE</th>
            <th>Bias</th>
            <th>R²</th>
            <th>Status</th>
        </tr></thead>

        <tbody>

        ${rows.map(r=>{

            const v=r.daytime;

            return `<tr>

                <td>${esc(r.lead_band)}</td>

                <td>${fmt(v.samples,0)}</td>
                <td>${fmt(v.distinct_dates,0)}</td>

                <td>${fmt(v.mae)}</td>
                <td>${fmt(v.rmse)}</td>
                <td>${fmt(v.bias)}</td>
                <td>${fmt(v.r_squared,3)}</td>

                <td>
                    ${esc(v.status.replaceAll("_"," "))}
                </td>

            </tr>`;

        }).join("")}

        </tbody>
        </table>
        </div>

        <p class="ad-note">
            Legacy pooled statistics combine forecast model versions. Use the separate Model-Version Forecast Verification panel for corrected model performance. Verification uses predictions archived before
            each observed hour. Statistics will populate
            as completed qualified days accumulate.
            Bias is predicted minus observed exposure.
        </p>`;
}

function renderMethod(){

    el("afMethodBody").innerHTML=`

        <div class="aw-methodology">

        <h3>Forecast limitations</h3>

        <ul>
            ${forecast.limitations.map(v=>
                `<li>${esc(v)}</li>`
            ).join("")}
        </ul>

        <h3>Verification methodology</h3>

        ${Object.entries(verification.methodology)
            .filter(([k])=>k!=="limitations")
            .map(([k,v])=>`

                <p>
                    <strong>
                        ${esc(k.replaceAll("_"," "))}:
                    </strong>

                    ${esc(v)}
                </p>

            `).join("")}

        </div>`;
}

function render(){

    const age=(
        Date.now()-Date.parse(forecast.generated_at)
    )/3600000;

    el("afFreshness").textContent=
        "Generated: "+
        new Date(forecast.generated_at).toLocaleString(
            "en-US",{timeZone:TZ}
        )+" MT · Age: "+fmt(age)+" hours"+
        (age>3?" · STALE FORECAST":"");

    el("afFreshness").classList.toggle(
        "af-stale",age>3
    );

    el("afDay").innerHTML=

        '<option value="all">All forecast dates</option>'+

        forecast.daily.map(r=>

            `<option value="${r.date}">
                ${dateLabel(r.date)}
            </option>`

        ).join("");

    if(state.day!=="all"&&
       !forecast.daily.some(r=>r.date===state.day)){

        state.day="all";
    }

    el("afDay").value=state.day;

    renderCards();
    renderHourly();
    renderHeatmap();
    renderDaily();
    renderWeather();
    renderValidation();

    if(forecast.fallback_models){

        el("afValidationBody").insertAdjacentHTML(
            "beforeend",
            `<h3>Reduced-input forecast model benchmark</h3>

            <div class="ad-scroll">
            <table class="ad-table">
            <thead><tr>
                <th>Target</th>
                <th>Model</th>
                <th>Historical MAE</th>
                <th>Calendar baseline MAE</th>
            </tr></thead>

            <tbody>

            ${Object.entries(forecast.fallback_models)
                .map(([k,r])=>`
                    <tr>
                        <td>${esc(labels[k]||k)}</td>
                        <td>${esc(r.model)}</td>
                        <td>${fmt(r.historical_deployed_mae)}</td>
                        <td>${fmt(r.historical_baseline_mae)}</td>
                    </tr>
                `).join("")}

            </tbody>
            </table>
            </div>

            <p class="ad-note">
                The original validation table describes
                full-input model performance. The reduced-input
                benchmark uses previously examined historical
                test dates and observed weather. Neither establishes
                operational forecast accuracy.
            </p>`
        );
    }
    renderVerification();
    renderMethod();
}

async function load(){

    const stamp=Date.now();

    const products=await Promise.all([

        "aviation_forecast.json",
        "aviation_forecast_verification.json",
        "aviation_model_diagnostics.json"

    ].map(async name=>{

        const response=await fetch(
            name+"?t="+stamp,
            {cache:"no-store"}
        );

        if(!response.ok){

            throw new Error(
                name+": HTTP "+response.status
            );
        }

        return response.json();
    }));

    [forecast,verification,diagnostics]=products;

    if(!el("afMetric"))shell();

    render();
}

load().catch(e=>{

    root.textContent=
        "Aircraft Exposure Forecast unavailable: "+
        e.message;
});

setInterval(()=>{

    load().catch(e=>{

        if(el("afFreshness")){

            el("afFreshness").textContent=
                "Refresh failed: "+e.message;
        }
    });

},600000);

})();

"use strict";

(() => {

const KEY="superior-forecast-versions-v1";

let data;

let state={
    profile:"reduced_input",
    target:"audible_minutes",
    generation:"latest",
    open:false
};

try{

    Object.assign(
        state,
        JSON.parse(localStorage.getItem(KEY)||"{}")
    );

}catch(_){}

const labels={
    audible_minutes:"Audible aircraft minutes",
    above_10_minutes:"≥10 dBA above ambient",
    above_20_minutes:"≥20 dBA above ambient"
};

function el(id){

    return document.getElementById(id);
}

function fmt(v,d=2){

    return typeof v==="number"&&Number.isFinite(v)
        ?v.toLocaleString("en-US",{
            maximumFractionDigits:d
        })
        :"—";
}

function esc(v){

    return String(v??"").replace(/[&<>"']/g,c=>({
        "&":"&amp;","<":"&lt;",">":"&gt;",
        '"':"&quot;","'":"&#39;"
    }[c]));
}

function save(){

    try{

        localStorage.setItem(
            KEY,JSON.stringify(state)
        );

    }catch(_){}
}

function initialize(){

    const panel=el("afVersionPanel");

    if(!panel)return;

    panel.open=state.open;

    panel.innerHTML=`

        <summary>
            Model-Version Forecast Verification
        </summary>

        <div class="ad-body">

            <p class="ad-note" id="afvFreshness"></p>

            <div class="af-banner">
                Corrected and legacy predictions are
                evaluated separately. Each model parameter
                generation retains its own prospective
                performance history.
            </div>

            <div class="aw-controls">

                <label>Input profile
                    <select id="afvProfile"></select>
                </label>

                <label>Exposure target
                    <select id="afvTarget">
                        ${Object.entries(labels).map(([k,v])=>
                            `<option value="${k}">
                                ${esc(v)}
                            </option>`
                        ).join("")}
                    </select>
                </label>

                <label>Parameter generation
                    <select id="afvGeneration"></select>
                </label>

            </div>

            <div id="afvInventory"></div>

            <h3>Prospective Hourly Verification</h3>
            <div id="afvHourly"></div>

            <h3>D+1 Daily Forecast Verification</h3>
            <div id="afvDaily"></div>

            <p class="ad-note">
                Daily comparisons use the previous day's
                forecast nearest 08:00 local time and
                require complete qualified hourly coverage.
                Experimental interval coverage is evaluated
                only for archived hourly bounds.
            </p>

        </div>`;

    panel.addEventListener("toggle",()=>{

        state.open=panel.open;
        save();
    });

    el("afvProfile").onchange=e=>{

        state.profile=e.target.value;
        state.generation="latest";
        save();
        render();
    };

    el("afvTarget").onchange=e=>{

        state.target=e.target.value;
        state.generation="latest";
        save();
        render();
    };

    el("afvGeneration").onchange=e=>{

        state.generation=e.target.value;
        save();
        render();
    };

    load().catch(showError);
}

function showError(e){

    if(el("afvFreshness")){

        el("afvFreshness").textContent=
            "Version-aware verification unavailable: "+
            e.message;
    }
}

function render(){

    const profiles=[
        ...new Set(
            data.summaries.map(r=>r.model_profile)
        )
    ];

    if(!profiles.includes(state.profile)){

        state.profile=profiles[0]||"reduced_input";
    }

    el("afvProfile").innerHTML=profiles.map(p=>`

        <option value="${esc(p)}">
            ${esc(p.replaceAll("_"," "))}
        </option>

    `).join("");

    el("afvProfile").value=state.profile;
    el("afvTarget").value=state.target;

    const candidates=data.summaries.filter(r=>

        r.model_profile===state.profile&&
        r.target===state.target

    ).sort((a,b)=>

        Date.parse(b.parameter_generated_at)-
        Date.parse(a.parameter_generated_at)
    );

    const generations=[
        ...new Set(
            candidates.map(r=>r.parameter_generated_at)
        )
    ];

    el("afvGeneration").innerHTML=

        '<option value="latest">Latest generation</option>'+

        generations.map(g=>`

            <option value="${esc(g)}">
                ${esc(g)}
            </option>

        `).join("");

    if(
        state.generation!=="latest"&&
        !generations.includes(state.generation)
    ){

        state.generation="latest";
    }

    el("afvGeneration").value=state.generation;

    const selected=state.generation==="latest"

        ?candidates[0]

        :candidates.find(
            r=>r.parameter_generated_at===state.generation
        );

    el("afvFreshness").textContent=

        "Generated: "+
        new Date(data.generated_at).toLocaleString(
            "en-US",{timeZone:"America/Denver"}
        )+" MT";

    el("afvInventory").innerHTML=`

        <div class="ad-stats">

            <div class="ad-stat">
                <span>Archived runs</span>
                <strong>${fmt(data.archive_runs,0)}</strong>
            </div>

            <div class="ad-stat">
                <span>Model identities</span>
                <strong>${fmt(data.model_identities,0)}</strong>
            </div>

            <div class="ad-stat">
                <span>Selected model</span>
                <strong>${esc(selected?.model||"—")}</strong>
            </div>

            <div class="ad-stat">
                <span>Selected archived predictions</span>
                <strong>
                    ${fmt(selected?.archived_predictions,0)}
                </strong>
            </div>

        </div>`;

    if(!selected){

        el("afvHourly").textContent=
            "No archived predictions for this selection.";

        el("afvDaily").textContent=
            "No daily verification records.";

        return;
    }

    el("afvHourly").innerHTML=`

        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Forecast lead</th>
            <th>Daytime samples</th>
            <th>Dates</th>
            <th>MAE</th>
            <th>RMSE</th>
            <th>Bias</th>
            <th>Interval samples</th>
            <th>Interval coverage</th>
            <th>Status</th>
        </tr></thead>

        <tbody>

        ${selected.lead_bands.map(r=>{

            const m=r.daytime;

            return `<tr>

                <td>${esc(r.lead_band)}</td>
                <td>${fmt(m.samples,0)}</td>
                <td>${fmt(m.distinct_dates,0)}</td>
                <td>${fmt(m.mae)}</td>
                <td>${fmt(m.rmse)}</td>
                <td>${fmt(m.bias)}</td>
                <td>${fmt(m.interval_samples,0)}</td>

                <td>${
                    m.interval_coverage_pct==null
                    ?"—"
                    :fmt(m.interval_coverage_pct,1)+"%"
                }</td>

                <td>
                    ${esc(m.status.replaceAll("_"," "))}
                </td>

            </tr>`;
        }).join("")}

        </tbody>
        </table>
        </div>`;

    const daily=selected.daily_d_plus_1;

    el("afvDaily").innerHTML=`

        <div class="ad-stats">

            <div class="ad-stat">
                <span>Verified days</span>
                <strong>${fmt(daily.samples,0)}</strong>
            </div>

            <div class="ad-stat">
                <span>Daily MAE (minutes)</span>
                <strong>${fmt(daily.mae)}</strong>
            </div>

            <div class="ad-stat">
                <span>Daily RMSE (minutes)</span>
                <strong>${fmt(daily.rmse)}</strong>
            </div>

            <div class="ad-stat">
                <span>Daily bias (minutes)</span>
                <strong>${fmt(daily.bias)}</strong>
            </div>

        </div>

        <p class="ad-note">
            ${esc(daily.status.replaceAll("_"," "))}
        </p>

        ${selected.daily_records.length?`

            <div class="ad-scroll">

            <table class="ad-table">

            <thead><tr>
                <th>Date</th>
                <th>Observed modeled minutes</th>
                <th>Predicted minutes</th>
                <th>Error</th>
                <th>Matched hours</th>
            </tr></thead>

            <tbody>

            ${selected.daily_records.slice(-30)
                .reverse().map(r=>`

                    <tr>
                        <td>${esc(r.date)}</td>
                        <td>${fmt(r.actual)}</td>
                        <td>${fmt(r.predicted)}</td>
                        <td>${fmt(r.predicted-r.actual)}</td>
                        <td>${fmt(r.matched_hours,0)}</td>
                    </tr>

                `).join("")}

            </tbody>
            </table>
            </div>

        `:""}

    `;
}

async function load(){

    const response=await fetch(
        "aviation_forecast_versions.json?t="+Date.now(),
        {cache:"no-store"}
    );

    if(!response.ok){

        throw new Error(
            "HTTP "+response.status
        );
    }

    data=await response.json();

    render();
}

if(document.readyState==="loading"){

    document.addEventListener(
        "DOMContentLoaded",initialize
    );

}else{

    initialize();
}

setInterval(()=>{

    if(el("afVersionPanel")){

        load().catch(showError);
    }

},600000);

})();

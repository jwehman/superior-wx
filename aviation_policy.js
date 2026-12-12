"use strict";

(() => {

const root=document.getElementById("adDashboard");
const KEY="superior-aviation-policy-v1";

let data;

let state={
    event:"kapa_training_restriction",
    days:"14",
    sections:{}
};

try{
    Object.assign(
        state,
        JSON.parse(localStorage.getItem(KEY)||"{}")
    );
}catch(_){}

const labels={
    events:"Aircraft events",
    departures:"Departures",
    landings:"Landings",
    touch_and_goes:"Touch-and-goes",
    audible_minutes:"Audible minutes",
    aircraft_minutes:"Aircraft-minutes",
    above_10_minutes:"≥10 dBA above ambient",
    above_20_minutes:"≥20 dBA above ambient",
    kbjc_training:"KBJC training events",
    kapa_training:"KAPA training events",
    combined_training:"Combined training events",
    kbjc_training_share_pct:"KBJC mean hourly training share (%)"
};

function el(id){return document.getElementById(id);}

function finite(v){
    return typeof v==="number"&&Number.isFinite(v);
}

function fmt(v,d=2){
    return finite(v)
        ?v.toLocaleString(
            "en-US",{maximumFractionDigits:d}
        )
        :"—";
}

function esc(v){
    return String(v??"").replace(/[&<>"']/g,c=>({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    }[c]));
}

function save(){
    try{
        localStorage.setItem(KEY,JSON.stringify(state));
    }catch(_){}
}

function change(v){

    if(!finite(v))return "—";

    const cls=v>0
        ?"ap-positive"
        :v<0?"ap-negative":"ap-neutral";

    return `<span class="${cls}">
        ${v>0?"+":""}${fmt(v,1)}%
    </span>`;
}

function event(){
    return data.events.find(
        e=>e.id===state.event
    )||data.events[0];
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

        <h2>Historical Airport Intervention Analysis</h2>

        <p id="apFreshness" class="ad-note"></p>

        <div class="aw-controls">

            <label>Historical event
                <select id="apEvent">
                    ${data.events.map(e=>`
                        <option value="${e.id}">
                            ${e.date} · ${esc(e.label)}
                        </option>
                    `).join("")}
                </select>
            </label>

            <label>Days before and after
                <select id="apDays">
                    ${data.windows.map(n=>`
                        <option value="${n}">
                            ${n} days
                        </option>
                    `).join("")}
                </select>
            </label>

        </div>

        <div id="apEventNote"></div>
        <div id="apSummary"></div>

        </div>

        ${section("apAirport",
            "Weather-Matched Airport Activity",true)}

        ${section("apNoise",
            "Modeled Residential Exposure",true)}

        ${section("apRegional",
            "KBJC / KAPA Training Redistribution",true)}

        ${section("apWindows",
            "Comparison Window Sensitivity")}

        ${section("apBalance",
            "Meteorological Matching Quality")}

        ${section("apMethod",
            "Methodology, Confounders and Limitations")}

    `;

    el("apEvent").value=state.event;
    el("apDays").value=state.days;

    el("apEvent").onchange=e=>{
        state.event=e.target.value;
        save();
        render();
    };

    el("apDays").onchange=e=>{
        state.days=e.target.value;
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

function chosen(rows){

    return rows.filter(r=>
        r.event_id===state.event&&
        r.window_days===Number(state.days)
    );
}

function metricTable(rows){

    if(!rows.length){

        return '<p class="ad-note">No available comparison.</p>';
    }

    return `
        <div class="ad-scroll">

        <table class="ad-table">

        <thead><tr>
            <th>Airport / dataset</th>
            <th>Metric</th>
            <th>Matched pairs</th>
            <th>Before mean</th>
            <th>After mean</th>
            <th>Matched change</th>
            <th>Raw change</th>
            <th>Absolute change interval*</th>
        </tr></thead>

        <tbody>

        ${rows.flatMap(r=>r.metrics.map(m=>{

            const a=m.matched;
            const interval=a.exploratory_interval;

            return `<tr class="${
                m.status==="limited_sample"?"ap-limited":""
            }">
                <td>${esc(r.airport)}</td>
                <td>${esc(labels[m.metric]||m.metric)}</td>
                <td>${fmt(a.pairs,0)}</td>
                <td>${fmt(a.before_mean)}</td>
                <td>${fmt(a.after_mean)}</td>
                <td>${change(a.change_pct)}</td>
                <td>${change(m.raw.change_pct)}</td>
                <td>${interval
                    ?fmt(interval.lower)+" to "+fmt(interval.upper)
                    :"—"}</td>
            </tr>`;

        })).join("")}

        </tbody>
        </table>

        </div>

        <p class="ad-note">
            Shaded rows have limited samples.
            Means are per sampled daytime hour.
            *Exploratory post-date block-bootstrap interval
            for the absolute before/after difference;
            not a causal confidence interval.
        </p>`;
}

function barComparison(metric){

    if(!metric)return "";

    const a=metric.matched;

    if(!finite(a.before_mean)||
       !finite(a.after_mean))return "";

    const max=Math.max(
        a.before_mean,
        a.after_mean,
        1
    );

    return `

        <h3>${esc(labels[metric.metric]||metric.metric)}</h3>

        <div class="ap-pairs">
            <span>Before</span>
            <div class="ap-track">
                <span style="width:${100*a.before_mean/max}%;
                    background:#2563eb"></span>
            </div>

            <span>After</span>
            <div class="ap-track">
                <span style="width:${100*a.after_mean/max}%;
                    background:#ea580c"></span>
            </div>
        </div>

        <p class="ad-note">
            Before: ${fmt(a.before_mean)}
            · After: ${fmt(a.after_mean)}
            · Change: ${change(a.change_pct)}
            · Matched pairs: ${fmt(a.pairs,0)}
        </p>`;
}

function renderWindows(){

    const rows=data.comparisons.filter(
        r=>r.event_id===state.event
    );

    const keys=[...new Set(rows.map(
        r=>r.airport
    ))];

    el("apWindowsBody").innerHTML=`

        <p class="ad-note">
            Weather-matched percentage changes across
            different symmetric comparison windows.
            Airport rows show touch-and-go activity;
            residential rows show modeled audible minutes.
        </p>

        <div class="ad-scroll">
        <table class="ad-table ap-windows">

        <thead><tr>
            <th>Dataset</th>

            ${data.windows.map(n=>
                `<th>${n} days</th>`
            ).join("")}

        </tr></thead>

        <tbody>

        ${keys.map(key=>`

            <tr>
                <td>${esc(key)}</td>

                ${data.windows.map(days=>{

                    const r=rows.find(r=>
                        r.airport===key&&
                        r.window_days===days
                    );

                    const m=r?.metrics.find(m=>
                        m.metric===(key==="KBJC_reference"
                            ?"audible_minutes"
                            :"touch_and_goes")
                    );

                    if(!m)return "<td>—</td>";

                    return `<td class="${
                        m.status==="limited_sample"
                        ?"ap-limited":""
                    }">
                        ${change(m.matched.change_pct)}
                        <br>
                        <small>n=${m.matched.pairs}</small>
                    </td>`;

                }).join("")}

            </tr>

        `).join("")}

        </tbody>
        </table>
        </div>`;
}

function renderBalance(rows){

    el("apBalanceBody").innerHTML=rows.map(r=>`

        <h3>${esc(r.airport)}</h3>

        <p class="ad-note">
            Available before: ${r.before_available_hours} hours
            · Available after: ${r.after_available_hours} hours
            · Matched: ${r.matched_hours} hours
            · Before retention: ${fmt(r.before_match_pct)}%
            · After retention: ${fmt(r.after_match_pct)}%
        </p>

        <table class="ad-table">

        <thead><tr>
            <th>Weather variable</th>
            <th>Before</th>
            <th>After</th>
            <th>Mean absolute difference</th>
            <th>Pairs</th>
        </tr></thead>

        <tbody>

        ${Object.entries(r.meteorological_balance).map(
            ([key,v])=>`

                <tr>
                    <td>${esc(key.replaceAll("_"," "))}</td>
                    <td>${fmt(v.before_mean)}</td>
                    <td>${fmt(v.after_mean)}</td>
                    <td>${fmt(v.mean_absolute_difference)}</td>
                    <td>${fmt(v.samples,0)}</td>
                </tr>
            `
        ).join("")}

        </tbody>
        </table>

    `).join("");
}

function render(){

    const e=event();

    const all=chosen(data.comparisons);

    const regional=chosen(
        data.regional_comparisons
    );

    const activity=all.filter(
        r=>r.dataset==="aviation"
    );

    const noise=all.filter(
        r=>r.dataset==="noise"
    );

    const overlaps=all[0]?.overlapping_event_markers||[];

    el("apFreshness").textContent=
        "Generated: "+
        new Date(data.generated_at).toLocaleString(
            "en-US",{timeZone:"America/Denver"}
        )+" MT";

    el("apEventNote").innerHTML=`

        <div class="ap-event">

            <strong>${esc(e.date)} · ${esc(e.label)}</strong>

            <br>${esc(e.description)}
            <br>${esc(e.verification)}

            ${overlaps.length?`
                <br><strong>Overlapping historical markers:</strong>
                ${overlaps.map(o=>
                    esc(o.date+" "+o.label)
                ).join("; ")}
            `:""}

        </div>`;

    el("apSummary").innerHTML=`

        <div class="ad-stats">

            <div class="ad-stat">
                <span>Comparison window</span>
                <strong>${state.days} days</strong>
            </div>

            <div class="ad-stat">
                <span>Airport comparisons</span>
                <strong>${activity.length}</strong>
            </div>

            <div class="ad-stat">
                <span>Residential matched hours</span>
                <strong>${noise[0]?.matched_hours??0}</strong>
            </div>

            <div class="ad-stat">
                <span>Regional matched hours</span>
                <strong>${regional[0]?.matched_hours??0}</strong>
            </div>

        </div>`;

    el("apAirportBody").innerHTML=
        metricTable(activity);

    el("apNoiseBody").innerHTML=

        (noise[0]
            ?barComparison(
                noise[0].metrics.find(
                    m=>m.metric==="audible_minutes"
                )
            )
            :"")+

        metricTable(noise);

    el("apRegionalBody").innerHTML=`

        <div class="an-distinction">
            Regional comparisons use common KBJC/KAPA
            observation hours. A change in activity share
            does not demonstrate that individual aircraft
            or flight schools relocated.
        </div>

        ${regional[0]?.metrics.map(
            barComparison
        ).join("")||""}

        ${metricTable(regional)}

    `;

    renderWindows();
    renderBalance([...all,...regional]);

    el("apMethodBody").innerHTML=`

        <div class="aw-methodology">

        ${Object.entries(data.methodology)
            .filter(([k])=>k!=="limitations")
            .map(([k,v])=>`
                <p>
                    <strong>${esc(k.replaceAll("_"," "))}:</strong>
                    ${esc(v)}
                </p>
            `).join("")}

        <h3>Limitations</h3>

        <ul>
            ${data.methodology.limitations.map(v=>
                `<li>${esc(v)}</li>`
            ).join("")}
        </ul>

        </div>`;
}

async function load(){

    const response=await fetch(
        "aviation_policy_analysis.json?t="+Date.now(),
        {cache:"no-store"}
    );

    if(!response.ok)
        throw new Error("HTTP "+response.status);

    data=await response.json();

    if(!el("apEvent"))
        shell();

    render();
}

load().catch(e=>{
    root.textContent=
        "Airport Policy Intelligence unavailable: "+e.message;
});

setInterval(()=>{
    load().catch(e=>{
        if(el("apFreshness"))
            el("apFreshness").textContent=
                "Refresh failed: "+e.message;
    });
},600000);

})();

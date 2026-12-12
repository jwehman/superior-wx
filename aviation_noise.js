"use strict";

(() => {

const root=document.getElementById("adDashboard");
const TZ="America/Denver";
const KEY="superior-noise-dashboard-v1";

let data,measured;

let state={
    days:"30",
    metric:"audible_minutes",
    period:"all",
    eligible:true,
    sections:{}
};

try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"{}");
    Object.assign(state,saved);
}catch(_){}

const COLORS={
    audible_minutes:"#2563eb",
    above_5_minutes:"#d97706",
    above_10_minutes:"#ea580c",
    above_20_minutes:"#b91c1c",
    longest_audible_minutes:"#9333ea",
    longest_quiet_minutes:"#059669"
};

const LABELS={
    audible_minutes:"Audible minutes",
    aircraft_minutes:"Aircraft-minutes",
    above_5_minutes:"≥5 dBA above ambient",
    above_10_minutes:"≥10 dBA above ambient",
    above_20_minutes:"≥20 dBA above ambient",
    peak_estimated_dba:"Peak estimated dBA",
    modeled_energy_level_dba:"Modeled energy level",
    longest_audible_minutes:"Longest continuous exposure",
    longest_quiet_minutes:"Longest aircraft-quiet interval",
    pattern_2_minutes:"2+ aircraft in pattern",
    pattern_3_minutes:"3+ aircraft in pattern",
    pattern_5_minutes:"5+ aircraft in pattern"
};

function el(id){return document.getElementById(id);}

function save(){
    try{
        localStorage.setItem(KEY,JSON.stringify(state));
    }catch(_){}
}

function esc(v){
    return String(v??"").replace(/[&<>"']/g,c=>({
        "&":"&amp;","<":"&lt;",">":"&gt;",
        '"':"&quot;","'":"&#39;"
    }[c]));
}

function fmt(v,d=1){
    return v==null||!Number.isFinite(Number(v))
        ?"—"
        :Number(v).toLocaleString(
            "en-US",{maximumFractionDigits:d}
        );
}

function duration(v){
    if(v==null)return "—";
    const n=Math.round(v);
    return n>=60
        ?Math.floor(n/60)+"h "+n%60+"m"
        :n+"m";
}

function today(){

    const parts=new Intl.DateTimeFormat("en-US",{
        timeZone:TZ,
        year:"numeric",
        month:"2-digit",
        day:"2-digit"
    }).formatToParts(new Date());

    const p=Object.fromEntries(
        parts.map(x=>[x.type,x.value])
    );

    return `${p.year}-${p.month}-${p.day}`;
}

function cutoff(){

    if(state.days==="all")
        return data.first_date;

    const d=new Date(today()+"T12:00:00Z");

    d.setUTCDate(
        d.getUTCDate()-Number(state.days)
    );

    return d.toISOString().slice(0,10);
}

function rows(){

    return data.daily.filter(r=>
        r.date>=cutoff() &&
        r.date<today() &&
        (!state.eligible||r.eligible)
    );
}

function selected(r){

    if(state.period==="all")return r;

    return r.periods?.[state.period]||{};
}

function mean(values){

    const v=values.filter(x=>
        typeof x==="number"&&Number.isFinite(x)
    );

    return v.length
        ?v.reduce((a,b)=>a+b,0)/v.length
        :null;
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

function section(id,title,open=false){

    return `<details class="ad-details"
                     id="${id}"
                     ${(state.sections[id]??open)?"open":""}>
        <summary>${esc(title)}</summary>
        <div id="${id}Body" class="ad-body"></div>
    </details>`;
}

function shell(){

    root.innerHTML=`
    <div class="ad-panel">

        <h2>Residential Aircraft Exposure</h2>

        <p id="anFreshness" class="ad-note"></p>

        <div class="an-distinction">
            Sound levels on this dashboard are modeled
            estimates unless explicitly identified as town
            acoustic-monitor measurements. Aircraft-quiet
            intervals do not necessarily represent acoustic silence.
        </div>

        <div class="ad-controls an-controls"
             style="margin-top:15px">

            <label>History
                <select id="anDays">
                    <option value="7">7 days</option>
                    <option value="30">30 days</option>
                    <option value="90">90 days</option>
                    <option value="all">All history</option>
                </select>
            </label>

            <label>Exposure metric
                <select id="anMetric">
                    ${Object.entries(LABELS)
                        .filter(([k])=>!k.startsWith("longest"))
                        .map(([k,v])=>`
                            <option value="${k}">
                                ${esc(v)}
                            </option>
                        `).join("")}
                </select>
            </label>

            <label>Time period
                <select id="anPeriod">
                    <option value="all">Entire day</option>
                    <option value="morning">5:30–8 AM</option>
                    <option value="daytime">8 AM–5 PM</option>
                    <option value="evening">5–9:30 PM</option>
                    <option value="nighttime">9:30 PM–5:30 AM</option>
                </select>
            </label>

            <label>
                <input type="checkbox" id="anEligible">
                Qualified days only
            </label>

        </div>

        <h3>Today's preliminary exposure</h3>
        <div id="anToday"></div>

        <h3>Selected historical period — daily averages</h3>
        <div id="anSummary"></div>

    </div>

    ${section("anHistory","Historical Aircraft Exposure",true)}
    ${section("anSeverity","Estimated Noise Severity",true)}
    ${section("anHeatmap","Hourly Noise Exposure Heatmap",true)}
    ${section("anContinuous","Continuous Exposure and Quiet Intervals")}
    ${section("anEvening","Morning and Evening Exposure")}
    ${section("anPattern","Traffic Pattern Congestion")}
    ${section("anClass","Aircraft Classification")}
    ${section("anMeasured","Measured Town Acoustic Data")}
    ${section("anCoverage","Collection Coverage and Model Limitations")}
    ${section("anDaily","Daily Aircraft Exposure Records")}

    `;

    el("anDays").value=state.days;
    el("anMetric").value=state.metric;
    el("anPeriod").value=state.period;
    el("anEligible").checked=state.eligible;

    [
        ["anDays","days"],
        ["anMetric","metric"],
        ["anPeriod","period"]
    ].forEach(([id,key])=>{

        el(id).onchange=e=>{
            state[key]=e.target.value;
            save();
            render();
        };
    });

    el("anEligible").onchange=e=>{
        state.eligible=e.target.checked;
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

let chartId=0;

function chart(id,series,unit="minutes"){

    const container=el(id);

    const dates=[...new Set(
        series.flatMap(s=>s.points.map(p=>p.date))
    )].sort();

    const values=series.flatMap(
        s=>s.points.map(p=>p.value)
    ).filter(Number.isFinite);

    if(!dates.length||!values.length){

        container.innerHTML=
            '<p class="ad-note">No qualifying data.</p>';

        return;
    }

    const W=1000,H=300,L=65,R=25,T=25,B=45;

    const start=Date.parse(dates[0]);

    const range=Math.max(
        86400000,
        Date.parse(dates.at(-1))-start
    );

    const x=d=>L+(Date.parse(d)-start)/range*(W-L-R);

    const maximum=Math.max(
        1,...values
    );

    const ymax=Math.max(
        5,Math.ceil(maximum/5)*5
    );

    const y=v=>H-B-v/ymax*(H-T-B);

    let svg="";

    for(let i=0;i<=5;i++){

        const v=ymax*i/5;

        svg+=`<line x1="${L}" x2="${W-R}"
                    y1="${y(v)}" y2="${y(v)}"
                    stroke="#e2e8f0"/>
              <text x="${L-9}" y="${y(v)+4}"
                    text-anchor="end"
                    font-size="12"
                    fill="#64748b">${fmt(v,0)}</text>`;
    }

    const stride=Math.max(
        1,Math.ceil(dates.length/10)
    );

    dates.forEach((d,i)=>{
        if(i%stride&&i!==dates.length-1)return;

        svg+=`<text x="${x(d)}" y="${H-12}"
                    text-anchor="middle"
                    font-size="11"
                    fill="#64748b">${d.slice(5)}</text>`;
    });

    for(const s of series){

        let path="",previous=null;

        for(const p of s.points){

            if(!Number.isFinite(p.value)){
                previous=null;
                continue;
            }

            const contiguous=previous&&
                Date.parse(p.date)-Date.parse(previous.date)
                <=86400000;

            path+=(contiguous?" L":" M")+
                x(p.date)+" "+y(p.value);

            previous=p;

            svg+=`<circle cx="${x(p.date)}"
                          cy="${y(p.value)}"
                          r="2.5" fill="${s.color}"/>`;
        }

        svg+=`<path d="${path}"
                    fill="none"
                    stroke="${s.color}"
                    stroke-width="2"/>`;
    }

    const key="noiseChart"+(++chartId);

    container.innerHTML=`
        <div class="ad-legend">
            ${series.map(s=>`
                <span style="color:${s.color}">
                    ● ${esc(s.name)}
                </span>
            `).join("")}
        </div>

        <div class="ad-scroll">
            <svg class="ad-svg" id="${key}"
                 viewBox="0 0 ${W} ${H}">
                ${svg}
                <g class="inspection"></g>
            </svg>
        </div>

        <div class="ad-readout" id="${key}Readout">
            Hover or click to inspect daily values.
        </div>
    `;

    const node=el(key);
    const readout=el(key+"Readout");
    const layer=node.querySelector(".inspection");

    let locked=false,dragging=false;

    function inspect(e){

        const matrix=node.getScreenCTM();

        if(!matrix)return;

        const p=node.createSVGPoint();

        p.x=e.clientX;
        p.y=e.clientY;

        const pt=p.matrixTransform(matrix.inverse());

        let date=dates[0];

        for(const d of dates){

            if(Math.abs(x(d)-pt.x)<
               Math.abs(x(date)-pt.x))date=d;
        }

        let graphic=`<line
            x1="${x(date)}" x2="${x(date)}"
            y1="${T}" y2="${H-B}"
            stroke="#64748b"
            stroke-dasharray="4 4"/>`;

        const readings=[];

        for(const s of series){

            const p=s.points.find(p=>p.date===date);

            if(!p||!Number.isFinite(p.value))continue;

            graphic+=`<circle cx="${x(date)}"
                cy="${y(p.value)}" r="5"
                fill="${s.color}" stroke="white"
                stroke-width="2"/>`;

            readings.push(
                `<span style="color:${s.color}">
                    ${esc(s.name)}:
                    <b>${fmt(p.value)}</b> ${esc(unit)}
                </span>`
            );
        }

        layer.innerHTML=graphic;

        readout.innerHTML=
            `<strong>${date}</strong> · `+
            readings.join(" · ");
    }

    node.onpointermove=e=>{
        if(!locked||dragging)inspect(e);
    };

    node.onpointerdown=e=>{

        if(locked){
            locked=false;
            layer.innerHTML="";
            return;
        }

        locked=true;
        dragging=true;

        node.setPointerCapture(e.pointerId);

        inspect(e);
    };

    node.onpointerup=e=>{
        dragging=false;
        if(node.hasPointerCapture(e.pointerId))
            node.releasePointerCapture(e.pointerId);
    };

    node.onpointercancel=()=>{
        locked=false;
        dragging=false;
    };

    node.onpointerleave=()=>{
        if(!locked)layer.innerHTML="";
    };
}

function series(key,source=rows(),period=true){

    return {
        name:LABELS[key]||key,
        color:COLORS[key]||"#2563eb",
        points:source.map(r=>({
            date:r.date,
            value:(period?selected(r):r)[key]??null
        }))
    };
}

function renderSummary(){

    const current=data.daily.find(r=>r.date===today());

    const t=current?selected(current):{};

    el("anToday").innerHTML=stats([
        ["Audible exposure",duration(t.audible_minutes)],
        ["≥10 dBA above ambient",duration(t.above_10_minutes)],
        ["≥20 dBA above ambient",duration(t.above_20_minutes)],
        ["Peak estimated level",
            t.peak_estimated_dba==null
            ?"—":fmt(t.peak_estimated_dba)+" dBA"]
    ]);

    const rr=rows();

    const avg=key=>mean(
        rr.map(r=>selected(r)[key])
    );

    el("anSummary").innerHTML=stats([
        ["Average audible exposure",duration(avg("audible_minutes"))],
        ["Average ≥10 dBA",duration(avg("above_10_minutes"))],
        ["Average ≥20 dBA",duration(avg("above_20_minutes"))],
        ["Included dates",fmt(rr.length,0)],
        ["Average aircraft-minutes",duration(avg("aircraft_minutes"))]
    ]);

    el("anFreshness").textContent=
        "Generated: "+
        new Date(data.generated_at).toLocaleString(
            "en-US",{timeZone:TZ}
        )+" MT · Configured ambient: "+
        data.ambient_dba+" dBA · Modeled audible radius: "+
        data.audible_radius_miles+" miles";
}

function renderHeatmap(){

    const dates=rows().map(r=>r.date).slice(-30);
    const valid=new Set(dates);
    const bins=new Map();

    // Repeated DST hours are combined for duration metrics.
    const metrics=[
        "audible_minutes",
        "above_5_minutes",
        "above_10_minutes",
        "above_20_minutes",
        "aircraft_minutes",
        "pattern_2_minutes",
        "pattern_3_minutes",
        "pattern_5_minutes"
    ];

    if(!metrics.includes(state.metric)){

        el("anHeatmapBody").innerHTML=
            '<p class="ad-note">Select a duration or aircraft-minute metric to display the heatmap.</p>';

        return;
    }

    function inPeriod(h){

        if(state.period==="all")return true;

        // Boundary hours are intentionally omitted
        // when they cross a half-hour period boundary.

        if(state.period==="morning")return h>=6&&h<8;
        if(state.period==="daytime")return h>=8&&h<17;
        if(state.period==="evening")return h>=17&&h<21;
        return h>=22||h<5;
    }

    for(const r of data.hourly){

        if(!valid.has(r.date))continue;

        const h=Number(r.hour.slice(11,13));

        if(!inPeriod(h))continue;

        const key=r.date+"|"+h;

        const previous=bins.get(key)||{
            monitored:0,value:0
        };

        previous.monitored+=r.monitored_minutes;
        previous.value+=r[state.metric]||0;

        bins.set(key,previous);
    }

    const max=Math.max(
        1,...[...bins.values()].map(r=>r.value)
    );

    el("anHeatmapBody").innerHTML=`
        <p class="ad-note">
            ${esc(LABELS[state.metric])} by local hour.
            Blank cells indicate unavailable or excluded hours.
            Half-hour boundary hours are omitted when a
            restricted time period is selected.
        </p>

        <div class="an-scale">
            <span>0</span>
            <div class="an-gradient"></div>
            <span>${fmt(max,0)}</span>
            <span>Minutes / aircraft-minutes</span>
        </div>

        <div class="ad-scroll">
        <table class="ad-heatmap an-heatmap">

        <thead><tr><th>Date</th>
            ${Array.from({length:24},(_,h)=>
                `<th>${String(h).padStart(2,"0")}</th>`
            ).join("")}
        </tr></thead>

        <tbody>

        ${dates.map(date=>{

            const weekday=new Date(
                date+"T12:00:00Z"
            ).toLocaleDateString(
                "en-US",{weekday:"short",timeZone:TZ}
            );

            return `<tr>
                <th>${date.slice(5)} ${weekday}</th>

                ${Array.from({length:24},(_,h)=>{

                    const r=bins.get(date+"|"+h);

                    if(!r)
                        return '<td style="background:#f1f5f9">·</td>';

                    const fraction=r.value/max;

                    const color=r.value===0
                        ?"#f8fafc"
                        :`rgba(194,65,12,${.12+.88*fraction})`;

                    return `<td
                        title="${date} ${h}:00 · ${r.value} · monitored ${r.monitored} minutes"
                        style="background:${color};
                        color:${fraction>.6?"white":"#172b44"}">
                        ${r.value}
                    </td>`;
                }).join("")}
            </tr>`;

        }).join("")}

        <tr>
            <th>Mean</th>

            ${Array.from({length:24},(_,h)=>{

                const v=dates.map(date=>
                    bins.get(date+"|"+h)
                ).filter(r=>r&&r.monitored>=57);

                return `<th>${fmt(mean(
                    v.map(r=>r.value)
                ),1)}</th>`;

            }).join("")}
        </tr>

        </tbody>
        </table>
        </div>`;
}

function renderMeasured(){

    const records=measured.observations||[];

    if(!records.length){

        el("anMeasuredBody").innerHTML=
            '<p>No measured observations available.</p>';

        return;
    }

    const byDay=new Map();

    for(const r of records){

        const date=r.local_time.slice(0,10);

        if(!byDay.has(date))byDay.set(date,[]);

        byDay.get(date).push(r);
    }

    const days=[...byDay.keys()].sort();

    const points=days.map(date=>{

        const values=byDay.get(date)
            .map(r=>r.laeq)
            .filter(Number.isFinite)
            .sort((a,b)=>a-b);

        const n=values.length;

        const median=n
            ?(values[Math.floor((n-1)/2)]+
              values[Math.floor(n/2)])/2
            :null;

        return {date,value:median};
    });

    chart("anMeasuredBody",[{
        name:"Median recorded LAeq values",
        color:"#059669",
        points
    }],"dBA");

    el("anMeasuredBody").insertAdjacentHTML(
        "afterbegin",
        `<div class="an-distinction">
            ${fmt(records.length,0)} measured acoustic records
            from ${esc(records[0].site)}.
            Coverage: ${days[0]} through ${days.at(-1)}.
            These measurements include sound from sources
            other than aircraft. Daily medians are descriptive
            statistics, not calculated daily LAeq.
        </div>`
    );

    el("anMeasuredBody").insertAdjacentHTML(
        "beforeend",
        `<p class="ad-note">
            The measured acoustic dataset predates the available
            aircraft exposure archive. It cannot currently
            validate individual modeled noise events.
        </p>`
    );
}

function renderClasses(){

    const totals={};

    // Aircraft class totals are exported for full days only.
    for(const r of rows()){

        for(const [key,v] of Object.entries(
            r.aircraft_class_minutes||{}
        )){
            totals[key]=(totals[key]||0)+v;
        }
    }

    const total=Object.values(totals)
        .reduce((a,b)=>a+b,0);

    el("anClassBody").innerHTML=`
        <p class="ad-note">
            Full-day aircraft-minute totals; independent
            of the selected time-period filter.
        </p>

        <table class="ad-table">
        <thead><tr>
            <th>Aircraft class</th>
            <th>Aircraft-minutes</th>
            <th>Share</th>
        </tr></thead>

        <tbody>
        ${Object.entries(totals)
            .sort((a,b)=>b[1]-a[1])
            .map(([k,v])=>`
                <tr>
                    <td>${esc(k)}</td>
                    <td>${fmt(v,0)}</td>
                    <td>${total?fmt(v/total*100):"—"}%</td>
                </tr>
            `).join("")}
        </tbody>
        </table>`;
}

function renderDaily(){

    const rr=rows().slice().reverse();

    el("anDailyBody").innerHTML=`
        <div class="ad-scroll">
        <table class="ad-table">
        <thead><tr>
            <th>Date</th>
            <th>Coverage</th>
            <th>Audible</th>
            <th>≥10 dBA</th>
            <th>≥20 dBA</th>
            <th>Continuous*</th>
            <th>Peak dBA</th>
        </tr></thead>

        <tbody>
        ${rr.map(r=>{

            const v=selected(r);

            return `<tr>
                <td>${r.date}</td>
                <td>${fmt(r.coverage_pct)}%</td>
                <td>${duration(v.audible_minutes)}</td>
                <td>${duration(v.above_10_minutes)}</td>
                <td>${duration(v.above_20_minutes)}</td>
                <td>${duration(r.longest_audible_minutes)}</td>
                <td>${fmt(v.peak_estimated_dba)}</td>
            </tr>`;

        }).join("")}
        </tbody>
        </table>
        </div>

        <p class="ad-note">
            *Longest continuous exposure is a full-day metric.
        </p>`;
}

function render(){

    renderSummary();

    const metricUnit=state.metric.endsWith("dba")
        ?"dBA":"minutes";

    chart("anHistoryBody",[
        series(state.metric)
    ],metricUnit);

    chart("anSeverityBody",[
        series("above_5_minutes"),
        series("above_10_minutes"),
        series("above_20_minutes")
    ]);

    renderHeatmap();

    chart("anContinuousBody",[
        series("longest_audible_minutes",rows(),false),
        series("longest_quiet_minutes",rows(),false)
    ]);

    chart("anEveningBody",[
        {
            name:"Morning audible exposure",
            color:"#d97706",
            points:rows().map(r=>({
                date:r.date,
                value:r.periods?.morning?.audible_minutes??null
            }))
        },
        {
            name:"Evening audible exposure",
            color:"#9333ea",
            points:rows().map(r=>({
                date:r.date,
                value:r.periods?.evening?.audible_minutes??null
            }))
        }
    ]);

    chart("anPatternBody",[
        {...series("pattern_2_minutes"),color:"#2563eb"},
        {...series("pattern_3_minutes"),color:"#ea580c"},
        {...series("pattern_5_minutes"),color:"#b91c1c"}
    ]);

    renderClasses();
    renderMeasured();
    renderDaily();

    chart("anCoverageBody",[{
        name:"Heartbeat coverage",
        color:"#059669",
        points:data.daily.filter(r=>
            r.date>=cutoff()&&r.date<today()
        ).map(r=>({
            date:r.date,value:r.coverage_pct
        }))
    }],"%");

    el("anCoverageBody").insertAdjacentHTML(
        "beforeend",
        `<div class="ad-warning">
            Heartbeat coverage is not a guarantee of
            complete ADS-B reception. Historical noise
            model versions may differ. Per-aircraft minute
            maxima may not have occurred simultaneously.
            Estimated sound levels use a fixed ambient
            assumption of ${data.ambient_dba} dBA.
        </div>`
    );
}

async function load(){

    const stamp=Date.now();

    const [d,m]=await Promise.all([
        "aviation_noise.json",
        "aviation_noise_measured.json"
    ].map(async name=>{

        const r=await fetch(name+"?t="+stamp,{
            cache:"no-store"
        });

        if(!r.ok)
            throw new Error(name+": HTTP "+r.status);

        return r.json();
    }));

    if(d.generated_at!==m.generated_at)
        throw new Error("Inconsistent export timestamps");

    data=d;
    measured=m;

    if(!el("anDays"))shell();

    render();
}

load().catch(e=>{
    root.textContent=
        "Aircraft Noise Intelligence unavailable: "+e.message;
});

setInterval(()=>{
    load().catch(e=>{

        if(el("anFreshness"))
            el("anFreshness").textContent=
                "Refresh failed: "+e.message;

    });
},600000);

})();

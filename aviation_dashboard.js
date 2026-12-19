"use strict";

(() => {

const root=document.getElementById("adDashboard");

if(!root)return;

const KEY="superior-aviation-dashboard-v1";

const COLORS={
    KBJC:"#2563eb",
    KAPA:"#dc2626",
    KBDU:"#059669",
    KEIK:"#9333ea",
    KLMO:"#d97706",
    ALL:"#334155"
};

const TZ="America/Denver";

let data,coverage,weather;

let state={
    airport:"KBJC",
    days:"30",
    metric:"events",
    eligible:true,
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

function esc(v){
    return String(v??"").replace(/[&<>"']/g,c=>({
        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"
    }[c]));
}

function fmt(v,d=0){
    return v===null||v===undefined
        ?"—"
        :Number(v).toLocaleString("en-US",{
            maximumFractionDigits:d
        });
}

function el(id){
    return document.getElementById(id);
}

function sum(rows,key){
    return rows.reduce(
        (n,r)=>n+(Number(r[key])||0),0
    );
}

function today(){
    return new Intl.DateTimeFormat("en-CA",{
        timeZone:TZ,
        year:"numeric",
        month:"2-digit",
        day:"2-digit"
    }).format(new Date());
}

function cutoff(){
    if(state.days==="all")return data.first_date;

    const d=new Date(today()+"T12:00:00Z");
    d.setUTCDate(
        d.getUTCDate()-Number(state.days)
    );

    return d.toISOString().slice(0,10);
}

function windowRows(){
    return data.daily.filter(
        r=>r.date>=cutoff()
        &&r.date<today()
    );
}

function selectedRows(){

    return windowRows().filter(r=>
        (state.airport==="ALL"||
         r.airport===state.airport)
        &&
        (!state.eligible||r.eligible)
    );
}

function section(id,title,open=false){

    const initial=state.sections[id]??open;

    return `<details class="ad-details"
                    id="${id}"
                    ${initial?"open":""}>
        <summary>${esc(title)}</summary>
        <div class="ad-body" id="${id}Body"></div>
    </details>`;
}

function shell(){

    root.innerHTML=`
        <div class="ad-panel">
            <h2>Aviation Activity Intelligence</h2>

            <div id="adFreshness"
                 class="ad-note"></div>

            <div class="ad-controls">

                <label>Airport
                    <select id="adAirport">
                        ${Object.keys(data.airports)
                            .concat("ALL")
                            .map(a=>`<option value="${a}">
                                ${a==="ALL"?"All airports":a}
                            </option>`).join("")}
                    </select>
                </label>

                <label>History
                    <select id="adDays">
                        <option value="7">7 days</option>
                        <option value="30">30 days</option>
                        <option value="90">90 days</option>
                        <option value="all">All history</option>
                    </select>
                </label>

                <label>Metric
                    <select id="adMetric">
                        <option value="events">All events</option>
                        <option value="departures">Departures</option>
                        <option value="landings">Landings</option>
                        <option value="touch_and_goes">Touch-and-goes</option>
                        <option value="stop_and_goes">Stop-and-goes</option>
                    </select>
                </label>

                <label>
                    <input type="checkbox"
                           id="adEligible">
                    Qualified days only
                </label>
            </div>

            <h3>Today's preliminary activity</h3>

            <div id="adToday"></div>

            <h3>Selected historical period</h3>

            <div id="adPeriod"></div>

            <div class="ad-note">
                Recorded movements are ADS-B-derived
                tracker classifications, not official
                FAA operations counts.
            </div>
        </div>

        ${section("adHistory","Historical Airport Activity",true)}
        ${section("adRegional","Regional Airport Comparison",true)}
        ${section("adTraining","Flight Training Activity",true)}
        ${section("adHourly","Hourly Traffic Heatmap",true)}
        ${section("adRunways","Runway Utilization")}
        ${section("adClasses","Aircraft Classification")}
        ${section("adPatterns","Traffic Pattern Direction")}
        ${section("adConfidence","Detection Confidence")}
        ${section("adWeather","Latest KBJC Airport Weather")}
        ${section("adCoverage","Collection Coverage and Quality")}
        ${section("adEvents","Historical Aviation Events")}
    `;

    el("adAirport").value=state.airport;
    el("adDays").value=state.days;
    el("adMetric").value=state.metric;
    el("adEligible").checked=state.eligible;

    [
        ["adAirport","airport"],
        ["adDays","days"],
        ["adMetric","metric"]
    ].forEach(([id,key])=>{
        el(id).onchange=e=>{
            state[key]=e.target.value;
            save();
            render();
        };
    });

    el("adEligible").onchange=e=>{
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

function stats(items){
    return `<div class="ad-stats">${
        items.map(([label,value])=>
            `<div class="ad-stat">
                <span>${esc(label)}</span>
                <strong>${esc(value)}</strong>
            </div>`
        ).join("")
    }</div>`;
}

function renderStats(){

    const rows=selectedRows();

    const current=data.daily.filter(r=>
        r.date===today()&&
        (state.airport==="ALL"||
         r.airport===state.airport)
    );

    el("adToday").innerHTML=stats([
        ["Recorded events",current.length?fmt(sum(current,"events")):"—"],
        ["Departures",current.length?fmt(sum(current,"departures")):"—"],
        ["Landings",current.length?fmt(sum(current,"landings")):"—"],
        ["Touch-and-goes",current.length?fmt(sum(current,"touch_and_goes")):"—"]
    ]);

    const days=new Set(rows.map(r=>r.date)).size;

    el("adPeriod").innerHTML=stats([
        ["Recorded events",fmt(sum(rows,"events"))],
        ["Touch-and-goes",fmt(sum(rows,"touch_and_goes"))],
        ["Included calendar days",fmt(days)],
        ["Airport-day records",fmt(rows.length)]
    ]);

    el("adFreshness").textContent=
        "Data generated: "+
        new Date(data.generated_at).toLocaleString(
            "en-US",{timeZone:TZ}
        )+" MT";
}

let sequence=0;

function chart(container,series,markers=[]){

    const dates=[...new Set(
        series.flatMap(s=>s.points.map(p=>p.date))
    )].sort();

    if(!dates.length){

        container.innerHTML=
            '<p class="ad-note">No qualifying data.</p>';

        return;
    }

    const W=1000,H=300,L=65,R=24,T=35,B=48;

    const start=Date.parse(dates[0]+"T00:00:00Z");

    const end=Date.parse(
        dates[dates.length-1]+"T00:00:00Z"
    );

    const extent=Math.max(86400000,end-start);

    const x=d=>L+(
        Date.parse(d+"T00:00:00Z")-start
    )/extent*(W-L-R);

    const maximum=Math.max(
        1,...series.flatMap(
            s=>s.points.map(p=>p.value)
        )
    );

    const ymax=Math.ceil(maximum/5)*5;

    const y=v=>H-B-v/ymax*(H-T-B);

    let svg="";

    for(let i=0;i<=5;i++){

        const val=ymax*i/5;
        const yy=y(val);

        svg+=`<line x1="${L}" x2="${W-R}"
                    y1="${yy}" y2="${yy}"
                    stroke="#e2e8f0"/>

              <text x="${L-10}" y="${yy+4}"
                    text-anchor="end"
                    font-size="12"
                    fill="#64748b">
                    ${fmt(val)}
              </text>`;
    }

    const stride=Math.max(
        1,Math.ceil(dates.length/10)
    );

    dates.forEach((d,i)=>{
        if(i%stride&&i!==dates.length-1)return;

        svg+=`<text x="${x(d)}" y="${H-16}"
                    text-anchor="middle"
                    font-size="11" fill="#64748b">
                ${d.slice(5)}
              </text>`;
    });

    markers.filter(m=>
        m.date>=dates[0]&&
        m.date<=dates[dates.length-1]
    ).forEach(m=>{

        svg+=`<line x1="${x(m.date)}"
                    x2="${x(m.date)}"
                    y1="${T}" y2="${H-B}"
                    stroke="#94a3b8"
                    stroke-dasharray="4 4">
                <title>${esc(m.label)}</title>
              </line>

              <circle cx="${x(m.date)}" cy="${T-8}"
                      r="4" fill="#64748b">
                <title>${esc(m.label)}</title>
              </circle>`;
    });

    for(const s of series){

        const points=s.points.slice().sort(
            (a,b)=>a.date.localeCompare(b.date)
        );

        let path="";
        let previous=null;

        for(const p of points){

            const gap=previous
                ?Date.parse(p.date)-Date.parse(previous.date)
                :Infinity;

            path+=(gap<=86400000?" L":" M")+
                x(p.date)+" "+y(p.value);

            previous=p;
        }

        svg+=`<path d="${path}"
                    fill="none"
                    stroke="${s.color}"
                    stroke-width="2"/>`;

        for(const p of points){

            svg+=`<circle cx="${x(p.date)}"
                          cy="${y(p.value)}"
                          r="2.4"
                          fill="${s.color}"/>`;
        }
    }

    const id="adChart"+(++sequence);

    container.innerHTML=`
        <div class="ad-legend">
            ${series.map(s=>`
                <span style="color:${s.color}">
                    ● ${esc(s.name)}
                </span>
            `).join("")}
        </div>

        <div class="ad-scroll">
            <svg id="${id}" class="ad-svg"
                 viewBox="0 0 ${W} ${H}">
                ${svg}
                <g class="ad-inspection"></g>
            </svg>
        </div>

        <div class="ad-readout" id="${id}Readout">
            Hover or click to inspect values.
        </div>
    `;

    const node=el(id);
    const layer=node.querySelector(".ad-inspection");
    const readout=el(id+"Readout");

    let locked=false,dragging=false;

    function inspect(event){

        const matrix=node.getScreenCTM();

        if(!matrix)return;

        const p=node.createSVGPoint();

        p.x=event.clientX;
        p.y=event.clientY;

        const local=p.matrixTransform(
            matrix.inverse()
        );

        let date=dates[0];

        for(const d of dates){

            if(Math.abs(x(d)-local.x)<
               Math.abs(x(date)-local.x))date=d;
        }

        let graphic=`<line
            x1="${x(date)}" x2="${x(date)}"
            y1="${T}" y2="${H-B}"
            stroke="#475569"
            stroke-dasharray="4 4"/>`;

        let values=[];

        for(const s of series){

            const p=s.points.find(p=>p.date===date);

            if(!p)continue;

            graphic+=`<circle
                cx="${x(date)}" cy="${y(p.value)}"
                r="5" fill="${s.color}"
                stroke="white" stroke-width="2"/>`;

            values.push(
                `<span style="color:${s.color}">
                    ${esc(s.name)}: <b>${fmt(p.value,2)}</b>
                </span>`
            );
        }

        const eventLabels=markers
            .filter(m=>m.date===date)
            .map(m=>esc(m.label));

        layer.innerHTML=graphic;

        readout.innerHTML=
            `<strong>${date}</strong> · `+
            values.join(" · ")+
            (eventLabels.length
                ?"<br>"+eventLabels.join("; ")
                :"");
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
        dragging=false;
        locked=false;
    };

    node.onpointerleave=()=>{
        if(!locked)layer.innerHTML="";
    };
}

function dailySeries(metric){

    const rows=selectedRows();

    const airports=state.airport==="ALL"
        ?Object.keys(data.airports)
        :[state.airport];

    return airports.map(a=>({
        name:a,
        color:COLORS[a],
        points:rows.filter(r=>r.airport===a)
            .map(r=>({
                date:r.date,
                value:r[metric]
            }))
    }));
}

function renderHistory(){

    chart(
        el("adHistoryBody"),
        dailySeries(state.metric),
        data.historical_markers||[]
    );
}

function renderTraining(){

    chart(
        el("adTrainingBody"),
        dailySeries("touch_and_goes"),
        data.historical_markers||[]
    );
}

function renderRegional(){

    const airports=Object.keys(data.airports);

    const rows=windowRows();

    const dates=[...new Set(rows.map(r=>r.date))];

    const matched=new Set(dates.filter(date=>
        airports.every(a=>rows.some(r=>
            r.date===date&&r.airport===a&&r.eligible
        ))
    ));

    const values=airports.map(a=>{

        const rr=rows.filter(r=>
            r.airport===a&&matched.has(r.date)
        );

        return {
            airport:a,
            events:sum(rr,"events"),
            tng:sum(rr,"touch_and_goes"),
            mean:rr.length
                ?sum(rr,"events")/rr.length
                :null
        };
    });

    const max=Math.max(
        1,...values.map(v=>v.mean||0)
    );

    el("adRegionalBody").innerHTML=`
        <div class="ad-note">
            Common qualifying days across all five airports:
            <strong>${matched.size}</strong>.
            This avoids comparing different historical
            collection periods.
        </div>

        <div class="ad-scroll">
            <table class="ad-table">
                <thead>
                    <tr>
                        <th>Airport</th>
                        <th>Events</th>
                        <th>Touch-and-goes</th>
                        <th>Events/day</th>
                        <th>Relative activity</th>
                    </tr>
                </thead>
                <tbody>
                    ${values.map(v=>`
                        <tr>
                            <td>${v.airport}</td>
                            <td>${matched.size?fmt(v.events):"—"}</td>
                            <td>${matched.size?fmt(v.tng):"—"}</td>
                            <td>${fmt(v.mean,1)}</td>
                            <td>
                                <div class="ad-bar">
                                    <i style="
                                        width:${100*(v.mean||0)/max}%;
                                        background:${COLORS[v.airport]}">
                                    </i>
                                </div>
                            </td>
                        </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

function renderHourly(){

    const rows=selectedRows();

    const keys=new Set(
        rows.map(r=>r.date+"|"+r.airport)
    );

    const hourly=data.hourly.filter(r=>
        keys.has(r.date+"|"+r.airport)
    );

    const dates=[...new Set(rows.map(r=>r.date))]
        .sort().slice(-30);

    const bins=new Map();

    for(const r of hourly){

        const key=r.date+"|"+r.hour;

        const value=state.metric==="stop_and_goes"
            ?null:r[state.metric];

        if(value===null||value===undefined)continue;

        bins.set(key,(bins.get(key)||0)+value);
    }

    if(state.metric==="stop_and_goes"){

        el("adHourlyBody").innerHTML=
            '<p class="ad-note">Separate hourly stop-and-go counts are not yet exported.</p>';

        return;
    }

    const max=Math.max(1,...bins.values());

    el("adHourlyBody").innerHTML=`
        <div class="ad-note">
            Most recent 30 included dates. Blank cells
            mean no event-bearing hourly record was
            exported; they are not verified zeroes.
            Repeated DST clock hours are combined.
        </div>

        <div class="ad-scroll">
        <table class="ad-heatmap">
            <thead>
                <tr><th>Date</th>
                    ${Array.from({length:24},(_,i)=>
                        `<th>${String(i).padStart(2,"0")}</th>`
                    ).join("")}
                </tr>
            </thead>

            <tbody>
                ${dates.map(date=>`
                    <tr>
                        <th>${date.slice(5)}</th>

                        ${Array.from({length:24},(_,h)=>{

                            const v=bins.get(date+"|"+h);

                            if(v===undefined)
                                return '<td style="background:#f1f5f9">·</td>';

                            const opacity=.12+.88*v/max;

                            return `<td
                                title="${date} ${h}:00 · ${v} events"
                                style="background:rgba(37,99,235,${opacity});
                                color:${opacity>.55?"white":"#172b44"}">
                                ${v}
                            </td>`;
                        }).join("")}
                    </tr>
                `).join("")}
            </tbody>
        </table>
        </div>`;
}

function distribution(id,key){

    const totals={};

    for(const row of selectedRows()){

        for(const [k,v] of Object.entries(row[key]||{})){

            totals[k]=(totals[k]||0)+v;
        }
    }

    const values=Object.entries(totals)
        .sort((a,b)=>b[1]-a[1]);

    const total=values.reduce((n,r)=>n+r[1],0);

    if(!values.length){

        el(id).innerHTML=
            '<p class="ad-note">No classified records.</p>';

        return;
    }

    el(id).innerHTML=`
        <div class="ad-scroll">
            <table class="ad-table">
                <thead>
                    <tr>
                        <th>Classification</th>
                        <th>Records</th>
                        <th>Share of classified</th>
                        <th>Distribution</th>
                    </tr>
                </thead>
                <tbody>
                    ${values.map(([k,v])=>`
                        <tr>
                            <td>${esc(k)}</td>
                            <td>${fmt(v)}</td>
                            <td>${fmt(100*v/total,1)}%</td>
                            <td>
                                <div class="ad-bar">
                                    <i style="width:${100*v/total}%"></i>
                                </div>
                            </td>
                        </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

function renderWeather(){

    const w=weather.observations.slice(-1)[0];

    if(!w)return;

    el("adWeatherBody").innerHTML=stats([
        ["Flight category",w.cat||"—"],
        ["Temperature",fmt(w.tmpf,1)+" °F"],
        ["Wind",fmt(w.sknt)+" kt"],
        ["Wind direction",fmt(w.drct)+"°"],
        ["Visibility",fmt(w.vsby,1)+" mi"],
        ["Ceiling",w.ceiling==null?"—":fmt(w.ceiling)+" ft"]
    ])+`<p class="ad-note">
        Observed ${esc(w.local_time)}.
        This is an airport observation, not a forecast.
    </p>`;
}

function renderCoverage(){

    const rows=coverage.daily.filter(
        r=>r.date>=cutoff()&&r.date<today()
    );

    chart(
        el("adCoverageBody"),
        [{
            name:"Combined heartbeat coverage (%)",
            color:"#059669",
            points:rows.map(r=>({
                date:r.date,value:r.coverage_pct
            }))
        }]
    );

    el("adCoverageBody").insertAdjacentHTML(
        "beforeend",
        `<div class="ad-warning">
            Heartbeat coverage measures recorded
            collection minutes. It does not establish
            complete ADS-B reception at each airport.
            Airport eligibility also considers the
            historical collection boundary.
        </div>`
    );
}

function render(){

    renderStats();
    renderHistory();
    renderRegional();
    renderTraining();
    renderHourly();

    distribution("adRunwaysBody","runways");
    distribution("adClassesBody","aircraft_groups");
    distribution("adPatternsBody","patterns");

    const rows=selectedRows();

    const observed=sum(rows,"observed");
    const inferred=sum(rows,"inferred");
    const unknown=sum(rows,"unknown_confidence");
    const total=sum(rows,"events");

    el("adConfidenceBody").innerHTML=stats([
        ["Observed",fmt(observed)],
        ["Inferred",fmt(inferred)],
        ["Unknown",fmt(unknown)],
        ["Observed share",total?fmt(100*observed/total,1)+"%":"—"]
    ])+`<p class="ad-note">
        Detection classification is not independent
        confirmation of detection accuracy.
    </p>`;

    renderWeather();
    renderCoverage();

    el("adEventsBody").innerHTML=`
        <table class="ad-table">
            ${(data.historical_markers||[]).map(m=>`
                <tr>
                    <td>${esc(m.date)}</td>
                    <td style="text-align:left">
                        ${esc(m.label)}
                    </td>
                </tr>
            `).join("")}
        </table>
        <p class="ad-note">
            Policy and closure markers originate from
            the existing tracker configuration and
            have not been independently verified.
        </p>`;
}

async function load(){

    const t=Date.now();

    [data,coverage,weather]=await Promise.all(
        [
            "aviation.json",
            "aviation_coverage.json",
            "aviation_weather.json"
        ].map(async file=>{

            const response=await fetch(file+"?t="+t,{
                cache:"no-store"
            });

            if(!response.ok)
                throw new Error(file+": HTTP "+response.status);

            return response.json();
        })
    );

    if(new Set([
        data.generated_at,
        coverage.generated_at,
        weather.generated_at
    ]).size!==1){

        throw new Error(
            "Aviation products have inconsistent timestamps"
        );
    }

    if(!el("adAirport"))shell();

    render();
}

load().catch(e=>{
    root.textContent="Aviation dashboard unavailable: "+e.message;
});

setInterval(()=>{
    load().catch(e=>{
        const status=el("adFreshness");
        if(status)status.textContent=
            "Refresh failed; retaining previous display: "+e.message;
    });
},600000);

})();

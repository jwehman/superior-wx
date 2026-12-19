(function(){
    "use strict";

    const root=document.getElementById(
        "aviationHistoricalMap"
    );

    if(!root)return;

    const locations={
        superior:[39.935,-105.140,12],
        KBJC:[39.9088,-105.1172,12],
        KBDU:[40.0394,-105.2258,12],
        KAPA:[39.5701,-104.8493,12],
        KEIK:[40.0102,-105.0481,12],
        KLMO:[40.1637,-105.1637,12],
        regional:[39.915,-105.060,9]
    };

    root.innerHTML=`
        <summary>Historical Aircraft Traffic Maps</summary>

        <div class="ahm-controls">

            <label>Viewing area
                <select id="ahmArea">
                    <option value="superior">Superior</option>
                    <option>KBJC</option>
                    <option>KBDU</option>
                    <option>KAPA</option>
                    <option>KEIK</option>
                    <option>KLMO</option>
                    <option value="regional">Regional</option>
                </select>
            </label>

            <label>Period
                <select id="ahmPeriod">
                    <option value="1">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="7">Last 7 days</option>
                    
                    <option value="30">Last 30 days</option>
                    <option value="7closed">Last 7 completed days</option>
                    <option value="30closed">Last 30 completed days</option>

                    <option value="custom">Custom date</option>
                </select>
            </label>

            <label id="ahmDateLabel" hidden>
                Date
                <input id="ahmDate" type="date">
            </label>

            <label>Altitude
                <select id="ahmAltitude">
                    <option value="all">All airborne</option>
                    <option value="low">Below 7,000 ft</option>
                    
                    <option value="below8000">Below 8,000 ft</option>
                    <option value="lower_medium">7,000–8,000 ft</option>
                    <option value="medium">8,000–10,000 ft</option>

                    <option value="high">10,000 ft and above</option>
                    <option value="ground">Ground traffic</option>
                </select>
            </label>

            <label>Time of day
                <select id="ahmTime">
                    <option value="all">All day</option>
                    <option value="overnight">Midnight–6 AM</option>
                    <option value="morning">6 AM–Noon</option>
                    <option value="afternoon">Noon–5 PM</option>
                    
                    <option value="evening">5 PM–Midnight</option>
                    <option value="dinner">5 PM–9 PM</option>
                    <option value="late_evening">9 PM–Midnight</option>

                </select>
            </label>

        </div>

        
        <div class="ahm-controls ahm-enhanced">

            <label>Visualization
                <select id="ahmMode">
                    <option value="tracks" selected>Flight tracks (thin lines)</option>
                    <option value="heat">Smooth heatmap</option>
                    <option value="grid">Analytical grid</option>
                </select>
            </label>

            <label>Basemap
                <select id="ahmBasemap">
                    <option value="muted">Muted grayscale</option>
                    <option value="color">Street map</option>
                </select>
            </label>

            <label id="ahmScaleLabel">Density scaling
                <select id="ahmScale">
                    <option value="relative">Relative to selection</option>
                    <option value="fixed">Fixed comparison scale</option>
                </select>
            </label>

            <label id="ahmRadiusLabel">Smoothing
                <select id="ahmRadius">
                    <option value="12">Fine detail</option>
                    <option value="22" selected>Balanced</option>
                    <option value="34">Smooth</option>
                    <option value="48">Very smooth</option>
                </select>
            </label>

            <label>
                Opacity
                <input type="range" id="ahmOpacity"
                       min="20" max="100" value="78">
            </label>

            <label>
                <span id="ahmIntensityName">Intensity</span>
                <input type="range" id="ahmIntensity"
                       min="50" max="250" value="100">
            </label>

        </div>

        <div id="ahmStatus" aria-live="polite">
            Expand this section to load historical data.
        </div>

        <div id="ahmMap"></div>

        <div class="ahm-legend">
            <span>Lower density</span>
            <div></div>
            <span>Higher density</span>
        </div>

        <p class="ahm-note" id="ahmTracksNote" hidden>
            Each thin line is one aircraft's observed path, simplified to about 15 m.
            Busy routes look darker where many lines overlap. Tracks are shown for up
            to 7 days at a time. Aircraft identifiers, registration, type and owner
            are not published. Observed ADS-B traffic only; coverage varies by date
            and location. Not for navigation.
        </p>

        <p class="ahm-note ahm-density-note">
            Density represents observed aircraft-minute
            occupancy within geographic cells, not unique
            flights. Heatmap smoothing blends nearby cells. Relative colors adapt to the current
            selection. Fixed scaling uses a reference of 100 aircraft-minute cell observations per loaded day. Compare maps at the same zoom, smoothing and intensity. Altitudes are feet MSL.
        </p>

        <p class="ahm-note ahm-density-note">
            Aircraft identifiers, owner information and private
            reference coordinates are excluded.
            Cells with fewer than three aircraft-minute observations are suppressed.
            Data coverage varies by date and location.
            Not for navigation.
        </p>
    `;

    const $=id=>document.getElementById(id);

    let map=null;
    let heatLayer=null;
    let currentSums=null;
    let currentDays=1;
    let layer=null;
    let manifest=null;
    let seq=0;

    const cache=new Map();

    // ---- Flight tracks (thin lines) -------------------------------------
    const TRACK_DAYS_MAX=7;
    const trackCache=new Map();
    let currentTracks=null;
    let currentTrackDays=1;

    function isTracks(){
        return $("ahmMode").value==="tracks";
    }

    // Undo the export's compact format: 4 integers per point, first point
    // absolute, the rest as differences (lat*1e4, lon*1e4, alt/100 ft, minute).
    function decodeTrack(flat){
        const pts=[];
        let la=0,lo=0,al=0,mi=0;
        for(let i=0;i<flat.length;i+=4){
            la+=flat[i];lo+=flat[i+1];al+=flat[i+2];mi+=flat[i+3];
            pts.push([la/1e4,lo/1e4,al,mi]);
        }
        return pts;
    }

    function altitudeOk(choice,a){
        if(a<0)return choice==="ground";
        if(choice==="all")return true;
        if(choice==="ground")return false;
        const band=a<70?"low":a<80?"lower_medium":a<100?"medium":"high";
        if(choice==="below8000")return band==="low"||band==="lower_medium";
        return band===choice;
    }

    function timeOk(choice,m){
        if(choice==="all")return true;
        const band=m<360?"overnight":m<720?"morning":m<1020?"afternoon":m<1260?"dinner":"late_evening";
        if(choice==="evening")return band==="dinner"||band==="late_evening";
        return band===choice;
    }

    async function loadTrackDay(entry){
        const key=entry.date;
        if(entry.closed && trackCache.has(key))
            return trackCache.get(key);
        const d=await getJSON("aviation_tracks/"+key+".json");
        if(entry.closed){
            trackCache.set(key,d);
            if(trackCache.size>TRACK_DAYS_MAX+2)
                trackCache.delete(trackCache.keys().next().value);
        }
        return d;
    }

    function renderTracks(){
        if(!map)return;
        clearMap();
        if(!currentTracks || !currentTracks.length)return;
        const muted=$("ahmBasemap").value==="muted";
        // One line per track, so overlaps build up: busy routes look darker,
        // single flights stay faint. Lines get fainter as more days are shown.
        const style={
            color:muted?"#1d4ed8":"#b91c1c",
            weight:Number($("ahmIntensity").value)/100,
            opacity:Math.min(1,Number($("ahmOpacity").value)/100*0.6/Math.sqrt(currentTrackDays||1)),
            interactive:false,
            smoothFactor:1
        };
        for(const run of currentTracks)
            L.polyline(run,style).addTo(layer);
    }

    function updateModeUI(){
        const tracks=isTracks();
        for(const id of ["ahmScale","ahmRadius"]){
            $(id).disabled=tracks;
            $(id+"Label").style.opacity=tracks?.45:1;
        }
        $("ahmIntensityName").textContent=tracks?"Line width":"Intensity";
        $("ahmTracksNote").hidden=!tracks;
        for(const n of root.querySelectorAll(".ahm-density-note"))
            n.hidden=tracks;
        const legend=root.querySelector(".ahm-legend");
        if(legend)legend.hidden=tracks;
    }

    async function refreshTracks(token){
        status("Loading flight tracks…");
        const tm=await getJSON("aviation_tracks/manifest.json");
        if(token!==seq)return;
        let want=selectDays(tm.days);
        if(!want.length){
            clearMap();currentTracks=null;
            status("No flight tracks for the selected date.");
            return;
        }
        const total=want.length;
        if(want.length>TRACK_DAYS_MAX)want=want.slice(-TRACK_DAYS_MAX);
        const alt=$("ahmAltitude").value;
        const time=$("ahmTime").value;
        const runs=[];
        let loaded=0,tracks=0;
        for(let i=0;i<want.length;i+=3){
            const batch=await Promise.allSettled(want.slice(i,i+3).map(loadTrackDay));
            if(token!==seq)return;
            for(const r of batch){
                if(r.status!=="fulfilled")continue;
                loaded++;
                for(const seg of r.value.segments){
                    let run=[],used=false;
                    for(const [la,lo,a,m] of decodeTrack(seg)){
                        if(altitudeOk(alt,a)&&timeOk(time,m)){
                            run.push([la,lo]);
                        }else{
                            if(run.length>1){runs.push(run);used=true;}
                            run=[];
                        }
                    }
                    if(run.length>1){runs.push(run);used=true;}
                    if(used)tracks++;
                }
            }
        }
        if(token!==seq)return;
        currentTracks=runs;
        currentTrackDays=Math.max(1,loaded);
        renderTracks();
        status(
            want[0].date+" to "+want[want.length-1].date
            +" · "+loaded+"/"+want.length+" days loaded"
            +" · "+tracks.toLocaleString()+" aircraft tracks"
            +(total>want.length?" · tracks show the most recent "+TRACK_DAYS_MAX+" of "+total+" days":"")
            +(runs.length?"":" · none match the selected filters")
        );
    }

    function selectDays(days){
        if(!days.length)return [];
        const latest=days[days.length-1].date;
        if(!$("ahmDate").value)$("ahmDate").value=latest;
        const period=$("ahmPeriod").value;
        if(period==="custom")return days.filter(d=>d.date===$("ahmDate").value);
        if(period==="yesterday")return days.slice(-2,-1);
        if(period.endsWith("closed"))return days.filter(d=>d.closed).slice(-parseInt(period));
        return days.slice(-Number(period));
    }

    function status(s){
        $("ahmStatus").textContent=s;
    }

    async function getJSON(path){

        const r=await fetch(
            path+"?t="+Date.now(),
            {cache:"no-store"}
        );

        if(!r.ok)
            throw Error("HTTP "+r.status);

        return r.json();
    }

    function initMap(){

        if(map)return;

        if(typeof L==="undefined")
            throw Error("Mapping library unavailable");

        map=L.map("ahmMap",{
            preferCanvas:true,
            scrollWheelZoom:false
        }).setView([39.935,-105.140],12);

        L.tileLayer(
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                maxZoom:18,
                attribution:"&copy; OpenStreetMap contributors"
            }
        ).addTo(map);

        layer=L.layerGroup().addTo(map);

        if(typeof SuperiorHeatmap!=="undefined"){

            heatLayer=new SuperiorHeatmap();
            heatLayer.addTo(map);

        }

        applyBasemap();

        for(const key of [
            "KBJC","KBDU","KAPA","KEIK","KLMO"
        ]){

            const p=locations[key];

            L.circleMarker(
                [p[0],p[1]],
                {
                    radius:5,
                    color:"#111827",
                    fillColor:"#fff",
                    fillOpacity:1,
                    weight:2
                }
            ).bindTooltip(key).addTo(map);

        }

    }


    function applyBasemap(){

        $("ahmMap").classList.toggle(
            "ahm-muted",
            $("ahmBasemap").value==="muted"
        );

    }

    function clearMap(){

        if(layer)layer.clearLayers();

        if(heatLayer)
            heatLayer.setData([],{});

    }

    function renderDensity(){

        if(isTracks()){renderTracks();return;}

        if(!currentSums || !map)return;

        clearMap();

        if(!currentSums.size)return;

        const mode=$("ahmMode").value;

        const values=Array.from(
            currentSums.values()
        ).sort((a,b)=>a-b);

        const relativeCap=values[
            Math.floor((values.length-1)*.95)
        ]||1;

        // Fixed mode uses the same per-day occupancy
        // reference for all date selections.
        const fixed=$("ahmScale").value==="fixed";

        const cap=fixed
            ?100
            :relativeCap;

        const divisor=fixed
            ?Math.max(1,currentDays)
            :1;

        const grid=manifest.grid_degrees;

        const opacity=Number(
            $("ahmOpacity").value
        )/100;

        const intensity=Number(
            $("ahmIntensity").value
        )/100;

        if(mode==="heat" && heatLayer){

            const points=[];

            for(const [key,n] of currentSums){

                const [y,x]=key.split(",").map(Number);

                points.push([
                    (y+.5)*grid,
                    (x+.5)*grid,
                    n/divisor
                ]);

            }

            heatLayer.setData(points,{

                scale:cap,
                opacity:opacity,
                intensity:intensity,
                radius:Number($("ahmRadius").value)

            });

        }else{

            for(const [key,n] of currentSums){

                const [y,x]=key.split(",").map(Number);

                const strength=Math.min(
                    1,
                    Math.log1p(n/divisor)/
                    Math.log1p(cap)
                );

                L.rectangle(
                    [
                        [y*grid,x*grid],
                        [(y+1)*grid,(x+1)*grid]
                    ],
                    {
                        stroke:false,
                        fillColor:color(strength),
                        fillOpacity:
                            opacity*(.25+.65*strength)
                    }
                ).bindTooltip(
                    n.toLocaleString()
                    +" aircraft-minute cell observations"
                ).addTo(layer);

            }

        }

        const legend=root.querySelector(
            ".ahm-legend"
        );

        legend.classList.toggle(
            "ahm-smooth-legend",
            mode==="heat"
        );

    }

    async function loadDay(entry){

        const key=entry.date;

        if(entry.closed && cache.has(key))
            return cache.get(key);

        const d=await getJSON(
            "aviation_density/"+key+".json"
        );

        if(entry.closed){

            cache.set(key,d);

            if(cache.size>30)
                cache.delete(
                    cache.keys().next().value
                );

        }

        return d;
    }

    function color(v){

        if(v<.2)return "#2563eb";
        if(v<.4)return "#06b6d4";
        if(v<.6)return "#eab308";
        if(v<.8)return "#f97316";

        return "#dc2626";
    }

    async function refresh(){

        if(!root.open)return;

        const token=++seq;

        try{

            initMap();

            map.invalidateSize();

            updateModeUI();

            if(isTracks()){
                $("ahmDateLabel").hidden=$("ahmPeriod").value!=="custom";
                await refreshTracks(token);
                return;
            }

            status("Loading archived aircraft density…");

            manifest=await getJSON(
                "aviation_density/manifest.json"
            );

            if(token!==seq)return;

            const days=manifest.days;

            if(!days.length)
                throw Error("No historical days available");

            const latest=days[days.length-1].date;

            $("ahmDate").min=days[0].date;
            $("ahmDate").max=latest;

            if(!$("ahmDate").value)
                $("ahmDate").value=latest;

            const period=$("ahmPeriod").value;

            $("ahmDateLabel").hidden=
                period!=="custom";

            let want;

            if(period==="custom"){

                want=days.filter(
                    d=>d.date===$("ahmDate").value
                );

            }else if(period==="yesterday"){

                want=days.slice(-2,-1);

            }else if(period.endsWith("closed")){

                want=days.filter(
                    d=>d.closed
                ).slice(-parseInt(period));

            }else{

                want=days.slice(
                    -Number(period)
                );

            }

            if(!want.length){

                clearMap();
                currentSums=null;
                status("No data for selected date.");
                return;

            }

            const alt=$("ahmAltitude").value;
            const time=$("ahmTime").value;

            const sums=new Map();

            let loaded=0;
            let incomplete=0;
            let heartbeatMinutes=0;
            let expectedMinutes=0;

            // Fetch in small batches to limit phone memory
            // and network concurrency.

            for(let i=0;i<want.length;i+=3){

                const batch=await Promise.allSettled(
                    want.slice(i,i+3).map(loadDay)
                );

                if(token!==seq)return;

                for(const r of batch){

                    if(r.status!=="fulfilled")
                        continue;

                    const d=r.value;

                    loaded++;

                    heartbeatMinutes+=
                        d.coverage.heartbeat_minutes;

                    expectedMinutes+=
                        d.coverage.expected_minutes;

                    if(!d.closed ||
                       d.coverage.heartbeat_pct<95)
                        incomplete++;

                    for(const c of d.cells){

                        const [y,x,a,t,n]=c;

                        if(alt==="all" && a==="ground")
                            continue;

                        if(alt==="below8000"){

                            if(!["low","lower_medium"].includes(a))
                                continue;

                        }else if(alt!=="all" && alt!==a){

                            continue;

                        }

                        if(time==="evening"){

                            if(!["dinner","late_evening"].includes(t))
                                continue;

                        }else if(time!=="all" && time!==t){

                            continue;

                        }

                        const key=y+","+x;

                        sums.set(
                            key,
                            (sums.get(key)||0)+n
                        );

                    }

                }

            }

            if(token!==seq)return;

            clearMap();

            currentSums=null;

            if(!sums.size){

                status(
                    "No publishable density cells for "
                    +"the selected period and filters."
                );

                return;

            }


            currentSums=sums;
            currentDays=loaded;

            renderDensity();

            status(
                want[0].date+" to "
                +want[want.length-1].date
                +" · "+loaded+"/"+want.length
                +" days loaded"
                +" · "+sums.size.toLocaleString()
                +" density cells"
                +" · "+incomplete
                +" open or incomplete days"
                +" · "
                +(expectedMinutes
                    ?(100*heartbeatMinutes/expectedMinutes).toFixed(1)
                    :"N/A")
                +"% elapsed-period heartbeat coverage"
            );

        }catch(e){

            if(token===seq){

                clearMap();
                currentSums=null;

                status(
                    "Historical map unavailable: "
                    +e.message
                );

            }

        }

    }

    $("ahmArea").addEventListener("change",e=>{

        if(!map)return;

        const p=locations[e.target.value];

        map.setView([p[0],p[1]],p[2]);

    });

    for(const id of [
        "ahmPeriod",
        "ahmDate",
        "ahmAltitude",
        "ahmTime"
    ]){

        $(id).addEventListener("change",refresh);

    }


    $("ahmBasemap").addEventListener(
        "change",applyBasemap
    );

    $("ahmMode").addEventListener("change",()=>{
        updateModeUI();
        refresh();
    });

    $("ahmBasemap").addEventListener("change",()=>{
        if(isTracks())renderTracks();
    });

    for(const id of [
        "ahmScale",
        "ahmRadius"
    ]){

        $(id).addEventListener(
            "change",renderDensity
        );

    }

    for(const id of [
        "ahmOpacity",
        "ahmIntensity"
    ]){

        $(id).addEventListener(
            "input",renderDensity
        );

    }

    root.addEventListener("toggle",()=>{

        if(root.open){

            setTimeout(refresh,100);

        }else{

            seq++;

        }

    });

    setInterval(()=>{

        if(root.open)
            refresh();

    },600000);

})();

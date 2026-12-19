(function(){
    "use strict";

    const root=document.getElementById(
        "aviationLiveMap"
    );

    if(!root)return;

    const KEY="superior-live-aircraft-map-v1";

    // Mobile-aware map presentation.
    const isMobile =
        window.matchMedia("(max-width: 767px)").matches ||
        (
            navigator.maxTouchPoints > 0 &&
            window.matchMedia("(pointer: coarse)").matches
        );

    let embeddedEnabled = !isMobile;



    const locations={
        superior:{
            name:"Superior — Local Airspace",
            lat:39.935,
            lon:-105.140,
            zoom:12
        },
        KBJC:{
            name:"KBJC — Rocky Mountain Metropolitan",
            lat:39.9088,
            lon:-105.1172,
            zoom:12
        },
        KBDU:{
            name:"KBDU — Boulder Municipal",
            lat:40.0394,
            lon:-105.2258,
            zoom:12
        },
        KAPA:{
            name:"KAPA — Centennial",
            lat:39.5701,
            lon:-104.8493,
            zoom:12
        },
        KEIK:{
            name:"KEIK — Erie Municipal",
            lat:40.0102,
            lon:-105.0481,
            zoom:12
        },
        KLMO:{
            name:"KLMO — Vance Brand",
            lat:40.1637,
            lon:-105.1637,
            zoom:12
        },
        regional:{
            name:"Northern Front Range",
            lat:39.915,
            lon:-105.060,
            zoom:9
        }
    };

    const state={
        location:"superior",
        open:false,
        height:"standard"
    };

    try{

        const p=JSON.parse(
            localStorage.getItem(KEY)||"{}"
        );

        if(locations[p.location])
            state.location=p.location;

        state.open=p.open===true;

        if(["standard","large"].includes(p.height))
            state.height=p.height;

    }catch(e){}

    function save(){

        try{
            localStorage.setItem(
                KEY,JSON.stringify(state)
            );
        }catch(e){}

    }

    function mapUrl(){

        const p=locations[state.location];

        const url=new URL("https://adsb.lol/");

        url.searchParams.set("lat",p.lat);
        url.searchParams.set("lon",p.lon);
        url.searchParams.set("zoom",p.zoom);

        return url.toString();
    }

    root.innerHTML=`
        <summary>
            Live Aircraft Tracking
        </summary>

        <div class="alm-content">

            <div class="alm-controls">

                <label>
                    Airport / viewing area
                    <select id="almLocation">
                        ${Object.entries(locations).map(
                            ([k,v])=>`
                                <option value="${k}"
                                ${k===state.location?"selected":""}>
                                    ${v.name}
                                </option>
                            `
                        ).join("")}
                    </select>
                </label>

                <label>
                    Map size
                    <select id="almHeight">
                        <option value="standard">
                            Standard
                        </option>
                        <option value="large">
                            Large
                        </option>
                    </select>
                </label>

            </div>

            <div class="alm-buttons">

                <a id="almExternal"
                   href="${mapUrl()}"
                   target="_blank"
                   rel="noopener noreferrer">
                    Open Full Live Map ↗
                </a>

                

                <button id="almEmbedToggle" type="button">
                    ${isMobile
                        ?"Enable Embedded Map"
                        :"Disable Embedded Map"}
                </button>

                <button id="almReload" type="button">
                    Reload Map
                </button>

                <button id="almUnload" type="button">
                    Unload Map
                </button>

            </div>

            <div id="almStatus"
                 class="alm-status"
                 aria-live="polite">

                Expand this section to load the live map.

            </div>

            <div id="almMapHost"></div>

            <p class="alm-note">

                Live aircraft positions are supplied by
                ADSB.lol. This is the primary data provider
                used by Superior Aviation Intelligence.

                The map updates independently of the
                ten-minute GitHub publication cycle.

                If embedded maps are blocked by the
                provider or browser, use
                Open Full Live Map above.

                Coverage and aircraft visibility depend
                on ADS-B receiver availability.

                Not for navigation.

            </p>

            <p class="alm-note">

                Aircraft data:
                <a href="https://adsb.lol/"
                   target="_blank"
                   rel="noopener noreferrer">
                    ADSB.lol
                </a>

                ·

                <a href="https://www.adsb.lol/docs/open-data/api"
                   target="_blank"
                   rel="noopener noreferrer">
                    Data source and API
                </a>

            </p>

        </div>
    `;

    const host=document.getElementById(
        "almMapHost"
    );

    root.classList.toggle(
        "alm-mobile",
        isMobile
    );

    const embedToggle=document.getElementById(
        "almEmbedToggle"
    );

    function updateEmbedControls(){

        embedToggle.textContent=embeddedEnabled
            ?"Disable Embedded Map"
            :"Enable Embedded Map";

        document.getElementById(
            "almReload"
        ).hidden=!embeddedEnabled;

        document.getElementById(
            "almUnload"
        ).hidden=!embeddedEnabled;

        host.hidden=!embeddedEnabled;
    }



    const external=document.getElementById(
        "almExternal"
    );

    const status=document.getElementById(
        "almStatus"
    );

    const size=document.getElementById(
        "almHeight"
    );

    size.value=state.height;

    function applySize(){

        host.classList.toggle(
            "alm-large",
            state.height==="large"
        );

    }

    function unload(){

        host.replaceChildren();

        status.textContent=
            "Map unloaded. Select Reload Map to resume.";

    }

    function load(){

        external.href=mapUrl();

        updateEmbedControls();

        if(!embeddedEnabled){

            host.replaceChildren();

            status.textContent=
                "Mobile mode: select Open Full Live Map "
                +"for live aircraft positions and flight trails.";

            return;
        }

        const frame=document.createElement(
            "iframe"
        );

        frame.id="almFrame";

        frame.title=
            "Live ADS-B aircraft map — "
            +locations[state.location].name;

        frame.referrerPolicy="no-referrer";

        frame.src=mapUrl();

        host.replaceChildren(frame);

        applySize();

        status.textContent=
            "Live ADSB.lol map requested. "
            +"Use the full-map button if the embedded "
            +"view does not render.";

    }

    document.getElementById(
        "almLocation"
    ).addEventListener("change",e=>{

        state.location=e.target.value;

        save();

        external.href=mapUrl();

        if(root.open)load();

    });

    size.addEventListener("change",e=>{

        state.height=e.target.value;

        applySize();

        save();

    });

    

    embedToggle.addEventListener("click",()=>{

        embeddedEnabled=!embeddedEnabled;

        updateEmbedControls();

        if(embeddedEnabled){

            load();

        }else{

            host.replaceChildren();

            status.textContent=
                "Embedded map disabled. "
                +"Use Open Full Live Map.";

        }

    });

    document.getElementById(
        "almReload"
    ).addEventListener("click",load);

    document.getElementById(
        "almUnload"
    ).addEventListener("click",unload);

    root.addEventListener("toggle",()=>{

        state.open=root.open;

        save();

        if(root.open){

            if(!host.querySelector("iframe"))
                load();

        }else{

            unload();

        }

    });

    root.open=state.open;

    updateEmbedControls();

    if(isMobile && !embeddedEnabled){

        status.textContent=
            "Mobile mode: select an airport and "
            +"open the full live map.";

    }

    applySize();

    if(root.open)load();

})();

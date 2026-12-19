"use strict";

(() => {

const groups=[

    {
        name:"Weather",
        pages:[
            ["index.html","Superior Weather"],
            ["eldorado.html","Eldorado Weather"],
            ["kbjc.html","KBJC Airport"],
            ["backyard.html","My Backyard"],
            ["outlook.html","Weather Outlook"],
            ["scorecard.html","Forecast Scorecard"],
            ["forecast.html","Forecast Intelligence"]
        ]
    },

    {
        name:"Home",
        pages:[
            ["home_climate.html","Home Climate"]
        ]
    },

    {
        name:"Aviation",
        pages:[
            ["aviation.html","Aircraft Activity"],
            ["aviation_noise.html","Aircraft Noise"],
            ["aviation_weather.html","Weather Analysis"],
            ["aviation_policy.html","Airport Policy"],
            ["aviation_forecast.html","Aircraft Forecast"]
        ]
    }

];

function initialize(){

    const nav=document.querySelector(
        "nav[data-superior-navigation]"
    );

    if(!nav)return;

    const current=(
        location.pathname.split("/").pop()
        ||"index.html"
    );

    nav.classList.add("superior-nav");

    nav.setAttribute(
        "aria-label",
        "Superior Intelligence navigation"
    );

    nav.innerHTML=`

        <div class="sn-brand">

            <a href="index.html">
                Superior Intelligence
            </a>

            <span class="sn-location">
                Superior, Colorado · Weather, Home & Aviation
            </span>

        </div>

        ${groups.map(group=>`

            <div class="sn-group">

                <div class="sn-group-name">
                    ${group.name}
                </div>

                <div class="sn-links">

                    ${group.pages.map(([file,label])=>`

                        <a href="${file}"
                            class="sn-link ${
                                current===file?"sn-active":""
                            }"
                            ${current===file
                                ?'aria-current="page"'
                                :""}>

                            ${label}

                        </a>

                    `).join("")}

                </div>

            </div>

        `).join("")}

    `;
}

if(document.readyState==="loading"){

    document.addEventListener(
        "DOMContentLoaded",
        initialize
    );

}else{

    initialize();
}

})();

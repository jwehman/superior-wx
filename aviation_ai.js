"use strict";

(() => {

const REPOSITORY="jwehman/superior-wx";
const BRANCH="main";

const common=[
    "Retrieve relevant files directly from GitHub.",
    "Do not rely on cached readings from earlier chats.",
    "Use read-only GitHub operations.",
    "Use America/Denver local time.",
    "Report data-generation and observation timestamps.",
    "Identify stale data, incomplete coverage and missing inputs.",
    "Distinguish recorded, inferred, modeled and forecast values.",
    "Do not invent measurements or missing observations.",
    "Distinguish statistical association from causation.",
    "Treat historical intervention dates as unverified unless independently confirmed."
];

const profiles={

    aviation:{

        title:"Aviation AI Analyst",

        dashboard:"Aviation Intelligence",

        description:
            "Analyze airport operations, training activity, "
            +"traffic patterns and regional comparisons.",

        files:[
            "aviation.json",
            "aviation_coverage.json",
            "aviation_weather.json",
            "aviation_weather_analysis.json",
            "aviation_policy_analysis.json"
        ],

        requirements:[
            "Honor airport-specific historical collection boundaries.",
            "Separate qualified completed days from preliminary current-day records.",
            "Distinguish departures, landings, touch-and-goes and stop-and-goes.",
            "Identify source selection and detection confidence.",
            "Use common qualified observation windows for regional comparisons.",
            "Do not interpret heartbeat coverage as complete ADS-B detection.",
            "Report absolute counts, rates, percentage changes and sample sizes."
        ],

        presets:[

            [
                "Today's aircraft activity",
                "Analyze today's aircraft activity at KBJC and the other monitored airports. Compare activity through the latest observation time against comparable historical hours, where coverage permits."
            ],

            [
                "Training activity trends",
                "Analyze KBJC touch-and-go training activity over the last 30 completed days. Identify trends, unusually busy days and relevant weather conditions."
            ],

            [
                "Regional comparison",
                "Compare training activity at KBJC, KAPA, KBDU, KEIK and KLMO using common qualified observation dates."
            ],

            [
                "Runway utilization",
                "Analyze recent KBJC runway utilization and traffic-pattern direction. Assess the available weather relationships without inferring unavailable runway-specific hourly observations."
            ],

            [
                "Weekly aviation review",
                "Provide a comprehensive aviation activity review for the last seven completed days, compared with the preceding seven days."
            ]
        ]
    },

    aviation_noise:{

        title:"Aircraft Noise AI Analyst",

        dashboard:"Aircraft Noise Intelligence",

        description:
            "Investigate modeled residential aircraft exposure, "
            +"continuous activity, quiet intervals and acoustic severity.",

        files:[
            "aviation_noise.json",
            "aviation_noise_measured.json",
            "aviation.json",
            "aviation_weather_analysis.json",
            "aviation_coverage.json"
        ],

        requirements:[
            "Clearly identify modeled acoustic exposure versus instrument measurements.",
            "Use qualified completed days for formal historical comparisons.",
            "Analyze audible minutes, aircraft-minutes and continuous exposure.",
            "Analyze 5, 10 and 20 dBA modeled ambient-exceedance thresholds.",
            "Distinguish no detected audible aircraft from measured acoustic silence.",
            "Account for the fixed 37 dBA background assumption.",
            "Do not treat combined minute maxima as measured LAeq.",
            "Do not claim validation using non-overlapping town acoustic measurements.",
            "Do not attribute exposure specifically to training circuits unless the available data support that attribution."
        ],

        presets:[

            [
                "Today's noise exposure",
                "Analyze today's modeled residential aircraft noise exposure. Compare matched observation hours with historical norms where possible."
            ],

            [
                "Noisiest recent days",
                "Identify the five completed qualified days with the greatest modeled audible aircraft exposure during the last 30 days. Explain their weather and aviation characteristics."
            ],

            [
                "Continuous aircraft noise",
                "Analyze the longest uninterrupted modeled audible aircraft exposure intervals and longest monitored aircraft-quiet intervals over the last 30 days."
            ],

            [
                "Evening noise trends",
                "Assess changes in evening modeled aircraft exposure over the available historical archive, controlling for collection coverage."
            ],

            [
                "Weather and noise",
                "Explain the relationships between sustained wind, reported gusts, flight category and modeled residential exposure."
            ],

            [
                "Measured vs modeled",
                "Compare the available town acoustic measurement dataset with the modeled aircraft exposure archive. Clearly explain temporal overlap and validation limitations."
            ]
        ]
    },

    aviation_weather:{

        title:"Aviation Weather AI Analyst",

        dashboard:"Aviation Weather Intelligence",

        description:
            "Explore statistical relationships between "
            +"weather conditions, airport operations and aircraft exposure.",

        files:[
            "aviation_weather_analysis.json",
            "aviation_weather_matched.json",
            "aviation_weather.json",
            "aviation_noise.json",
            "aviation.json"
        ],

        requirements:[
            "Report Pearson r, Spearman rho and sample sizes.",
            "Use identical observation samples when comparing predictors.",
            "Recognize source-qualified zero-detected-activity hours.",
            "Distinguish daytime and all-hours analytical windows.",
            "Identify small samples and missing reported gusts.",
            "Account for serial correlation, confounders and seasonal changes.",
            "Treat KBJC weather as a proxy for other airports.",
            "Do not present univariate R-squared as multivariable explanatory power.",
            "Treat correlations as descriptive, not causal."
        ],

        presets:[

            [
                "Strongest weather correlations",
                "Identify the strongest meteorological relationships with KBJC training activity and modeled residential aircraft exposure. Include sample sizes and limitations."
            ],

            [
                "Wind versus gusts",
                "Compare sustained wind and gust velocity using identical matched observation samples. Assess their relative associations with aircraft activity and noise."
            ],

            [
                "Wind threshold",
                "Assess whether the available archive supports a practical sustained-wind threshold above which modeled residential aircraft exposure and KBJC flight training decrease substantially."
            ],

            [
                "Flight category impact",
                "Compare VFR, MVFR, IFR and LIFR aircraft activity and residential exposure. Report group sizes and uncertainty limitations."
            ],

            [
                "Unexpected aircraft activity",
                "Identify recent qualified days with unusually high or low aircraft activity relative to observed weather conditions. Distinguish descriptive anomalies from formally validated model residuals."
            ]
        ]
    },

    aviation_policy:{

        title:"Airport Policy AI Analyst",

        dashboard:"Airport Policy Intelligence",

        description:
            "Evaluate historical airport operating changes "
            +"using weather-matched before-and-after comparisons.",

        files:[
            "aviation_policy_analysis.json",
            "aviation_weather_analysis.json",
            "aviation_weather_matched.json",
            "aviation.json",
            "aviation_noise.json"
        ],

        requirements:[
            "Compare raw and weather-matched effect estimates.",
            "Examine 7, 14, 21 and 30-day comparison windows.",
            "Report matched pairs and distinct observation days.",
            "Assess meteorological balance and sample retention.",
            "Identify overlapping airport policy changes.",
            "Distinguish percentage changes from percentage-point changes.",
            "Treat bootstrap intervals as exploratory.",
            "Do not infer flight-school relocation from regional traffic shares.",
            "Do not treat scheduled runway reopening as confirmed reopening.",
            "Do not claim causal policy effects from observational matching."
        ],

        presets:[

            [
                "Centennial training restriction",
                "Evaluate the October 1 KAPA training restriction across all available comparison windows. Did KBJC training increase, and did combined KBJC/KAPA training decline?"
            ],

            [
                "KBJC pattern altitude",
                "Evaluate the September 3 historical KBJC pattern altitude marker and subsequent aircraft activity and modeled residential exposure. Explain limitations of interpreting an altitude change using aggregate modeled noise."
            ],

            [
                "Runway closure",
                "Evaluate changes around the October 12 KBJC runway closure marker, including overlapping Centennial restrictions."
            ],

            [
                "Scheduled runway reopening",
                "Evaluate the November 12 scheduled reopening marker. Compare regional training activity and residential exposure before and after it without treating reopening as independently confirmed."
            ],

            [
                "Regional redistribution",
                "Assess evidence for regional redistribution of flight training across the monitored airports. Enforce historical collection boundaries and distinguish changes in shares from absolute activity."
            ]
        ]
    },

    aviation_forecast:{

        title:"Aircraft Forecast AI Analyst",

        dashboard:"Aircraft Exposure Forecast",

        description:
            "Interpret the experimental weather-driven aircraft "
            +"exposure outlook and prospective verification statistics.",

        files:[
            "aviation_forecast.json",
            "aviation_forecast_verification.json",
            "aviation_forecast_versions.json",
            "aviation_model_diagnostics.json",
            "aviation_noise.json",
            "aviation_weather_analysis.json",
            "operational_forecast.json"
        ],

        requirements:[
            "Distinguish historical modeled exposure from predicted modeled exposure.",
            "Report forecast generation time, meteorological forecast update time and forecast age.",
            "Identify incomplete days and missing weather predictors.",
            "Do not treat a partial remaining-day forecast as a full-day total.",
            "Treat exposure classifications as display conventions rather than health standards.",
            "Distinguish historical conditional model skill from prospective operational forecast skill.",
            "Report prospective sample sizes and forecast lead bands.",
            "Do not claim independently validated daily forecast accuracy.",
            "Do not sum hourly residual bounds into daily probability intervals.",
            "Do not treat recalibrated residual intervals as guaranteed coverage."
        ],

        presets:[

            [
                "Seven-day aircraft outlook",
                "Analyze the current seven-day experimental aircraft exposure forecast. Identify the quietest and busiest complete forecast days and their associated meteorological conditions."
            ],

            [
                "Tomorrow's aircraft exposure",
                "Analyze tomorrow's predicted aircraft exposure hour by hour. Identify the potentially quietest and busiest periods and explain forecast uncertainty."
            ],

            [
                "Best quiet outdoor periods",
                "Identify forecast periods with relatively low predicted aircraft exposure and favorable outdoor weather. Distinguish experimental aircraft predictions from meteorological forecasts."
            ],

            [
                "Forecast accuracy review",
                "Evaluate all available prospective aircraft exposure forecast verification statistics by lead time. Compare MAE, RMSE, bias, sample sizes and historical conditional model performance."
            ],

            [
                "Forecast input quality",
                "Assess the availability of forecast wind, gusts, visibility, cloud ceiling and flight-category predictors. Explain how missing inputs may affect the aircraft exposure outlook."
            ]
        ]
    }
};

function escapeHTML(value){

    return String(value??"").replace(/[&<>"']/g,c=>({

        "&":"&amp;",
        "<":"&lt;",
        ">":"&gt;",
        '"':"&quot;",
        "'":"&#39;"

    }[c]));
}

function buildPrompt(profile,question){

    return [
        "Use the GitHub plugin to retrieve current data",
        "from my repository "+REPOSITORY,
        "on branch "+BRANCH+".",
        "",
        "Dashboard: "+profile.dashboard,
        "",
        "Relevant files:",
        ...profile.files.map(f=>"- "+f),
        "",
        "General requirements:",
        ...common.map(r=>"- "+r),
        "",
        "Analysis requirements:",
        ...profile.requirements.map(r=>"- "+r),
        "",
        "My question:",
        question.trim()
    ].join("\n");
}

function initialize(){

    const panel=document.getElementById("aviationAI");

    if(!panel)return;

    const key=panel.dataset.dashboard;
    const profile=profiles[key];

    if(!profile)return;

    const storageKey="superior-aviation-ai-"+key;

    panel.innerHTML=`

        <summary>
            ${escapeHTML(profile.title)}
        </summary>

        <div class="aai-body">

            <p class="aai-description">
                ${escapeHTML(profile.description)}
                Select a question or enter your own.
                The generated prompt instructs ChatGPT
                to retrieve the appropriate live GitHub
                datasets and apply the relevant analytical
                safeguards.
            </p>

            <div class="aai-presets">

                ${profile.presets.map(([label],i)=>`

                    <button type="button"
                        data-aai-preset="${i}">

                        ${escapeHTML(label)}

                    </button>

                `).join("")}

            </div>

            <label class="aai-label"
                   for="aaiQuestion">

                Ask a question

            </label>

            <textarea
                id="aaiQuestion"
                class="aai-question"
                placeholder="What would you like to investigate?"
            ></textarea>

            <div class="aai-actions">

                <button type="button"
                        id="aaiCopyOpen">

                    Copy Prompt and Open ChatGPT

                </button>

                <button type="button"
                        id="aaiCopy"
                        class="aai-secondary">

                    Copy Prompt

                </button>

                <button type="button"
                        id="aaiClear"
                        class="aai-secondary">

                    Clear

                </button>

            </div>

            <div id="aaiStatus"
                 class="aai-status"
                 aria-live="polite"></div>

            <details class="aai-preview">

                <summary>
                    Preview generated GitHub analysis prompt
                </summary>

                <textarea
                    id="aaiPrompt"
                    class="aai-prompt"
                    readonly
                ></textarea>

            </details>

            <p class="aai-description">

                ChatGPT opens in a separate tab.
                Paste the copied prompt into the chat.
                GitHub access must be available in that chat.
                No API key is stored by this dashboard.

            </p>

        </div>`;

    const question=document.getElementById("aaiQuestion");
    const prompt=document.getElementById("aaiPrompt");
    const status=document.getElementById("aaiStatus");

    try{

        const saved=JSON.parse(
            localStorage.getItem(storageKey)||"{}"
        );

        panel.open=Boolean(saved.open);
        question.value=saved.question||"";

    }catch(_){}

    function persist(){

        try{

            localStorage.setItem(
                storageKey,
                JSON.stringify({
                    open:panel.open,
                    question:question.value
                })
            );

        }catch(_){}
    }

    function update(){

        prompt.value=buildPrompt(
            profile,
            question.value
        );

        persist();
    }

    async function copy(){

        if(!question.value.trim()){

            status.textContent=
                "Select or enter a question first.";

            question.focus();

            return false;
        }

        update();

        try{

            await navigator.clipboard.writeText(
                prompt.value
            );

        }catch(_){

            const preview=panel.querySelector(
                ".aai-preview"
            );

            preview.open=true;

            prompt.focus();
            prompt.select();

            try{

                if(!document.execCommand("copy"))
                    throw new Error("Copy failed");

            }catch(_){

                status.textContent=
                    "Select and copy the prompt manually.";

                return false;
            }
        }

        status.textContent=
            "Analysis prompt copied. Paste it into ChatGPT.";

        return true;
    }

    panel.querySelectorAll("[data-aai-preset]")
        .forEach(button=>{

            button.onclick=()=>{

                const i=Number(
                    button.dataset.aaiPreset
                );

                question.value=profile.presets[i][1];

                update();

                status.textContent=
                    "Question selected. Ready to copy.";
            };
        });

    question.addEventListener("input",update);

    panel.addEventListener("toggle",persist);

    document.getElementById("aaiCopy").onclick=copy;

    document.getElementById("aaiCopyOpen").onclick=async()=>{

        if(!question.value.trim()){

            status.textContent=
                "Select or enter a question first.";

            question.focus();

            return;
        }

        // Open synchronously to avoid popup blocking.
        const tab=window.open(
            "https://chatgpt.com/",
            "_blank",
            "noopener,noreferrer"
        );

        await copy();
    };

    document.getElementById("aaiClear").onclick=()=>{

        question.value="";
        status.textContent="";
        update();
        question.focus();
    };

    update();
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

"use strict";

(function () {

    const root = document.getElementById("weatherAI");

    if (!root) return;

    const weatherFiles = [
        "data.json",
        "backyard.json",
        "operational_forecast.json",
        "forecast.json",
        "weather_events.json"
    ];

    const configs = {

        outlook: {

            title: "Weather Outlook Intelligence",

            description:
                "Analyze operational and extended weather "
                +"forecasts, atmospheric developments and "
                +"forecast uncertainty.",

            placeholder:
                "Ask a question about the weather outlook...",

            files: [
                ...weatherFiles,
                "extended_forecast.json",
                "provider_verification.json",
                "provider_weather_verification.json",
                "wu_period_verification.json"
            ],

            instructions: [

                "Analyze the latest NWS operational forecast.",

                "Retrieve extended_forecast.json and compare GFS "
                +"and ECMWF model guidance where available.",

                "Retrieve provider_verification.json and "
                +"provider_weather_verification.json when "
                +"evaluating competing forecast providers.",

                "Distinguish observations from predictions.",

                "Report forecast generation and issuance times.",

                "Identify model agreement, divergence and "
                +"uncertainty by forecast lead time.",

                "Do not interpret model spread as a calibrated "
                +"probability interval.",

                "Consult current NWS Boulder Area Forecast "
                +"Discussions when meteorologically relevant.",

                "Distinguish foothill, mountain and "
                +"Front Range precipitation mechanisms.",

                "Do not invent unavailable forecast values."

            ],

            suggestions: [

                "Analyze the current seven-day weather outlook.",

                "Compare GFS and ECMWF extended forecasts.",

                "Identify potential snow and precipitation events.",

                "Evaluate the wind and wind gust outlook.",

                "Explain significant forecast uncertainty.",

                "Analyze the likelihood of snow on the ground "
                +"on Christmas Day."

            ]

        },

        forecast: {
            title: "Forecast Intelligence",
            description:
                "Analyze NWS forecast accuracy, historical revisions, " +
                "weather events and forecast reliability.",
            placeholder:
                "Ask a question about forecast performance...",
            files: weatherFiles,
            instructions: [
                "Compare historical forecast snapshots by target date and lead time.",
                "Analyze forecast evolution from D+6 through D+0 where available.",
                "Calculate absolute error, percentage error and systematic bias where appropriate.",
                "Distinguish full-day verification from preliminary intraday comparisons.",
                "Identify incomplete forecast coverage.",
                "Distinguish backyard observations from Xcel station observations.",
                "Do not confuse forecast retrieval time with issuance time.",
                "For meteorological interpretation, consult current NWS Boulder discussions when relevant."
            ],
            suggestions: [
                "How well did the D+6 through D+0 forecasts predict today's weather?",
                "How accurately did the NWS predict today's maximum wind gusts?",
                "How has Saturday's precipitation forecast evolved?",
                "Which forecast lead time is most reliable?",
                "Is the NWS systematically underestimating wind gusts?",
                "Compare Boulder and Superior forecast accuracy.",
                "Analyze forecast temperature bias over the last seven days.",
                "Evaluate the accuracy of recent precipitation forecasts."
            ]
        },

        eldorado: {
            title: "Eldorado Weather Intelligence",
            description:
                "Analyze XL021 observations and compare foothill winds with Superior.",
            placeholder: "Ask about Eldorado Springs weather...",
            files: [
                "eldorado_history.json",
                "xcel_comparison.json"
            ],
            instructions: [
                "Use XL021 for Eldorado Springs and XL163 for Superior.",
                "Compare observed wind speeds, gusts and temperatures.",
                "Report observation timestamps and identify missing history.",
                "Distinguish observations from forecasts."
            ],
            suggestions: [
                "Compare Eldorado Springs and Superior winds right now.",
                "How have Eldorado winds changed over the last 24 hours?",
                "Compare temperature and humidity at both stations."
            ]
        },

        superior: {
            title: "Superior Weather Intelligence",
            description:
                "Analyze current Xcel station observations, local weather " +
                "trends and approaching weather systems.",
            placeholder:
                "Ask a question about Superior weather...",
            files: weatherFiles,
            instructions: [
                "Use Xcel station XL163 in data.json as the primary outdoor observation source.",
                "Use backyard.json for sheltered backyard comparisons.",
                "Analyze wind speed, gusts, direction, temperature and precipitation trends.",
                "Calculate observed extrema directly from available measurements.",
                "Report the local timestamps of significant weather observations.",
                "Use operational_forecast.json for current NWS forecasts.",
                "Compare archived forecasts when evaluating forecast evolution.",
                "Consult current NWS Boulder Area Forecast Discussions when relevant.",
                "Explain atmospheric mechanisms and distinguish established facts from meteorological inference."
            ],
            suggestions: [
                "Explain the current weather conditions in Superior.",
                "Why is it so windy today?",
                "When will the winds begin to subside?",
                "Are the current winds associated with an approaching cold front?",
                "Analyze Saturday's cold weather and precipitation potential.",
                "Compare Xcel station winds with my backyard station.",
                "Analyze temperature and wind trends over the last 24 hours.",
                "How accurately did the NWS predict today's weather?"
            ]
        },

        weather: {
            title: "Backyard Weather Analyst",
            description:
                "Analyze backyard observations, historical data and NWS forecasts.",
            placeholder:
                "Ask a question about your backyard weather...",
            files: weatherFiles,
            instructions: [
                "Use backyard.json as the primary backyard observation source.",
                "Distinguish sheltered backyard measurements from exposed Xcel station measurements."
            ],
            suggestions: [
                "What is my latest backyard weather?",
                "Analyze my seven-day forecast.",
                "Are there any significant rain or snow events coming?",
                "Compare current observations with the NWS forecast.",
                "Analyze temperature trends over the past seven days.",
                "How accurate have recent NWS forecasts been?"
            ]
        },

        climate: {
            title: "Home Climate Analyst",
            description:
                "Analyze indoor temperatures, furnace performance and thermal efficiency.",
            placeholder:
                "Ask a question about your home climate...",
            files: [
                "home_climate.json",
                "backyard.json"
            ],
            instructions: [
                "Respect historical sensor location changes.",
                "Distinguish recorded measurements from carried-forward values.",
                "Identify missing telemetry and stale sensors.",
                "Distinguish measured furnace operation from inferred heating cycles."
            ],
            suggestions: [
                "How efficiently did my house heat last night?",
                "Compare furnace performance before and after December 4.",
                "Which rooms lose heat fastest overnight?",
                "Analyze thermal performance over the last three days.",
                "Evaluate furnace cycling and heating duty cycle.",
                "Assess sensor freshness and data quality."
            ]
        }
    };

    const config =
        configs[root.dataset.dashboard] || configs.weather;

    root.className = "wx-ai";

    root.innerHTML = `

        <summary>✦ AI ${config.title}</summary>

        <div class="wx-ai-description">
            ${config.description}
        </div>

        <textarea id="wxAIQuestion"
            placeholder="${config.placeholder}"></textarea>

        <div class="wx-ai-suggestions">

            ${config.suggestions.map((q, i) => `
                <button type="button" data-question="${i}">
                    ${q}
                </button>
            `).join("")}

        </div>

        <div class="wx-ai-actions">

            <button type="button"
                class="wx-ai-primary"
                id="wxAIOpen">
                Ask ChatGPT ↗
            </button>

            <button type="button" id="wxAICopy">
                Copy AI Question
            </button>

            <button type="button" id="wxAIClear">
                Clear
            </button>

        </div>

        <div class="wx-ai-status"
             id="wxAIStatus"
             role="status"></div>

        <div class="wx-ai-footer">
            Uses your ChatGPT account and GitHub connection.
            Retrieves current repository data.
            No separate API key required.
            Paste the prepared question into ChatGPT and send.
        </div>
    `;

    const question =
        document.getElementById("wxAIQuestion");

    const status =
        document.getElementById("wxAIStatus");

    function buildPrompt() {

        const q = question.value.trim();

        if (!q) return null;

        return [

            "Use the GitHub plugin to retrieve current data",
            "from my repository jwehman/superior-wx",
            "on branch main.",
            "",
            "Dashboard: " + config.title,
            "",
            "Relevant files:",
            ...config.files.map(f => "- " + f),
            "",
            "General requirements:",
            "- Retrieve the relevant files directly.",
            "- Do not rely on cached readings from earlier chats.",
            "- Use America/Denver local time.",
            "- Report data generation and observation timestamps.",
            "- Distinguish observations from forecasts.",
            "- Identify stale sensors and incomplete coverage.",
            "- Do not invent missing measurements.",
            "- Use read-only GitHub operations.",
            "",
            "Analysis requirements:",
            ...config.instructions.map(s => "- " + s),
            "",
            "My question:",
            q

        ].join("\n");
    }

    async function copyPrompt() {

        const prompt = buildPrompt();

        if (!prompt) {
            status.textContent =
                "Enter a question or choose a suggestion.";
            question.focus();
            return false;
        }

        try {

            await navigator.clipboard.writeText(prompt);

            status.textContent =
                "Question copied. Paste it into ChatGPT.";

            return true;

        } catch (error) {

            const fallback = document.createElement("textarea");

            fallback.value = prompt;

            root.appendChild(fallback);

            fallback.focus();
            fallback.select();

            status.textContent =
                "Clipboard unavailable. Copy the prepared text manually.";

            fallback.addEventListener("blur", () => {
                fallback.remove();
            }, { once: true });

            return false;
        }
    }

    root.querySelectorAll("[data-question]")
        .forEach(button => {

            button.addEventListener("click", () => {

                question.value =
                    config.suggestions[Number(button.dataset.question)];

                status.textContent = "";

            });

        });

    document.getElementById("wxAICopy")
        .addEventListener("click", copyPrompt);

    document.getElementById("wxAIClear")
        .addEventListener("click", () => {

            question.value = "";
            status.textContent = "";
            question.focus();

        });

    document.getElementById("wxAIOpen")
        .addEventListener("click", async () => {

            const copied = await copyPrompt();

            if (copied) {

                window.location.href = "https://chatgpt.com/";

            }

        });

})();

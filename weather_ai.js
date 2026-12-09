"use strict";

(function() {

    const root = document.getElementById("weatherAI");

    if (!root) return;

    const climate =
        root.dataset.dashboard === "climate";

    const suggestions = climate ? [

        "How efficiently did my house heat last night?",
        "Compare furnace performance before and after December 4.",
        "Which rooms lose heat fastest overnight?",
        "Analyze thermal performance over the last three days.",
        "Evaluate furnace cycling and heating duty cycle.",
        "Assess sensor freshness and data quality."

    ] : [

        "What is my latest backyard weather?",
        "Analyze my seven-day forecast.",
        "Are there any significant rain or snow events coming?",
        "Compare current observations with the NWS forecast.",
        "Analyze temperature trends over the past seven days.",
        "How accurate have recent NWS forecasts been?"

    ];

    root.className = "wx-ai";

    root.innerHTML = `

        <summary>
            ✦ AI ${climate ? "Home Climate" : "Weather"} Analyst
        </summary>

        <div class="wx-ai-description">
            Analyze live observations and historical data
            using your ChatGPT account and GitHub connection.
        </div>

        <textarea id="wxAIQuestion"
            placeholder="Ask a question about your ${
                climate ? "home climate" : "backyard weather"
            }..."></textarea>

        <div class="wx-ai-suggestions">

            ${suggestions.map((q,i) => `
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

        </div>

        <div class="wx-ai-status" id="wxAIStatus"></div>

        <div class="wx-ai-footer">
            ChatGPT retrieves the latest available data from
            GitHub. No API key or separate AI backend required.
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

        const context = climate
            ? [
                "home_climate.json",
                "backyard.json"
              ]
            : [
                "backyard.json",
                "operational_forecast.json",
                "forecast.json",
                "weather_events.json",
                "data.json"
              ];

        return [

            "Use the GitHub plugin to retrieve current data",
            "from my repository jwehman/superior-wx",
            "on branch main.",
            "",
            "Relevant files:",
            ...context.map(f => "- " + f),
            "",
            "Retrieve the relevant files directly.",
            "Do not rely on cached readings from earlier chats.",
            "Use America/Denver local time.",
            "Report data generation and observation timestamps.",
            "Distinguish observations from forecasts.",
            "Identify stale sensors and incomplete coverage.",
            "Do not invent missing measurements.",
            "Use read-only GitHub operations.",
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

            question.value = prompt;
            question.focus();
            question.select();

            status.textContent =
                "Clipboard unavailable. Copy the selected text manually.";

            return false;
        }
    }

    root.querySelectorAll("[data-question]")
        .forEach(button => {

            button.addEventListener("click", () => {

                question.value =
                    suggestions[Number(button.dataset.question)];

                status.textContent = "";

            });

        });

    document.getElementById("wxAICopy")
        .addEventListener("click", copyPrompt);

    document.getElementById("wxAIOpen")
        .addEventListener("click", async () => {

            const copied = await copyPrompt();

            if (copied) {

                // Same-tab navigation avoids mobile
                // popup-blocker restrictions.
                window.location.href = "https://chatgpt.com/";

            }

        });

})();

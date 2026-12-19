(function(){
    "use strict";

    const root=document.getElementById(
        "wuPeriodVerification"
    );

    if(!root)return;

    const labels={
        daypart_wind_mph:"Mean wind (mph)",
        daypart_qpf_in:"Precipitation (in)",
        daypart_pop:"Precipitation probability"
    };

    function esc(x){
        return String(x??"").replace(
            /[&<>"']/g,
            c=>({
                "&":"&amp;",
                "<":"&lt;",
                ">":"&gt;",
                '"':"&quot;",
                "'":"&#39;"
            })[c]
        );
    }

    function fmt(x){
        return typeof x==="number"
            && Number.isFinite(x)
            ?x.toFixed(3):"—";
    }

    async function refresh(){

        try{

            const response=await fetch(
                "wu_period_verification.json?t="+Date.now(),
                {cache:"no-store"}
            );

            if(!response.ok)
                throw Error("HTTP "+response.status);

            const d=await response.json();

            if(!Array.isArray(d.accuracy))
                throw Error("Invalid WU verification");

            const wasOpen=root.open;

            root.innerHTML=`
                <summary>
                    Weather Underground — Experimental Accuracy
                </summary>

                <p class="pw-note">
                    Updated ${esc(d.generated_at)}
                    · ${d.counts.standard_dayparts} standardized dayparts
                    · ${d.counts.pending_dayparts} awaiting period closure
                    · ${d.counts.verified_records} verified records
                </p>

                <p class="pw-note">
                    Experimental period matching:
                    daytime 7 AM–7 PM,
                    nighttime 7 PM–7 AM.
                    These assumed periods and wind definitions
                    require confirmation.
                    Results are excluded from calendar-day rankings.
                </p>

                ${d.accuracy.length?`
                    <div class="pw-scroll">
                    <table class="pw-table">
                        <thead>
                            <tr>
                                <th>Station</th>
                                <th>Parameter</th>
                                <th>Period</th>
                                <th>Lead</th>
                                <th>N</th>
                                <th>MAE</th>
                                <th>RMSE</th>
                                <th>Bias</th>
                                <th>Brier</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${d.accuracy.map(r=>`
                                <tr>
                                    <td>${esc(r.station)}</td>
                                    <td>${esc(labels[r.parameter])}</td>
                                    <td>${r.day_or_night==="D"?"Day":"Night"}</td>
                                    <td>D+${r.lead_days}</td>
                                    <td>${r.count}</td>
                                    <td>${fmt(r.mae)}</td>
                                    <td>${fmt(r.rmse)}</td>
                                    <td>${fmt(r.bias)}</td>
                                    <td>${fmt(r.brier_score)}</td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                    </div>
                `:`
                    <p>
                        Awaiting completed forecast periods
                        and qualified observations.
                    </p>
                `}

                <p class="pw-note">
                    Precipitation and probability verification
                    currently use XL163 only.
                    Lower Brier scores indicate better
                    probability forecasts.
                    Data provided by Weather Underground.
                </p>
            `;

            root.open=wasOpen;

        }catch(e){

            root.innerHTML=
                "<summary>Weather Underground — Experimental Accuracy</summary>"
                +"<p>Verification data unavailable.</p>";

        }
    }

    refresh();
    setInterval(refresh,600000);

})();

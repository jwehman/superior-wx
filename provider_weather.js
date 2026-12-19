(function(){
    "use strict";

    const FIELDS={
        wind_max_mph:"Maximum sustained wind",
        gust_max_mph:"Maximum wind gust",
        precipitation_in:"Precipitation accumulation"
    };

    const NAMES={
        nws:"NWS",
        gfs:"GFS",
        ecmwf:"ECMWF",
        weather_underground:"Weather Underground"
    };

    const KEY="superior-provider-weather-v1";

    const state={
        field:"gust_max_mph",
        station:"XL163",
        open:false
    };

    let data=null;

    const root=document.getElementById(
        "providerWeatherIntelligence"
    );

    if(!root)return;

    try{
        const p=JSON.parse(
            localStorage.getItem(KEY)||"{}"
        );

        if(Object.hasOwn(FIELDS,p.field))
            state.field=p.field;

        if(["XL163","KCOSUPER57"].includes(p.station))
            state.station=p.station;

        state.open=p.open===true;

    }catch(e){}

    function save(){
        try{
            localStorage.setItem(
                KEY,JSON.stringify(state)
            );
        }catch(e){}
    }

    function esc(v){
        return String(v??"").replace(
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

    function fmt(v,n=1){
        return typeof v==="number"
            && Number.isFinite(v)
            ?v.toFixed(n):"—";
    }

    function table(headers,rows){

        if(!rows.length)
            return '<p class="pw-note">No qualified records yet.</p>';

        return `
        <div class="pw-scroll">
          <table class="pw-table">
            <thead>
              <tr>
                ${headers.map(h=>`<th>${esc(h)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${rows.map(r=>`
                <tr>
                  ${r.map(v=>`<td>${esc(v)}</td>`).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>`;
    }

    function render(){

        if(!data)return;

        const field=state.field;

        const precip=field==="precipitation_in";

        const digits=precip?3:1;

        const unit=precip?"in":"mph";

        const providers=["nws","gfs","ecmwf"];

        const latest=data.latest_forecasts.filter(
            r=>r.parameter===field
        );

        const dates=[
            ...new Set(latest.map(r=>r.target_date))
        ].sort();

        const liveRows=dates.map(day=>[
            day,
            ...providers.map(p=>{
                const r=latest.find(
                    r=>r.provider===p
                    && r.target_date===day
                );

                if(!r)return "—";

                const suffix=
                    r.coverage_pct!==null
                    && r.coverage_pct<99.99
                    ?" (partial)"
                    :r.boundary_estimated
                    ?" (estimated)":"";

                return fmt(r.forecast,digits)+suffix;
            })
        ]);

        const stats=data.accuracy.filter(
            r=>r.parameter===field
            && r.station===state.station
        );

        const accuracyRows=stats.map(r=>[
            NAMES[r.provider],
            "D+"+r.lead_days,
            r.count,
            fmt(r.mae,digits),
            fmt(r.rmse,digits),
            fmt(r.bias,digits),
            r.provisional?"Provisional":"Descriptive"
        ]);

        const matched=data.matched_rankings.filter(
            r=>r.parameter===field
            && r.station===state.station
        );

        const rankingRows=matched.flatMap(r=>
            r.rankings.map(p=>[
                "D+"+r.lead_days,
                NAMES[p.provider],
                p.count,
                fmt(p.mae,digits),
                fmt(p.bias,digits),
                r.provisional?"Provisional":"Descriptive"
            ])
        );

        const eventRows=precip?stats.map(r=>[
            NAMES[r.provider],
            "D+"+r.lead_days,
            r.hits,
            r.misses,
            r.false_alarms,
            r.correct_dry,
            fmt(r.probability_of_detection_pct,1),
            fmt(r.false_alarm_ratio_pct,1)
        ]):[];

        const quality=data.observation_quality.filter(
            r=>r.parameter===field
            && r.station===state.station
        ).sort(
            (a,b)=>b.date.localeCompare(a.date)
        ).slice(0,10);

        const qualityRows=quality.map(r=>[
            r.date,
            fmt(r.value,digits),
            fmt(r.coverage_pct,1)+"%",
            fmt(r.maximum_gap_minutes,1),
            r.eligible?"Qualified":
                r.day_closed?"Excluded":"In progress"
        ]);

        let wuHtml="";

        if(data.weather_underground){

            const w=data.weather_underground;

            wuHtml=`
                <h3>Weather Underground — Forecast Periods</h3>

                <p class="pw-note">
                    These are provider-period forecasts,
                    not calendar-day maxima.
                    Numerical gust forecasts are unavailable.
                    Retrieved ${esc(w.latest_snapshot)}.
                </p>

                ${table(
                    [
                        "Date",
                        "QPF (in)",
                        "Snow (in)",
                        "Max daypart wind (mph)",
                        "Max daypart PoP (%)"
                    ],
                    w.daily.map(r=>[
                        r.target_date,
                        fmt(r.qpf_in,2),
                        fmt(r.snow_in,2),
                        fmt(r.max_daypart_wind_mph,0),
                        fmt(r.max_daypart_pop_pct,0)
                    ])
                )}

                <details>
                    <summary>Detailed daypart forecasts</summary>

                    ${table(
                        [
                            "Date",
                            "Period",
                            "Wind (mph)",
                            "Direction (°)",
                            "PoP (%)",
                            "QPF (in)"
                        ],
                        w.dayparts.map(r=>[
                            r.target_date,
                            r.daypart_name,
                            fmt(r.wind_mph,0),
                            fmt(r.wind_direction_deg,0),
                            fmt(r.pop_pct,0),
                            fmt(r.qpf_in,2)
                        ])
                    )}
                </details>

                <p class="pw-note">
                    Data provided by Weather Underground.
                    Daypart wind speeds are not equivalent
                    to daily peak sustained wind.
                </p>
            `;
        }

        root.innerHTML=`

        <summary>
            Wind &amp; Precipitation Intelligence
        </summary>

        <div class="pw-content">

            <p class="pw-note">
                Updated ${esc(data.generated_at)}
                · ${data.counts.verified_records}
                verified parameter records
            </p>

            <div class="pw-controls">

                <label>
                    Parameter
                    <select id="pwField">
                    ${Object.entries(FIELDS).map(
                        ([k,v])=>`
                            <option value="${k}"
                            ${k===field?"selected":""}>
                            ${esc(v)}
                            </option>
                        `
                    ).join("")}
                    </select>
                </label>

                <label>
                    Observation station
                    <select id="pwStation">
                        <option value="XL163"
                        ${state.station==="XL163"?"selected":""}>
                            Superior — Xcel XL163
                        </option>
                        <option value="KCOSUPER57"
                        ${state.station==="KCOSUPER57"?"selected":""}>
                            Backyard — KCOSUPER57
                        </option>
                    </select>
                </label>

            </div>

            <h3>Latest Forecast Comparison — ${esc(unit)}</h3>

            ${table(
                ["Date","NWS","GFS","ECMWF"],
                liveRows
            )}

            <p class="pw-note">
                Partial forecasts and estimated
                precipitation boundaries are excluded
                from formal verification.
            </p>

            <h3>Accuracy by Forecast Lead — ${esc(unit)}</h3>

            ${table(
                [
                    "Provider","Lead","N",
                    "MAE","RMSE","Bias","Status"
                ],
                accuracyRows
            )}

            <p class="pw-note">
                Positive bias indicates overprediction.
                Fewer than 10 samples are provisional.
            </p>

            <details>
                <summary>Matched-provider leaderboard</summary>

                ${table(
                    [
                        "Lead","Provider","N",
                        "MAE","Bias","Status"
                    ],
                    rankingRows
                )}

                <p class="pw-note">
                    Identical target dates required
                    for all three calendar-day providers.
                </p>

            </details>

            ${precip?`
                <details>
                    <summary>
                        Precipitation event detection
                    </summary>

                    ${table(
                        [
                            "Provider","Lead",
                            "Hits","Misses",
                            "False alarms","Dry hits",
                            "Detection %","False alarm %"
                        ],
                        eventRows
                    )}

                    <p class="pw-note">
                        Event threshold: 0.01 inch.
                    </p>
                </details>
            `:""}

            ${wuHtml}

            <details>
                <summary>Observation quality and coverage</summary>

                ${table(
                    [
                        "Date","Observed",
                        "Coverage","Max gap (min)",
                        "Status"
                    ],
                    qualityRows
                )}
            </details>

        </div>`;

        root.open=state.open;

        document.getElementById(
            "pwField"
        ).onchange=e=>{
            state.field=e.target.value;
            save();
            render();
        };

        document.getElementById(
            "pwStation"
        ).onchange=e=>{
            state.station=e.target.value;
            save();
            render();
        };
    }

    root.addEventListener("toggle",()=>{
        state.open=root.open;
        save();
    });

    async function refresh(){

        try{

            const r=await fetch(
                "provider_weather_verification.json?t="
                +Date.now(),
                {cache:"no-store"}
            );

            if(!r.ok)
                throw Error("HTTP "+r.status);

            const d=await r.json();

            if(!Array.isArray(d.latest_forecasts))
                throw Error("Invalid forecast product");

            data=d;

            render();

        }catch(e){

            if(!data){
                root.innerHTML=
                    "<summary>Wind &amp; Precipitation Intelligence</summary>"
                    +"<p>Data unavailable.</p>";
            }

            console.warn(
                "Provider weather intelligence:",e
            );
        }
    }

    refresh();

    setInterval(refresh,600000);

})();

// Station top card: wind rose with temperature, feels like, humidity, wind and
// gust around it, plus current conditions, pressure and trends. Used by index.html:
//   StationHero.render(element, {name, temp, rh, ws, wg, wd, wc, hi, windUnit, observed,
//     press, pressFrom, sky:{text,night,source}, trends:{temp,rh,press}})
// A trend is {change, hours, steady, text}; leave it out when there is no earlier reading.
// Temperatures in °F, wind in windUnit (mph), wd in degrees the wind blows from.
(function () {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const num = v => (v == null || !Number.isFinite(+v)) ? null : +v;
    const r0 = v => v == null ? '--' : String(Math.round(v));
    const compass = d => ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(d / 22.5) % 16];

    // Feels like: the station's own wind chill or heat index when it reports one,
    // otherwise the NWS formulas, otherwise the air temperature.
    function feelsLike(t, rh, ws, wc, hi) {
        if (t == null) return null;
        if (wc != null && wc < t - 0.5) return wc;
        if (hi != null && hi > t + 0.5) return hi;
        if (t <= 50 && ws != null && ws >= 3) {
            const v = Math.pow(ws, 0.16);
            return 35.74 + 0.6215 * t - 35.75 * v + 0.4275 * t * v;
        }
        if (t >= 80 && rh != null) {
            return -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh
                - 0.00683783 * t * t - 0.05481717 * rh * rh + 0.00122874 * t * t * rh
                + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh;
        }
        return t;
    }

    function rose(ws, wd, unit) {
        let s = '';
        for (let a = 0; a < 360; a += 10) {
            const major = a % 90 === 0, r1 = major ? 86 : 94, rad = (a - 90) * Math.PI / 180;
            s += '<line x1="' + (Math.cos(rad) * r1).toFixed(1) + '" y1="' + (Math.sin(rad) * r1).toFixed(1)
               + '" x2="' + (Math.cos(rad) * 102).toFixed(1) + '" y2="' + (Math.sin(rad) * 102).toFixed(1)
               + '" stroke="' + (major ? 'var(--sh-text)' : 'var(--sh-line)') + '" stroke-width="' + (major ? 2.5 : 1.2) + '" stroke-linecap="round"/>';
        }
        [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([l, a]) => {
            const rad = (a - 90) * Math.PI / 180;
            s += '<text x="' + (Math.cos(rad) * 70).toFixed(1) + '" y="' + (Math.sin(rad) * 70 + 5).toFixed(1)
               + '" text-anchor="middle" font-size="15" font-weight="600" fill="var(--sh-text)">' + l + '</text>';
        });
        const calm = ws == null || ws < 1;
        if (!calm && wd != null) {
            // tail where the wind comes from, arrowhead where it goes; both ends 80 from
            // the centre, so the length means nothing, only the direction
            s += '<g transform="rotate(' + wd.toFixed(0) + ')"><line x1="0" y1="-80" x2="0" y2="62" stroke="var(--sh-accent)" stroke-width="5" stroke-linecap="round"/>'
               + '<path d="M0 80 L-11 58 L11 58 Z" fill="var(--sh-accent)"/></g>';
        }
        s += '<circle r="32" fill="#4d8bc6" stroke="var(--sh-line)"/>'
           + '<text y="5" text-anchor="middle" font-size="22" font-weight="600" fill="var(--sh-text)">' + (ws == null ? '--' : calm ? 'CALM' : r0(ws)) + '</text>'
           + '<text y="20" text-anchor="middle" font-size="10" fill="var(--sh-muted)">' + (calm ? '' : esc(unit + (wd != null ? ' ' + compass(wd) : ''))) + '</text>';
        return '<svg viewBox="-110 -110 220 220" role="img" aria-label="Wind ' + (calm ? 'calm' : r0(ws) + ' ' + esc(unit) + (wd != null ? ' from ' + compass(wd) : '')) + '">' + s + '</svg>';
    }

    // Small weather picture for a condition phrase such as "Light Snow".
    function skyIcon(text, night) {
        const d = String(text).toLowerCase();
        const sun = '<circle cx="24" cy="24" r="10" fill="#ffd45a"/><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4" stroke="#ffd45a" stroke-width="2.5" stroke-linecap="round"/>';
        const moon = '<path d="M31 5A19 19 0 1 0 43 32A17 17 0 0 1 31 5" fill="#f3eac1"/>';
        const cloud = '<path d="M12 33C2 33 2 20 12 19C12 5 32 5 35 18C48 16 51 33 39 33Z" fill="#f1f5f9"/>';
        const orb = night ? moon : sun;
        let b = cloud;
        if (/thunder/.test(d)) b += '<path d="M25 30L17 42H25L21 49L36 35H27L31 30Z" fill="#ffdc57"/>';
        else if (/snow|flurr|ice|sleet|pellet|wintry/.test(d)) b += '<g fill="#fff"><circle cx="15" cy="39" r="2.4"/><circle cx="24" cy="44" r="2.4"/><circle cx="34" cy="39" r="2.4"/></g>';
        else if (/rain|shower|drizzle/.test(d)) b += '<path d="M16 38l-3 6M26 38l-3 6M36 38l-3 6" stroke="#c9f0ff" stroke-width="3" stroke-linecap="round"/>';
        else if (/fog|mist|haze|smoke|dust/.test(d)) b += '<path d="M7 38H41M12 44H36" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>';
        else if (/partly|a few|mostly sunny|mostly clear|scattered/.test(d)) b = '<g transform="translate(-5,-7) scale(.8)">' + orb + '</g><g transform="translate(7,9) scale(.85)">' + cloud + '</g>';
        else if (/cloud|overcast/.test(d)) b = cloud;
        else if (/sun|clear|fair/.test(d)) b = orb;
        else if (/wind|breez/.test(d)) b = '<path d="M5 18H31C39 18 39 7 31 8M5 26H40C48 26 47 37 39 35M5 34H27C34 34 33 44 26 42" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
        else return '';
        return '<svg viewBox="0 0 50 50" aria-hidden="true">' + b + '</svg>';
    }

    function arrow(t) {
        if (!t) return '';
        const turn = t.steady ? 90 : t.change > 0 ? 0 : 180, word = t.steady ? 'steady' : t.change > 0 ? 'rising' : 'falling';
        return '<svg class="sh-arrow" viewBox="0 0 20 20" role="img" aria-label="' + word + '"><path transform="rotate(' + turn + ' 10 10)" d="M10 17V4M4.5 9.5L10 4l5.5 5.5" fill="none" stroke="var(--sh-accent)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    const trendText = t => t ? '<div class="sh-t">' + esc(t.text) + '</div>' : '';

    function render(el, o) {
        if (!el) return;
        const t = num(o.temp), rh = num(o.rh), ws = num(o.ws), wg = num(o.wg), wd = num(o.wd);
        const unit = o.windUnit || 'mph', tr = o.trends || {}, press = num(o.press);
        const feels = feelsLike(t, rh, ws, num(o.wc), num(o.hi));
        const stat = (cls, k, v, u, extra, trend) =>
            '<div class="sh-stat ' + cls + '"><div class="sh-k">' + k + '</div><div class="sh-v' + (extra ? ' ' + extra : '') + '">'
            + v + (u && v !== '--' ? '<small>' + u + '</small>' : '') + arrow(trend) + '</div>' + trendText(trend) + '</div>';
        el.innerHTML =
            '<div class="sh-head"><div class="sh-name">' + esc(o.name || '') + '</div>'
            + (o.sky ? '<div class="sh-sky">' + skyIcon(o.sky.text, o.sky.night) + '<span>' + esc(o.sky.text) + '</span></div>' : '')
            + '<div class="sh-temp">' + r0(t) + '°' + arrow(tr.temp) + '</div>' + trendText(tr.temp) + '</div>'
            + stat('tl', 'Feels like', r0(feels) + (feels == null ? '' : '°'), '')
            + stat('tr', 'Humidity', r0(rh), '%', '', tr.rh)
            + '<div class="sh-rose">' + rose(ws, wd, unit) + '</div>'
            + stat('bl', 'Wind', ws == null ? '--' : (ws < 1 ? 'Calm' : r0(ws)), ws != null && ws >= 1 ? ' ' + esc(unit) : '')
            + stat('br', 'Gust', r0(wg), wg == null ? '' : ' ' + esc(unit), 'gust')
            + (press == null ? '' : '<div class="sh-press"><span class="sh-k">Pressure' + (o.pressFrom ? ' (' + esc(o.pressFrom) + ')' : '') + '</span>'
                + '<div class="sh-v">' + press.toFixed(2) + '<small> inHg</small>' + arrow(tr.press) + '</div>' + trendText(tr.press) + '</div>')
            + '<div class="sh-foot">' + esc([wd != null && ws != null && ws >= 1 ? 'From ' + compass(wd) + ' (' + Math.round(wd) + '°)' : '', o.observed || '', o.sky ? 'Conditions: ' + o.sky.source : ''].filter(Boolean).join(' · ')) + '</div>';
    }

    window.StationHero = { render, feelsLike };
})();

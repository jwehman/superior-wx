// Station top card: wind rose with temperature, feels like, humidity, wind and
// gust around it. Used by index.html, eldorado.html and backyard.html:
//   StationHero.render(element, {name, temp, rh, ws, wg, wd, wc, hi, windUnit, observed})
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

    function render(el, o) {
        if (!el) return;
        const t = num(o.temp), rh = num(o.rh), ws = num(o.ws), wg = num(o.wg), wd = num(o.wd);
        const unit = o.windUnit || 'mph';
        const feels = feelsLike(t, rh, ws, num(o.wc), num(o.hi));
        const stat = (cls, k, v, u, extra) =>
            '<div class="sh-stat ' + cls + '"><div class="sh-k">' + k + '</div><div class="sh-v' + (extra ? ' ' + extra : '') + '">'
            + v + (u && v !== '--' ? '<small>' + u + '</small>' : '') + '</div></div>';
        el.innerHTML =
            '<div class="sh-head"><div class="sh-name">' + esc(o.name || '') + '</div>'
            + '<div class="sh-temp">' + r0(t) + '°</div></div>'
            + stat('tl', 'Feels like', r0(feels) + (feels == null ? '' : '°'), '')
            + stat('tr', 'Humidity', r0(rh), '%')
            + '<div class="sh-rose">' + rose(ws, wd, unit) + '</div>'
            + stat('bl', 'Wind', ws == null ? '--' : (ws < 1 ? 'Calm' : r0(ws)), ws != null && ws >= 1 ? ' ' + esc(unit) : '')
            + stat('br', 'Gust', r0(wg), wg == null ? '' : ' ' + esc(unit), 'gust')
            + '<div class="sh-foot">' + esc([wd != null && ws != null && ws >= 1 ? 'From ' + compass(wd) + ' (' + Math.round(wd) + '°)' : '', o.observed || ''].filter(Boolean).join(' · ')) + '</div>';
    }

    window.StationHero = { render, feelsLike };
})();

/* Falling snow on the home page, Christmas Eve and Christmas Day only.
 *
 * Decorative and deliberately cheap: one canvas, one requestAnimationFrame
 * loop, no library.  It sits behind nothing and blocks nothing - the canvas is
 * pointer-events: none, so every link and button under it still works.
 *
 * Loaded from a file rather than inlined so it survives a
 * Content-Security-Policy.  Home page only; the player pages are left alone
 * deliberately, since nobody wants their waveform competing with weather.
 */
(function () {
    'use strict';

    // --- when ------------------------------------------------------------
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const isChristmas = month === 12 && (day === 24 || day === 25);
    if (! isChristmas) return;

    // Someone who asked for less motion should not be given falling snow.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // --- canvas ----------------------------------------------------------
    const canvas = document.createElement('canvas');
    canvas.id = 'snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;' +
                           'pointer-events:none;z-index:9998;';
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;
    let flakes = [];

    // Enough to read as snow, not so many it looks like static.  Scaled to the
    // viewport so a phone does not get the same count as a desktop.
    function flakeCount() {
        return Math.round(Math.min(110, Math.max(28, (window.innerWidth * window.innerHeight) / 18000)));
    }

    function makeFlake(spawnAnywhere) {
        return {
            x: Math.random() * width,
            y: spawnAnywhere ? Math.random() * height : -10,
            r: 0.8 + Math.random() * 2.6,          // radius
            speed: 0.25 + Math.random() * 0.9,     // fall rate
            drift: -0.35 + Math.random() * 0.7,    // sideways wander
            phase: Math.random() * Math.PI * 2,    // sway offset
            sway: 0.2 + Math.random() * 0.7,
            alpha: 0.35 + Math.random() * 0.5
        };
    }

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const want = flakeCount();
        if (flakes.length === 0) {
            for (let i = 0; i < want; i++) flakes.push(makeFlake(true));
        } else if (want > flakes.length) {
            while (flakes.length < want) flakes.push(makeFlake(true));
        } else {
            flakes.length = want;
        }
    }

    // --- theme -----------------------------------------------------------
    /* White snow vanishes on the light theme, so the flakes take their colour
     * from the current one.  Read the same two ways as portrait.js: newer
     * builds carry the theme in the dark stylesheet's media attribute, this one
     * swaps that stylesheet's href. */
    function isDarkTheme() {
        const sheet = document.getElementById('darkmode-stylesheet');
        if (! sheet) return true;
        if (sheet.media) return window.matchMedia(sheet.media).matches;
        return !! sheet.getAttribute('href');
    }

    let flakeColour = '255,255,255';
    function refreshColour() {
        // A soft blue-grey reads as snow against a pale background; plain white
        // would be invisible there.
        flakeColour = isDarkTheme() ? '255,255,255' : '150,170,200';
    }
    refreshColour();
    document.addEventListener('themechange', refreshColour);

    // --- loop ------------------------------------------------------------
    let running = true;
    let frame = 0;
    let lastTime = 0;

    function draw(time) {
        if (! running) return;

        // Normalise to 60fps so a 144Hz screen does not get a blizzard.
        const delta = lastTime ? Math.min((time - lastTime) / 16.667, 3) : 1;
        lastTime = time;

        // The toggle on this build fires no event, so re-read periodically
        // rather than every frame.
        if (++frame % 30 === 0) refreshColour();

        ctx.clearRect(0, 0, width, height);

        for (const f of flakes) {
            f.y += f.speed * delta;
            f.phase += 0.01 * delta;
            f.x += (f.drift + Math.sin(f.phase) * f.sway) * delta;

            // Wrap rather than respawn, so the field stays evenly populated.
            if (f.y - f.r > height) {
                f.y = -f.r;
                f.x = Math.random() * width;
            }
            if (f.x < -10) f.x = width + 10;
            else if (f.x > width + 10) f.x = -10;

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + flakeColour + ',' + f.alpha + ')';
            ctx.fill();
        }

        window.requestAnimationFrame(draw);
    }

    // Nothing to animate for a tab nobody is looking at.
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            running = false;
        } else if (! running) {
            running = true;
            lastTime = 0;
            window.requestAnimationFrame(draw);
        }
    });

    function start() {
        document.body.appendChild(canvas);
        resize();
        window.addEventListener('resize', resize);
        window.requestAnimationFrame(draw);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();

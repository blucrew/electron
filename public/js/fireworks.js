/* Fireworks on the home page, New Year's Eve into the small hours.
 *
 * Decorative and deliberately cheap: one canvas, one requestAnimationFrame
 * loop, no library.  Same shape as snow.js, which it never runs alongside.
 *
 * It blocks nothing.  The canvas is pointer-events: none, so every link,
 * button and field under it takes clicks and taps as usual, and this file
 * registers no pointer or key listener of any kind - nothing here can swallow
 * a keystroke, move focus, or sit in front of the Ko-fi widget.
 *
 * The frame is cleared each time rather than washed with translucent black.
 * The usual trails trick would darken the whole page under the canvas, this
 * being an overlay over real content and not a night sky.  So each spark
 * carries its own short trail - the last few places it has been, drawn fading
 * behind a bright head.  Without that a spark is one three-pixel segment per
 * frame, which is to say nothing at all.
 *
 * Loaded from a file rather than inlined so it survives a
 * Content-Security-Policy.  Home page only; the player pages are left alone
 * deliberately, since nobody wants their waveform competing with the sky.
 */
(function () {
    'use strict';

    // --- when ------------------------------------------------------------
    // "Tonight" rather than "the 31st": the display carries on through midnight
    // and stops in the morning, so it does not greet anyone on New Year's Day.
    const MORNING_AFTER_HOUR = 6;
    const now = new Date();
    const isNye = now.getMonth() + 1 === 12 && now.getDate() === 31;
    const isSmallHours = now.getMonth() + 1 === 1 && now.getDate() === 1
        && now.getHours() < MORNING_AFTER_HOUR;
    if (!isNye && !isSmallHours) return;

    // Someone who asked for less motion should not be given explosions.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // --- canvas ----------------------------------------------------------
    const canvas = document.createElement('canvas');
    canvas.id = 'fireworks-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;'
        + 'pointer-events:none;z-index:9998;';
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;

    const rockets = [];
    const sparks = [];

    /* Per 60fps frame.  The rocket is pulled down harder than its sparks: it
     * reaches the top of its climb in under two seconds, so the sky keeps
     * moving, while the embers hang long enough to be looked at. */
    const ROCKET_GRAVITY = 0.12;
    const SPARK_GRAVITY = 0.04;
    const DRAG = 0.985;
    const HUES = [0, 20, 45, 120, 170, 200, 280, 320]; // red through gold, green, blue, violet

    // How many past positions each one drags behind it
    const SPARK_TRAIL = 5;
    const ROCKET_TRAIL = 10;

    // Scaled to the viewport, so a phone is not asked to draw a desktop show
    function burstSize() {
        return Math.round(Math.min(70, Math.max(28, (window.innerWidth * window.innerHeight) / 26000)));
    }
    function maxRockets() {
        const finale = Math.abs(minutesFromMidnight()) <= 3;
        if (window.innerWidth < 700) return finale ? 4 : 2;
        return finale ? 7 : 4;
    }

    /* Roughly five bursts in the air at once.  Launching runs off the wall
     * clock while an ember ages by frames, so anything that throttles
     * requestAnimationFrame without hiding the tab - an occluded window, a
     * laptop on battery saver - would otherwise let embers pile up faster than
     * they burn out, each slow frame making the next one slower. */
    function sparkBudget() {
        return burstSize() * 5;
    }

    /* Trails are flat [x, y, x, y, ...], newest pair first: shifting two numbers
     * through a short array beats allocating a point object sixty times a second
     * for every ember on screen. */
    function pushTrail(trail, x, y, max) {
        trail.unshift(x, y);
        if (trail.length > max * 2) trail.length = max * 2;
    }

    function strokeTrail(trail, hue, light, alpha, weight) {
        const points = trail.length / 2;
        for (let i = 0; i + 3 < trail.length; i += 2) {
            // 1 at the head, tailing off to nothing at the far end
            const fade = 1 - (i / 2) / points;
            ctx.strokeStyle = `hsla(${hue},100%,${light}%,${(alpha * fade).toFixed(3)})`;
            ctx.lineWidth = weight * (0.35 + 0.65 * fade);
            ctx.beginPath();
            ctx.moveTo(trail[i], trail[i + 1]);
            ctx.lineTo(trail[i + 2], trail[i + 3]);
            ctx.stroke();
        }
    }

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // --- theme -----------------------------------------------------------
    /* Bright sparks wash out on a pale background, so they darken for the light
     * theme. Read as portrait.js reads it: from the dark stylesheet's media. */
    function isDarkTheme() {
        const sheet = document.getElementById('darkmode-stylesheet');
        if (!sheet) return true;
        return sheet.media ? window.matchMedia(sheet.media).matches : true;
    }

    let lightness = 62;
    function refreshTheme() {
        lightness = isDarkTheme() ? 62 : 44;
    }
    refreshTheme();
    document.addEventListener('themechange', refreshTheme);

    // --- the show --------------------------------------------------------
    function launch() {
        if (rockets.length >= maxRockets() || sparks.length >= sparkBudget()) return;
        // Apex somewhere in the upper half, and the speed that just reaches it
        const apex = height * (0.12 + Math.random() * 0.33);
        const x = width * (0.1 + Math.random() * 0.8);
        rockets.push({
            x,
            y: height + 8,
            trail: [x, height + 8],
            vx: -0.35 + Math.random() * 0.7,
            vy: -Math.sqrt(2 * ROCKET_GRAVITY * Math.max(40, height - apex)),
            hue: HUES[Math.floor(Math.random() * HUES.length)],
        });
    }

    function explode(rocket) {
        const count = burstSize();
        // A ring reads as a classic shell; a spray as a softer one. Both, for variety.
        const ring = Math.random() < 0.55;
        const power = 2.2 + Math.random() * 2.6;
        // Most shells are one colour, some are two
        const hueB = Math.random() < 0.3
            ? HUES[Math.floor(Math.random() * HUES.length)]
            : rocket.hue;

        for (let i = 0; i < count; i++) {
            const angle = ring
                ? (i / count) * Math.PI * 2 + Math.random() * 0.08
                : Math.random() * Math.PI * 2;
            const speed = ring
                ? power * (0.85 + Math.random() * 0.3)
                : power * Math.random();
            sparks.push({
                x: rocket.x,
                y: rocket.y,
                trail: [rocket.x, rocket.y],
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0,
                span: 55 + Math.random() * 45,
                hue: i % 2 === 0 ? rocket.hue : hueB,
                size: 1.2 + Math.random() * 1.3,
            });
        }
    }

    // Heavier either side of midnight, which is rather the point of the night
    function minutesFromMidnight() {
        const d = new Date();
        const mins = d.getHours() * 60 + d.getMinutes();
        // On the 31st, count up to zero; after midnight, count away from it
        return d.getMonth() + 1 === 12 && d.getDate() === 31 ? mins - 24 * 60 : mins;
    }

    let nextLaunch = 0;
    function scheduleLaunch(time) {
        const finale = Math.abs(minutesFromMidnight()) <= 3;
        nextLaunch = time + (finale ? 110 + Math.random() * 190 : 450 + Math.random() * 850);
    }

    // --- loop ------------------------------------------------------------
    let running = true;
    let frame = 0;
    let lastTime = 0;

    function draw(time) {
        if (!running) return;

        // Normalise to 60fps so a 144Hz screen does not get double the show
        const delta = lastTime ? Math.min((time - lastTime) / 16.667, 3) : 1;
        lastTime = time;

        if (++frame % 45 === 0) refreshTheme();

        if (time >= nextLaunch) {
            launch();
            scheduleLaunch(time);
        }

        // The oldest embers go first if the budget is overrun anyway: a shell
        // already in the air can carry the count past it in one go.
        const overBudget = sparks.length - sparkBudget();
        if (overBudget > 0) sparks.splice(0, overBudget);

        ctx.clearRect(0, 0, width, height);
        ctx.lineCap = 'round';

        for (let i = rockets.length - 1; i >= 0; i--) {
            const r = rockets[i];
            r.vy += ROCKET_GRAVITY * delta;
            r.x += r.vx * delta;
            r.y += r.vy * delta;
            pushTrail(r.trail, r.x, r.y, ROCKET_TRAIL);

            strokeTrail(r.trail, r.hue, lightness + 12, 0.95, 2.4);

            // At the top of its climb, or if it somehow leaves the view
            if (r.vy >= 0 || r.y < -20) {
                explode(r);
                rockets.splice(i, 1);
            }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life += delta;
            if (s.life >= s.span) {
                sparks.splice(i, 1);
                continue;
            }
            s.vx *= DRAG;
            s.vy = s.vy * DRAG + SPARK_GRAVITY * delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            pushTrail(s.trail, s.x, s.y, SPARK_TRAIL);

            // Fade out over the back half of the life, with a little flicker
            const left = 1 - s.life / s.span;
            const alpha = Math.min(1, left * 1.8) * (0.75 + Math.random() * 0.25);
            strokeTrail(s.trail, s.hue, lightness, alpha, s.size);

            // A brighter head, so an ember reads as a point of light and not a dash
            ctx.fillStyle = `hsla(${s.hue},100%,${lightness + 18}%,${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * 0.75, 0, Math.PI * 2);
            ctx.fill();
        }

        window.requestAnimationFrame(draw);
    }

    // Nothing to animate for a tab nobody is looking at
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            running = false;
        } else if (!running) {
            running = true;
            lastTime = 0;
            window.requestAnimationFrame(draw);
        }
    });

    function start() {
        document.body.appendChild(canvas);
        resize();
        window.addEventListener('resize', resize);
        scheduleLaunch(window.performance.now());
        window.requestAnimationFrame(draw);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();

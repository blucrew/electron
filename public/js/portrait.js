/* Holiday portrait in the home page footer.
 *
 * Swaps Sir Thorn's portrait for a seasonal one on a handful of dates, in the
 * light or dark variant to match the current theme.
 *
 * Lives in a file rather than inline in footnotes.html so that it keeps working
 * once upstream's Content-Security-Policy lands, which blocks inline scripts
 * and inline event handlers (the img's old onerror came in here with it).
 */

const DARK_PORTRAITS = {
    VALENTINE: 'Sir_Thorn_portrait_DARK_VALENTINE.png',
    STPADDYS: 'Sir_Thorn_portrait_DARK_STPADDYS.png',
    EASTER: 'Sir_Thorn_portrait_DARK_EASTER.png',
    JULY4: 'Sir_Thorn_portrait_DARK_JULY4.png',
    BIRTHDAY: 'Sir_Thorn_portrait_DARK_BIRTHDAY.png',
    HALLOWEEN: 'Sir_Thorn_portrait_DARK_Halloween.png',
    XMAS: 'Sir_Thorn_portrait_DARK_XMAS.png',
    NYE: 'Sir_Thorn_portrait_DARK_NYE.png',
    DEFAULT: 'Sir_Thorn_portrait.png',
};
const LIGHT_PORTRAITS = {
    VALENTINE: 'Sir_Thorn_portrait_LIGHT_VALENTINE.png',
    STPADDYS: 'Sir_Thorn_portrait_LIGHT_STPADDYS.png',
    EASTER: 'Sir_Thorn_portrait_LIGHT_EASTER.png',
    JULY4: 'Sir_Thorn_portrait_LIGHT_JULY4.png',
    BIRTHDAY: 'Sir_Thorn_portrait_LIGHT_BIRTHDAY.png',
    HALLOWEEN: 'Sir_Thorn_portrait_LIGHT_HALLOWEEN.png',
    XMAS: 'Sir_Thorn_portrait_LIGHT_XMAS.png',
    NYE: 'Sir_Thorn_portrait_LIGHT_NYE.png',
    DEFAULT: 'Sir_Thorn_portrait_LIGHT.png',
};
const EASTER_DATES = ['4-5', '3-28', '4-16', '4-1', '4-21', '4-13']; // 2026-2031

function getHoliday() {
    const now = new Date();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const key = `${m}-${d}`;
    if (EASTER_DATES.includes(key)) return 'EASTER';
    if (m === 2 && d === 14) return 'VALENTINE';
    if (m === 3 && d === 17) return 'STPADDYS';
    if (m === 7 && d === 4) return 'JULY4';
    if (m === 9 && d === 4) return 'BIRTHDAY';
    if (m === 10 && d === 31) return 'HALLOWEEN';
    if (m === 12 && d === 25) return 'XMAS';
    if (m === 12 && d === 31) return 'NYE';
    return 'DEFAULT';
}

/* The theme lives in the dark stylesheet's media attribute, which themes.js sets.
 * themes.js is an ES module, so nothing of it is reachable here by name. */
function isDarkTheme() {
    const sheet = document.getElementById('darkmode-stylesheet');
    return sheet && sheet.media ? window.matchMedia(sheet.media).matches : false;
}

function updatePortrait() {
    const img = document.getElementById('portrait-img');
    if (!img) return;
    const holiday = getHoliday();
    img.src = `/${isDarkTheme() ? DARK_PORTRAITS[holiday] : LIGHT_PORTRAITS[holiday]}`;
}

function hidePortraitOnError() {
    const img = document.getElementById('portrait-img');
    if (!img) return;

    // An alt-text box where a portrait should be looks worse than no portrait.
    function hide() {
        if (img.parentElement) img.parentElement.style.display = 'none';
    }
    img.addEventListener('error', hide);

    // The old inline onerror was attached while the page parsed, so it caught a
    // failure that happened before this point.  A listener added at
    // DOMContentLoaded would miss it, so check for one that already happened.
    if (img.complete && img.naturalWidth === 0) hide();
}

document.addEventListener('DOMContentLoaded', () => {
    hidePortraitOnError();
    updatePortrait();
});

// themes.js fires this whenever the theme changes, by the toggle or the system's own
document.addEventListener('themechange', updatePortrait);

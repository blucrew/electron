/* Dismissable Ko-fi prompt in the player page footer.
 *
 * sessionStorage, not localStorage, on purpose: hiding it should last the rest
 * of the visit - across reloads in this tab - and then be forgotten once the
 * tab closes.  localStorage would hide it forever with no way to bring it back
 * short of clearing site data.
 *
 * Loaded from a file rather than inlined in player.ejs so that it keeps working
 * once upstream's Content-Security-Policy lands, which blocks inline scripts.
 */
(function () {
    'use strict';

    var KEY = 'kofiFooterHidden';
    var box = document.getElementById('kofi-footer');
    var hideButton = document.getElementById('kofi-footer-hide');
    if (! box || ! hideButton) return;

    // Storage can throw outright in private modes or with cookies blocked - the
    // prompt showing is a better failure than a broken page.
    try {
        if (sessionStorage.getItem(KEY) === '1') box.style.display = 'none';
    } catch (e) { /* leave it showing */ }

    hideButton.addEventListener('click', function () {
        box.style.display = 'none';
        try {
            sessionStorage.setItem(KEY, '1');
        } catch (e) { /* nothing to persist to - hidden for this page view only */ }
    });
})();

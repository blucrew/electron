$(document).ready(function () {
    const trafficLight = document.querySelector('#traffic-light');

    /* Playlist sessions render no traffic light - there is no driver to tell
     * anything to - so this element is absent there even though the feature is
     * on.  Without this guard the null dereference below throws inside jQuery's
     * ready queue, which abandons the queue: every ready handler registered
     * after this file silently never runs. */
    if (! trafficLight) return;

    const buttons = trafficLight.querySelectorAll('button');

    buttons.forEach(button => {
        button.addEventListener('click', () => {
            buttons.forEach(otherButton => {
                if (otherButton !== button) {
                    otherButton.classList.remove('active');
                }
            });
            button.classList.add('active');
            $(window).trigger('traffic-light');
        });
    });
});

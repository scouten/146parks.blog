// Swaps what the banner at the top of the page shows as the reader scrolls (sass/_banner.scss): a park page opens on
// the site's logo, which gives way to the park's number and name; the home page opens on its own large logo, and the
// banner's appears once that one has scrolled out of sight.
(() => {
    const START = 20;  // How far down, in pixels, counts as having started to scroll.

    function update() {
        const header = document.getElementById('header');
        const logo = document.querySelector('.logo');
        const hasPark = !!header.querySelector('.banner-park');

        header.classList.toggle('show-park', hasPark && window.scrollY > START);

        header.classList.toggle(
            'show-site',
            !!logo && logo.getBoundingClientRect().bottom < header.offsetHeight
        );
    }

    document.addEventListener('DOMContentLoaded', update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
})();

// Swaps what the banner at the top of the page shows as the reader scrolls (sass/_banner.scss): a park page opens on
// the site's logo, which gives way to the park's number and name; the home page opens on its own large logo, and the
// banner's appears once that one has scrolled out of sight. In the photo-forward layout (static/split-page.js), a park
// page opens on a large title, and the banner's waits until that one has gone.
(() => {
    const START = 20;  // How far down, in pixels, counts as having started to scroll.

    function update() {
        const header = document.getElementById('header');
        const logo = document.querySelector('.logo');
        const site = header.querySelector('.banner-site');
        const park = header.querySelector('.banner-park');
        const bigTitle = document.querySelector('.es-split .split-hero .title-assembly');

        const started = bigTitle
            ? bigTitle.getBoundingClientRect().bottom < header.offsetHeight
            : window.scrollY > START;

        const showPark = !!park && started;
        const logoGone = !!logo && logo.getBoundingClientRect().bottom < header.offsetHeight;
        header.classList.toggle('show-park', showPark);
        header.classList.toggle('show-site', logoGone);

        // The one that doesn't show is still there, only transparent, so it's put out of reach.
        site.inert = showPark || (!!logo && !logoGone);
        if (park) park.inert = !showPark;
    }

    document.addEventListener('DOMContentLoaded', update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('scrollend', update);
    window.addEventListener('resize', update);
    window.addEventListener('pageshow', update);
})();

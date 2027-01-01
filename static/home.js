// The home page's opening on a wide screen (templates/parks-list.html, sass/home.scss): the covers of the latest parks
// take turns filling the window, and the caption at the corner follows them to say which park each is. Narrower screens
// get the regular list, and fetch none of these photos.
(() => {
  const SHOW_FOR = 7000;  // How long each photo stays before the next fades in, in ms.
  const WIDE = matchMedia('(min-width: 1000px)');  // As in home.scss.
  const REDUCE_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

  const root = document.documentElement;
  const hero = document.querySelector('.home-hero');
  const slides = [...hero.querySelectorAll('.home-slide')];
  const caption = hero.querySelector('.home-hero-caption');
  let shown = 0;
  let inView = true;

  function load(i) {
    const img = slides[i % slides.length].querySelector('img');
    if (img.hasAttribute('src')) return img;
    img.srcset = img.dataset.srcset;
    img.src = img.dataset.src;
    return img;
  }

  function setCaption({ url, seq, title, designator }) {
    caption.href = url;
    caption.querySelector('.sequence').textContent = seq;
    caption.querySelector('.name').textContent = title;
    caption.querySelector('.designator').textContent = designator;
  }

  function next() {
    if (!WIDE.matches || !inView || document.hidden || REDUCE_MOTION.matches) return;
    const i = (shown + 1) % slides.length;
    const img = load(i);
    if (!img.complete || !img.naturalWidth) return;  // It's still on its way, so it waits for the next turn.

    slides[shown].classList.remove('is-shown');
    slides[i].classList.add('is-shown');
    shown = i;
    load(i + 1);

    // The caption fades out, and back in with the new park's name.
    caption.classList.add('is-changing');

    setTimeout(() => {
      setCaption(slides[i].dataset);
      caption.classList.remove('is-changing');
    }, 600);
  }

  function start() {
    if (!WIDE.matches) return;
    load(0);
    if (!REDUCE_MOTION.matches) load(1);
  }

  start();
  WIDE.addEventListener('change', start);
  if (slides.length > 1) setInterval(next, SHOW_FOR);

  // The corner map and the "follow along" prompt wait until most of the opening has scrolled away. The prompt places
  // itself above the map as the page scrolls, so it gets one more scroll event once the map is there to clear.
  new IntersectionObserver(entries => {
    const ratio = entries[entries.length - 1].intersectionRatio;
    inView = ratio > 0;
    const atHero = ratio > .35;
    if (atHero === root.classList.contains('home-at-hero')) return;
    root.classList.toggle('home-at-hero', atHero);
    dispatchEvent(new Event('scroll'));
  }, { threshold: [0, .35, .4] }).observe(hero);

  // The button opens the corner map's full-screen view.
  hero.querySelector('.home-map-button').addEventListener('click', () => {
    document.getElementById('es-track-expand').click();
  });
})();

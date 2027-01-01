// The photo-forward layout of a park's page (templates/parks-page.html, sass/split.scss), adapted from
// ericscouten.travel's split-page.js.
//
// On a wide screen (a laptop, or a larger iPad held sideways), the page opens on its photos in turn, filling the
// window, with the park's number, name, and summary over them. Below that, the photos and videos hold still on a stage
// that fills the window while the text scrolls past down its right side. Narrower screens, and browsers without
// JavaScript, get the regular page unchanged.
//
// The story is read as a run of scenes. A scene is one photo or video together with the text that leads up to it, since
// a page's text usually introduces the photo that follows. The stage shows a scene's photo from the moment the first
// line of its text reaches the reading line. Text after the last photo stays with that photo.
//
// The text stays in the page's own `#es-content`, which the track map reads, and each photo keeps its place in it (with
// its alt text, for screen readers), though only the stage's copy is seen. Pages that still use the Google map have no
// corner map, and read the same without it.
//
// This runs as soon as the content is parsed, so the page never draws in its narrow layout first. Videos move to the
// stage only once the deferred scripts have run: the track map finds each one by its place in the text when it loads.
(() => {
  'use strict';

  const WIDE = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 5/4)');
  const REDUCE_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

  // These are fractions of the window's height, measured down from its top.
  const READING_LINE = 0.85;  // Text crossing this line brings its photo onto the stage.
  const OPENING_LINE = 0.6;  // The opening gives way to the first photo once its foot is this far up.
  const GO_TO_LINE = 0.35;  // A dot brings its photo's text up to here.

  // These are distances to scroll, as fractions of the window's height.
  const MIN_SCENE = 0.7;  // The least that each photo stays on the stage for.
  const TEXT_LINGER = 0.45;  // How far a photo's text scrolls up, at least, before a photo with no text takes over.
  const LAST_LINGER = 0.6;  // How long the last photo has the window before the link to the next park comes up.

  const SLIDE_TIME = 6000;  // How long each of the opening's photos shows, in ms.

  const root = document.documentElement;
  const content = document.getElementById('es-content');
  const stage = document.getElementById('split-stage');
  const page = content && content.closest('.page');
  const titleBox = page && page.querySelector(':scope > .title-assembly');
  if (!stage || !titleBox || content.parentNode !== page) return;

  const cover = document.currentScript.dataset.cover;
  const isOn = () => root.classList.contains('es-split');
  const scrollBehavior = () => REDUCE_MOTION.matches ? 'auto' : 'smooth';

  function make(tag, className, parent) {
    const el = document.createElement(tag);
    el.className = className;
    if (parent) parent.append(el);
    return el;
  }

  // ------------------------------------------------------------ the summary, and the scenes after it
  const isMedia = el => el.matches('.es_image, .es_video');
  const isDrawn = el => !el.matches('script, style, link, template');
  const isText = el => isDrawn(el) && el.textContent.trim() !== '';

  // The story's text ends with a line that leads on down the page (see `linkOnward`).
  const closing = make('p', 'split-onward', content);

  closing.innerHTML = '<a href="#map">Park map&nbsp;↓</a><span aria-hidden="true"> · </span>' +
    '<a href="#comments">Comments&nbsp;↓</a>';

  // The summary is everything down to the `<!-- more -->` marker. Its text goes to the opening. A few pages have a
  // photo in there too, which leads off the story instead.
  const children = [...content.children];
  const more = content.querySelector('#continue-reading');
  const summaryEnd = more ? children.findIndex(el => el.contains(more)) + 1 : 0;
  const summaryAll = children.slice(0, summaryEnd);
  const summaryText = summaryAll.filter(el => isDrawn(el) && !isMedia(el));
  const body = summaryAll.filter(isMedia).concat(children.slice(summaryEnd).filter(isDrawn));

  // A photo's frame shows a copy of the page's own image, with the same sources and sizes, so the browser draws it from
  // the file it already fetched. A blurred copy of the smallest size fills the stage around it.
  function addBackdrop(frame, src) {
    if (!src) return;
    const back = make('img', 'split-backdrop', frame);
    back.alt = '';
    back.decoding = 'async';
    back.src = src;
  }

  function photoFrame(img) {
    const frame = make('figure', 'split-frame is-photo');
    frame.setAttribute('aria-hidden', 'true');
    addBackdrop(frame, (img.getAttribute('srcset') || '').trim().split(/[\s,]+/)[0] || img.src);

    const photo = img.cloneNode(false);
    photo.className = 'split-photo';
    photo.alt = '';
    photo.decoding = 'async';
    frame.append(photo);
    return frame;
  }

  function videoFrame(video) {
    const frame = make('figure', 'split-frame is-video');
    addBackdrop(frame, video.getAttribute('poster'));
    return frame;
  }

  const scenes = [];
  let pending = [];  // The text since the last photo: the next scene's, or the last scene's if no photo follows.

  for (const el of body) {
    const img = el.matches('.es_image') && el.querySelector('img');
    const video = el.matches('.es_video') && el.querySelector('video');

    if (img || video) {
      const els = pending.concat(el);
      el.classList.add('split-place');

      scenes.push({
        start: els.find(isText) || el,
        media: el,
        els,
        video,
        wrapper: video ? el.querySelector('.video-wrapper') : null,
        frame: video ? videoFrame(video) : photoFrame(img),
      });

      pending = [];
    } else {
      pending.push(el);
    }
  }

  if (!scenes.length) return;
  const last = scenes.length - 1;
  scenes[last].els.push(...pending);

  // ------------------------------------------------------------ the opening
  // The page opens on its cover, then its other photos in the story's order (videos stay in the story).
  const CDN_PHOTO = /\/([^/]+)-\d+w\.jpg$/;
  const coverId = cover.split('/').pop();

  const shots = [{
    srcset: [1000, 1500, 2400].map(w => `${cover}-${w}w.jpg ${w}w`).join(', '),
    src: `${cover}-1500w.jpg`,
  }];

  scenes.filter(s => !s.video).forEach(s => {
    const img = s.media.querySelector('img');
    const src = img.getAttribute('src');
    const id = CDN_PHOTO.exec(src);
    if (!id || id[1] !== coverId) shots.push({ srcset: img.getAttribute('srcset') || '', src });
  });

  const hero = make('div', 'split-hero');
  const heroText = make('div', 'split-hero-text', hero);
  const summaryBox = make('div', 'split-hero-summary');

  // The way back to the home page's list of parks, above the title.
  const back = make('a', 'split-hero-back', heroText);
  back.href = '/#parks';
  back.innerHTML = '<span aria-hidden="true">← </span>Back to parks list';

  const onward = make('button', 'split-hero-more', hero);
  onward.type = 'button';
  onward.innerHTML = '<span>Read more</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>';

  onward.addEventListener('click', () => {
    scrollTo({ top: hero.getBoundingClientRect().bottom + scrollY, behavior: scrollBehavior() });
  });

  const openingFrame = make('figure', 'split-frame is-opening');
  openingFrame.setAttribute('aria-hidden', 'true');

  // Each photo loads only as its turn comes up, so a page that opens in the regular layout fetches none of them.
  const slides = shots.map(() => {
    const img = make('img', 'split-slide', openingFrame);
    img.alt = '';
    img.decoding = 'async';
    img.sizes = '100vw';
    return img;
  });

  function loadSlide(i) {
    const img = slides[i % slides.length];
    const shot = shots[i % slides.length];
    if (img.hasAttribute('src')) return img;
    if (shot.srcset) img.srcset = shot.srcset;
    img.src = shot.src;
    return img;
  }

  let slide = -1;

  function nextSlide() {
    const i = (slide + 1) % slides.length;
    const img = loadSlide(i);

    // A photo that is still on its way waits for the next turn, except the first, which shows as soon as it can.
    if (!img.complete || !img.naturalWidth) {
      if (slide < 0) img.addEventListener('load', nextSlide, { once: true });
      return;
    }

    if (slide >= 0) slides[slide].classList.remove('is-shown');
    slide = i;
    requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('is-shown')));
    if (!REDUCE_MOTION.matches) loadSlide(i + 1);
  }

  setInterval(() => {
    if (slide < 0 || slides.length < 2 || document.hidden || REDUCE_MOTION.matches || !isOn() || current >= 0) return;
    nextSlide();
  }, SLIDE_TIME);

  // ------------------------------------------------------------ the story's grid
  // The story gets a box of its own, and the stage a track within it, so the stage holds still only until the text's
  // foot and then scrolls away. Outside this layout, the box is transparent to the page's own, and the rows numbered
  // here mean nothing to it.
  const story = make('div', 'split-story');
  content.before(story);
  const track = make('div', 'split-stage-track');
  track.append(stage);
  const tail = make('div', 'split-tail');
  story.append(hero, track, content, tail);

  let row = 1;
  hero.style.gridRow = row++;
  body.forEach(el => { el.style.gridRow = row++; });
  body[0].classList.add('split-first');
  tail.style.gridRow = row++;
  track.style.gridRow = `1 / ${row}`;

  stage.append(openingFrame, ...scenes.map(s => s.frame));

  const caption = make('p', 'split-caption', stage);
  caption.setAttribute('aria-hidden', 'true');

  const next = document.querySelector('#split-next .is-next');

  // Each scene's text sits on a soft, dark ground of its own, which keeps it legible over any photo. Only the current
  // scene's shows.
  scenes.forEach(s => {
    s.text = s.els.filter(el => !isMedia(el) && isText(el));
    if (!s.text.length) return;
    s.shade = document.createElement('div');
    s.shade.className = 'split-text-shade';
    s.shade.setAttribute('aria-hidden', 'true');
    content.before(s.shade);
  });

  // A dot for each photo or video, named by its caption when it has one.
  const captionOf = s => {
    const el = s.media.querySelector(':scope > .caption');
    return el ? el.textContent.trim().replace(/\s+/g, ' ') : '';
  };

  const rail = window.esDotRail('split-rail', 'Photos on this page', scenes.map((s, i) => ({
    label: captionOf(s) || `${s.video ? 'Video' : 'Photo'} ${i + 1}`,
    go: () => {
      const top = s.start.getBoundingClientRect().top + scrollY - innerHeight * GO_TO_LINE;
      scrollTo({ top, behavior: scrollBehavior() });
    },
  })));

  if (scenes.length > 1) document.body.append(rail.el);  // A lone dot would say nothing.

  // ------------------------------------------------------------ the scene in view
  let current = null;  // The scene on the stage, or -1 for the opening.

  function show(k) {
    if (k === current) return;
    const before = scenes[current];
    current = k;
    root.classList.toggle('es-split-at-opening', k < 0);
    openingFrame.classList.toggle('is-current', k < 0);

    const words = k >= 0 ? captionOf(scenes[k]) : '';
    if (words) caption.textContent = words;
    caption.classList.toggle('is-shown', !!words);

    scenes.forEach((s, i) => {
      s.frame.classList.toggle('is-current', i === k);
      if (s.shade) s.shade.classList.toggle('is-current', i === k);
      s.els.forEach(el => el.classList.toggle('is-past', i < k));
    });

    rail.setCurrent(k);
    if (before && before.video) pauseVideo(before);
    if (k >= 0 && scenes[k].video) playVideo(scenes[k]);
  }

  // The last scene to start above the reading line; until the opening has scrolled well up, the opening.
  function sceneInView() {
    if (!measured) measure();
    if (geo.heroBottom - scrollY > innerHeight * OPENING_LINE) return -1;
    const y = scrollY + innerHeight * READING_LINE;
    return Math.max(0, geo.starts.filter(top => top <= y).length - 1);
  }

  // The track map follows the stage's photo rather than its own guess from the text.
  window.esTrackMapCurrentPhoto = () => {
    if (!isOn()) return null;
    const k = sceneInView();
    return k < 0 ? 'start' : scenes[k].media;
  };

  // ------------------------------------------------------------ videos
  // A video plays as it comes onto the stage, with sound if the browser allows that, and pauses when the reader moves on
  // or the stage scrolls out of the window.
  let stageInView = true;
  const playerOf = s => (window.videojs && window.videojs.getPlayer(s.video.id)) || null;
  const mayPlay = s => isOn() && stageInView && scenes[current] === s;

  // Pauses whether or not the player says it's playing: a play still waiting for the video to load reads as paused, and
  // would start anyway once it had.
  function pauseVideo(s) {
    const player = playerOf(s);
    if (player) player.pause();
    s.video.pause();
  }

  function playVideo(s) {
    const player = playerOf(s);
    if (!player) return;

    player.ready(() => {
      if (!mayPlay(s) || !player.paused()) return;
      const tried = player.play();
      if (!tried || !tried.catch) return;

      tried.catch(err => {
        if (!err || err.name !== 'NotAllowedError' || !mayPlay(s)) return;
        player.muted(true);
        const again = player.play();
        if (again && again.catch) again.catch(() => { /* The reader can still press play. */ });
      });
    });
  }

  scenes.filter(s => s.video).forEach(s => {
    s.video.addEventListener('play', () => {
      if (isOn() && !mayPlay(s)) pauseVideo(s);
    });
  });

  let videosReady = false;

  function placeVideos() {
    if (!videosReady) return;

    scenes.filter(s => s.wrapper).forEach(s => {
      const home = isOn() ? s.frame : s.media;
      if (s.wrapper.parentNode === home) return;
      if (isOn()) home.append(s.wrapper);
      else home.prepend(s.wrapper);
    });
  }

  // ------------------------------------------------------------ the layout, measured
  // Where things sit on the page (not in the window). The text doesn't move against the page as the reader scrolls, so
  // this is measured only when the layout changes, and a frame of scrolling only subtracts `scrollY`.
  const SHADE_PAD_X = 20;  // As `$text-shade-pad` in split.scss, which leaves this much room beside the text.
  const SHADE_PAD_Y = 14;
  const geo = { heroBottom: 0, starts: [], clip: [] };
  let measured = false;

  function measure() {
    measured = true;
    const y = scrollY;
    const base = story.getBoundingClientRect();
    geo.heroBottom = hero.getBoundingClientRect().bottom + y;
    geo.starts = scenes.map(s => s.start.getBoundingClientRect().top + y);

    geo.clip = body.filter(el => !isMedia(el)).map(el => {
      const r = el.getBoundingClientRect();
      return { el, top: r.top + y, bottom: r.bottom + y };
    });

    // Every scene's text is measured before any shade is moved.
    const boxes = scenes.map(s => {
      const rects = s.text.map(el => el.getBoundingClientRect()).filter(r => r.height);
      if (!rects.length) return null;
      const top = Math.min(...rects.map(r => r.top)) - base.top - SHADE_PAD_Y;
      const bottom = Math.max(...rects.map(r => r.bottom)) - base.top + SHADE_PAD_Y;
      const left = Math.min(...rects.map(r => r.left)) - base.left - SHADE_PAD_X;
      const right = Math.max(...rects.map(r => r.right)) - base.left + SHADE_PAD_X;
      return { top, left, width: right - left, height: bottom - top };
    });

    scenes.forEach((s, i) => {
      const box = boxes[i];
      if (!box) return;
      Object.entries(box).forEach(([side, size]) => { s.shade.style[side] = `${size}px`; });
      const top = base.top + y + box.top;
      geo.clip.push({ el: s.shade, top, bottom: top + box.height });
    });
  }

  function remeasure() {
    measured = false;
    onScroll();
  }

  // Room after a scene, so that the next one starts no sooner than `MIN_SCENE` after it. Many pages have runs of photos
  // with no text between them; the first of those also waits for the text before it to be read.
  function pace() {
    scenes.forEach(s => { s.media.style.marginBottom = ''; });
    if (!isOn()) return;
    const tops = scenes.map(s => s.start.getBoundingClientRect().top);

    const textEnds = scenes.map((s, i) =>
      s.text.length ? s.text[s.text.length - 1].getBoundingClientRect().bottom : tops[i]);

    scenes.slice(0, -1).forEach((s, i) => {
      const linger = scenes[i + 1].text.length ? 0 : textEnds[i] + innerHeight * TEXT_LINGER;
      const extra = Math.max(tops[i] + innerHeight * MIN_SCENE, linger) - tops[i + 1];
      if (extra > 0) s.media.style.marginBottom = `${extra}px`;
    });
  }

  let paceTimer = 0;

  function repace() {
    clearTimeout(paceTimer);

    paceTimer = setTimeout(() => {
      pace();
      remeasure();
    }, 150);
  }

  // ------------------------------------------------------------ the corner map
  // The map (on the pages that have it) is open over the opening, then shows only its info line until the reader points
  // at it (see split.scss). It stays open beneath that, following along, so a reader who has collapsed it elsewhere finds
  // it open here; the theme's memory of that choice is put back.
  const COLLAPSED_KEY = 'es-track-collapsed';
  let map = null;
  let mapReadied = false;

  function readyMap() {
    map = map || document.querySelector('.es-track-widget.is-corner');
    if (mapReadied || !map || map.hidden) return;
    mapReadied = true;
    root.classList.add('es-split-has-map');

    const hint = make('button', 'split-map-hint', map.querySelector('.es-track-caption'));
    hint.type = 'button';
    hint.setAttribute('aria-label', 'Open the map');

    hint.innerHTML = 'Map<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';

    if (!map.classList.contains('is-collapsed')) return;

    try {
      const chosen = localStorage.getItem(COLLAPSED_KEY);
      map.querySelector('.es-track-collapse').click();
      if (chosen === null) localStorage.removeItem(COLLAPSED_KEY);
      else localStorage.setItem(COLLAPSED_KEY, chosen);
    } catch (e) { /* Private mode. */ }
  }

  // The text fades out as it nears the map's info line, rather than running on behind it. Each element's mask is
  // written only when it changes.
  const CLIP_GAP = 24;
  const CLIP_FADE = 48;
  let masks = new Map();

  const setMask = (el, mask) => { el.style.maskImage = el.style.webkitMaskImage = mask; };

  function clipText(barHeight) {
    const wanted = new Map();

    if (isOn() && barHeight && map.matches('.is-corner')) {
      const edge = innerHeight - barHeight - CLIP_GAP;

      geo.clip.forEach(({ el, top, bottom }) => {
        if (bottom - scrollY <= edge - CLIP_FADE || top - scrollY >= innerHeight) return;
        const end = Math.round(edge - (top - scrollY));
        wanted.set(el, `linear-gradient(to bottom, #000 ${end - CLIP_FADE}px, transparent ${end}px)`);
      });
    }

    masks.forEach((_, el) => { if (!wanted.has(el)) setMask(el, ''); });
    wanted.forEach((mask, el) => { if (masks.get(el) !== mask) setMask(el, mask); });
    masks = wanted;
  }

  // ------------------------------------------------------------ the caption
  // The caption lies in the photo's lower left corner, wherever its letter-boxing puts that.
  function shownBox(el) {
    const r = el.getBoundingClientRect();
    if (!el.naturalWidth) return r;
    const scale = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight);
    const w = el.naturalWidth * scale;
    const h = el.naturalHeight * scale;
    return { left: r.left + (r.width - w) / 2, bottom: r.bottom - (r.height - h) / 2 };
  }

  function placeCaption() {
    const s = scenes[current];
    const photo = isOn() && s && s.frame.querySelector('.split-photo, .video-wrapper');
    if (!photo) return;
    const box = shownBox(photo);
    const st = stage.getBoundingClientRect();
    caption.style.left = `${Math.max(0, box.left - st.left)}px`;

    // A video's caption stands clear of its controls.
    caption.style.bottom = `${st.bottom - box.bottom + (s.video ? 48 : 0)}px`;
  }

  stage.addEventListener('load', placeCaption, true);

  // The stage's frames ease into place as the bar of links comes up (`$settle` in split.scss), and the caption with them.
  const CAPTION_FOLLOW = 500;
  let captionKey = '';
  let captionUntil = 0;

  function followCaption(key) {
    if (key === captionKey) return;
    const following = performance.now() < captionUntil;
    captionKey = key;
    captionUntil = performance.now() + CAPTION_FOLLOW;
    placeCaption();
    if (following) return;

    requestAnimationFrame(function step() {
      placeCaption();
      if (performance.now() < captionUntil) requestAnimationFrame(step);
    });
  }

  // ------------------------------------------------------------ while scrolling
  const HEADER_FADE = 0.3;  // The share of the header's height that its background takes to fade out.
  const sizes = {};

  function setSize(name, px) {
    if (sizes[name] === px) return;
    sizes[name] = px;
    root.style.setProperty(name, `${px}px`);
  }

  // Runs once per frame while the reader scrolls, so it reads what it needs from the layout before it writes to it.
  function update() {
    if (!isOn()) return;
    readyMap();
    if (!measured) measure();

    const box = stage.getBoundingClientRect();
    const header = document.getElementById('header').offsetHeight;
    const bar = mapReadied ? map.querySelector('.es-track-bar').offsetHeight : 0;

    const wasInView = stageInView;
    stageInView = box.bottom > 0 && box.top < innerHeight;
    show(sceneInView());

    if (stageInView !== wasInView && current >= 0 && scenes[current].video) {
      if (stageInView) playVideo(scenes[current]);
      else pauseVideo(scenes[current]);
    }

    // The link to the next park comes up once the last photo has had the window for a while, and the link to the
    // previous one joins it once that photo starts to scroll away.
    const lingered = geo.starts[last] - scrollY <= innerHeight * (READING_LINE - LAST_LINGER);
    const atLast = !!next && current === last && lingered;
    const past = current === last && box.bottom < innerHeight - 4;
    root.classList.toggle('es-split-last', atLast);
    root.classList.toggle('es-split-past', past);

    setSize('--split-header-solid', Math.round(header * (1 - HEADER_FADE)));
    setSize('--split-map-bar', bar);
    clipText(bar);
    followCaption([current, atLast, bar, innerWidth, innerHeight].join());
  }

  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;

    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  }

  // ------------------------------------------------------------ switching the layout on and off
  // The opening carries the title and the summary; outside this layout, both go back where the regular page has them.
  function apply() {
    const on = WIDE.matches;
    root.classList.toggle('es-split', on);

    if (on) {
      summaryBox.append(...summaryText);
      heroText.append(titleBox, summaryBox);
      if (slide < 0) nextSlide();
    } else {
      page.prepend(titleBox);
      content.prepend(...summaryAll);
      root.classList.remove('es-split-at-opening', 'es-split-last', 'es-split-past', 'es-split-leaving');
      clipText(0);
    }

    placeVideos();
    pace();
    measured = false;
    current = null;
    update();
  }

  // The closing line's links, to the map and to the comments, where the page has them.
  function linkOnward() {
    const comments = document.querySelector('.comments');
    if (comments && !comments.id) comments.id = 'comments';
    const links = [...closing.querySelectorAll('a')];
    const kept = links.filter(a => document.getElementById(a.hash.slice(1)));
    closing.replaceChildren(...kept.flatMap((a, i) => i ? [' · ', a] : [a]));
  }

  // The story is over once the page's own map comes into view: a corner map moves into it, and the dots go.
  function watchStoryEnd() {
    const slot = document.getElementById('map');
    if (!slot) return;

    new IntersectionObserver(entries => {
      root.classList.toggle('es-split-leaving', isOn() && entries[entries.length - 1].isIntersecting);
    }).observe(slot);
  }

  apply();
  WIDE.addEventListener('change', apply);
  addEventListener('scroll', onScroll, { passive: true });

  addEventListener('resize', () => {
    remeasure();
    repace();
  });

  // The text moves against the page as its fonts and videos load. The map's widget comes in some time after the page.
  new ResizeObserver(remeasure).observe(story);
  if (document.fonts) document.fonts.ready.then(repace);
  addEventListener('load', repace);

  document.addEventListener('DOMContentLoaded', () => {
    linkOnward();
    watchStoryEnd();
    videosReady = true;
    placeVideos();
    repace();

    const widget = document.querySelector('.es-track-widget');
    if (widget) new MutationObserver(onScroll).observe(widget, { attributes: true, attributeFilter: ['class', 'hidden'] });

    // The page sets up each player shortly after this; one whose scene is already on the stage starts then.
    if (window.videojs && window.videojs.hook) {
      window.videojs.hook('setup', player => {
        const s = scenes[current];
        if (s && s.video && player.id() === s.video.id) playVideo(s);
      });
    }
  }, { once: true });
})();

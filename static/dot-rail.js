// The rail of dots down the window's left edge, one for each photo of a park's page (static/split-page.js), the current
// one lit: where the reader is, and a way to any of them. Its styles are in sass/_dot_rail.scss. Adapted from
// ericscouten.travel's.
//
// A page with more dots than the window has room for gets a rail that scrolls, keeping the current dot in view; its
// ends fade, each with a chevron, while there are more dots past them. The names come up in one label beside the rail,
// since the scrolling column would cut off a label of each dot's own.
//
// `esDotRail(className, label, items)` takes the rail's class, its name for a screen reader, and an item for each dot:
// `{ label, go }`, where `go` is called when the dot is clicked. It returns the rail (`el`), which the page puts in
// place, and `setCurrent(i)`, which lights a dot (none for -1).
window.esDotRail = function (className, label, items) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const rail = document.createElement('nav');
  rail.className = className;
  rail.setAttribute('aria-label', label);

  const column = document.createElement('div');
  column.className = 'dot-rail-dots';

  const tip = document.createElement('span');
  tip.className = 'dot-rail-tip';
  tip.setAttribute('aria-hidden', 'true');
  rail.append(column, tip);

  const showTip = dot => {
    tip.textContent = dot.getAttribute('aria-label');
    const r = dot.getBoundingClientRect();
    tip.style.top = `${r.top + r.height / 2 - rail.getBoundingClientRect().top}px`;
    tip.classList.add('is-shown');
  };

  const hideTip = () => tip.classList.remove('is-shown');

  const dots = items.map(item => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', item.label);
    dot.addEventListener('click', item.go);
    dot.addEventListener('pointerenter', () => showTip(dot));
    dot.addEventListener('pointerleave', hideTip);
    dot.addEventListener('focus', () => showTip(dot));
    dot.addEventListener('blur', hideTip);
    column.append(dot);
    return dot;
  });

  let current = -1;

  // Whether there are more dots above or below what the rail shows.
  function markEnds() {
    const { scrollTop, scrollHeight, clientHeight } = column;
    rail.classList.toggle('has-more-above', scrollTop > 1);
    rail.classList.toggle('has-more-below', scrollTop + clientHeight < scrollHeight - 1);
  }

  // Scrolls the rail, if it has to scroll, so the current dot sits in its middle.
  function centerCurrent(smooth) {
    const dot = dots[current];
    if (!dot || column.scrollHeight <= column.clientHeight) return;
    const top = dot.offsetTop - (column.clientHeight - dot.offsetHeight) / 2;
    column.scrollTo({ top, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
  }

  column.addEventListener('scroll', () => {
    hideTip();
    markEnds();
  }, { passive: true });

  // The rail's height changes with the window's, and it has none at all while the page's layout hides it.
  new ResizeObserver(() => {
    centerCurrent(false);
    markEnds();
  }).observe(column);

  function setCurrent(i) {
    if (i === current) return;
    current = i;

    dots.forEach((dot, j) => {
      dot.classList.toggle('is-current', j === i);
      if (j === i) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });

    centerCurrent(true);
  }

  return { el: rail, setCurrent };
};

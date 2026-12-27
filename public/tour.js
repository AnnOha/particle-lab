// The welcome screen and the guided tour. The tour points at the real controls and goes on when the
// person really uses them: the app reports what happened with a 'lab' event on document.
const STORE = 'particle-lab-welcome';
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// A step: target() gives the box to light up (or null), side the places to try for the bubble,
// near() a bigger box the bubble must leave free, until(detail) is true when the person did it.
const STEPS = [
  {
    title: 'Drag the three quarks together',
    text: 'Quarks are the tiny pieces inside every atom. Bring them close and they join.',
    done: 'They joined',
    target: middle, side: ['below'],
    until: (d) => d.type === 'made' && d.kind !== 'quarkPair',
  },
  {
    title: 'Type what you need',
    text: 'Write it in simple words, then press Add. Try “2 hydrogen and oxygen”.',
    done: 'Added',
    target: () => boxOf($('command')), side: ['left', 'above', 'below'],
    until: (d) => d.type === 'added',
  },
  {
    title: 'Use your hands, if you like',
    text: 'Pinch thumb and index finger to grab. Pinch with both hands, then move them apart or together to zoom.',
    more: 'More hand signs are listed under the camera picture. The video never leaves your computer.',
    done: 'Your camera is on',
    target: () => boxOf($('camera-button')), near: () => boxOf($('camera-box')), side: ['left', 'below', 'above'],
    until: (d) => d.type === 'camera' && d.on,
    camera: true,
  },
  {
    title: 'Look inside an atom',
    text: 'Press Atoms and pick an element. You see its electrons around the nucleus.',
    done: 'Here are the atoms',
    target: () => boxOf(document.querySelector('#tabs a[href="#atoms"]')), side: ['below', 'above'],
    until: (d) => d.type === 'mode' && d.mode === 'atoms',
  },
  {
    title: 'Explore',
    list: { '#reactions': 'See how things change into new things.', '#sims': 'Watch the rules of physics at work.', '#quantum': 'Try the strangest experiments, like the cat in the box.', '#guide': 'Read what each thing is and does.' },
    target: () => join(moreTabs().map(boxOf)), side: ['below', 'above'],
  },
];
const moreTabs = () => [...document.querySelectorAll('#tabs a')].filter((a) => !['#build', '#atoms'].includes(a.hash));

// ---------- boxes on the screen ----------
// The part of an element that is in the window, or null when nothing useful is visible.
function boxOf(el) {
  if (!el?.checkVisibility({ visibilityProperty: true })) return null;
  const r = el.getBoundingClientRect();
  const x = Math.max(0, r.left), y = Math.max(0, r.top);
  const w = Math.min(innerWidth, r.right) - x, h = Math.min(innerHeight, r.bottom) - y;
  return w > 12 && h > 12 ? { x, y, w, h } : null;
}
function join(boxes) {
  const all = boxes.filter(Boolean);
  if (!all.length) return null;
  const x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y));
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
}
// The free middle of the lab. It ends early enough to leave room for the bubble below it.
function middle(bubbleHeight) {
  if (root.dataset.mode && root.dataset.mode !== 'build') return null;
  const small = innerWidth <= 860;
  const x = small ? 14 : 262;
  const y = small ? 118 : 88;
  const floor = small ? boxOf($('console'))?.y ?? innerHeight : innerHeight;
  const h = floor - 12 - bubbleHeight - 24 - y;
  return h > 90 ? { x, y, w: innerWidth - x - (small ? 14 : 46), h } : null;
}

const GAP = 12, EDGE = 12;
function placeBubble(hole, sides, w, h) {
  const maxX = innerWidth - w - EDGE, maxY = innerHeight - h - EDGE;
  const lowest = { x: clamp((innerWidth - w) / 2, EDGE, Math.max(EDGE, maxX)), y: Math.max(EDGE, maxY) };
  if (!hole) return lowest;
  const alongX = clamp(hole.x, EDGE, Math.max(EDGE, maxX));
  const alongY = clamp(hole.y + hole.h / 2 < innerHeight / 2 ? hole.y : hole.y + hole.h - h, EDGE, Math.max(EDGE, maxY));
  const spots = {
    below: { x: alongX, y: hole.y + hole.h + GAP }, above: { x: alongX, y: hole.y - GAP - h },
    left: { x: hole.x - GAP - w, y: alongY }, right: { x: hole.x + hole.w + GAP, y: alongY },
  };
  const fits = (p) => p.x >= EDGE && p.x <= maxX && p.y >= EDGE && p.y <= maxY;
  const spot = [...sides, 'right', 'left'].map((s) => spots[s]).find(fits);
  if (spot) return spot;
  // Nothing fits beside it: take the end of the window that is farther from it.
  return hole.y + hole.h / 2 > innerHeight / 2 ? { x: lowest.x, y: EDGE } : lowest;
}

// ---------- motion ----------
// A spring with a very small overshoot, written as a CSS easing, so it runs off the main thread
// while the lab is drawing. Every move starts from where the thing is on screen right now.
const GLIDE = 340;
const SPRING = `linear(${Array.from({ length: 25 }, (_, i) => {
  const t = i / 24, damp = 6.6, wave = 4.6;
  return i === 24 ? 1 : +(1 - Math.exp(-damp * t) * (Math.cos(wave * t) + (damp / wave) * Math.sin(wave * t))).toFixed(4);
}).join(',')})`;
const now = (el) => new DOMMatrix(getComputedStyle(el).transform);

const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.6 4.6L19 7.6"/></svg>';

export function createTour({ go, calm, startCamera }) {
  let welcome = null; // { dialog, lens, timer }
  let tour = null; // everything that belongs to the running tour
  let later = 0; // the tour waits for the lab to come into focus

  // When the lab itself has a problem, that message is the only thing that matters.
  const problem = $('problem');
  const watch = problem && new MutationObserver(() => { if (!problem.hidden) stop(); });
  const guard = () => { watch?.disconnect(); watch?.observe(problem, { attributes: true, attributeFilter: ['hidden'] }); };
  const inTrouble = () => problem && !problem.hidden;

  const homeFocus = (el) => {
    const to = el && el !== document.body && el.isConnected ? el : document.querySelector('#tabs a[aria-current]') ?? document.querySelector('#tabs a');
    to?.focus({ preventScroll: true });
  };

  // ---------- welcome ----------
  function showWelcome() {
    let seen = null;
    try { seen = localStorage.getItem(STORE); } catch { /* private window: greet again */ }
    if (seen || welcome || tour || inTrouble()) return;
    const before = document.activeElement;
    const lens = document.createElement('div');
    lens.className = 'welcome-lens';
    const dialog = document.createElement('dialog');
    dialog.className = 'welcome';
    dialog.setAttribute('aria-labelledby', 'welcome-title');
    dialog.setAttribute('aria-describedby', 'welcome-about');
    dialog.innerHTML = `<div class="welcome-text">
      <h2 id="welcome-title">Welcome <span>to the lab</span></h2>
      <div id="welcome-about">
        <p class="welcome-line">Start with three quarks. Build a universe.</p>
        <p>Join tiny particles into atoms and molecules, with your mouse or with your hands in front of the camera.</p>
      </div>
      <div class="welcome-actions">
        <button type="button" class="primary" autofocus>Show me how (1 minute)</button>
        <button type="button" class="soft">Skip, I’ll explore</button>
      </div>
    </div>`;
    lens.toggleAttribute('data-calm', calm());
    dialog.toggleAttribute('data-calm', calm());
    document.body.append(lens, dialog);
    root.dataset.welcome = '';
    welcome = { dialog, lens, timer: 0 };
    guard();

    let left = false;
    const leave = (next) => {
      if (left || !welcome) return;
      left = true;
      try { localStorage.setItem(STORE, '1'); } catch { /* nothing to do */ }
      // The page can be used from this moment on. The focus pull is only decoration on top.
      dialog.close();
      homeFocus(before);
      delete root.dataset.welcome;
      lens.classList.add('clear');
      welcome.timer = setTimeout(dropWelcome, calm() ? 260 : 700);
      if (next) later = setTimeout(start, calm() ? 200 : 620);
    };
    const [show, skip] = dialog.querySelectorAll('button');
    show.addEventListener('click', () => leave(true));
    skip.addEventListener('click', () => leave(false));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(false); });
    dialog.addEventListener('close', () => leave(false));
    dialog.showModal();
  }
  function dropWelcome() {
    if (!welcome) return;
    clearTimeout(welcome.timer);
    welcome.dialog.remove();
    welcome.lens.remove();
    welcome = null;
    delete root.dataset.welcome;
  }

  // ---------- tour ----------
  function start() {
    clearTimeout(later);
    if (inTrouble()) return;
    if (welcome?.dialog.open) dropWelcome();
    dropTour();
    const box = document.createElement('div');
    box.className = 'tour';
    box.toggleAttribute('data-calm', calm());
    box.innerHTML = `<div class="tour-spot"></div>
      <section class="tour-bubble" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-text">
        <div class="tour-back"></div>
        <div class="tour-body">
          <p class="tour-count"><span></span><i aria-hidden="true">${'<b></b>'.repeat(STEPS.length)}</i></p>
          <h2 id="tour-title"></h2>
          <div id="tour-text"></div>
        </div>
        <p class="tour-done" aria-hidden="true">${TICK}<span></span></p>
        <div class="tour-actions">
          <button type="button" class="tour-skip">Skip tour</button>
          <button type="button" class="soft">Back</button>
          <button type="button" class="primary">Next</button>
        </div>
      </section>
      <p class="hidden-text" role="status" aria-live="polite"></p>`;
    const part = (s) => box.querySelector(s);
    const [skip, back, next] = box.querySelectorAll('button');
    const off = new AbortController();
    tour = {
      box, off, skip, back, next, before: document.activeElement, index: -1, seen: '', done: 0,
      spot: part('.tour-spot'), bubble: part('.tour-bubble'), under: part('.tour-back'), body: part('.tour-body'),
      count: part('.tour-count span'), dots: box.querySelectorAll('b'), title: part('h2'), text: part('#tour-text'),
      word: part('.tour-done span'), live: part('[aria-live]'),
    };
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: off.signal });
    on(skip, 'click', finish);
    on(back, 'click', () => show(tour.index - 1));
    on(next, 'click', () => (tour.index === STEPS.length - 1 ? finish() : show(tour.index + 1)));
    on(document, 'keydown', (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !root.classList.contains('hologram')) finish();
    });
    on(document, 'lab', ({ detail }) => { if (detail && STEPS[tour.index].until?.(detail)) complete(); });
    on(window, 'resize', () => settle(false));
    // Panels open, fonts load, tabs move: a light check keeps the spotlight on its target.
    tour.poll = setInterval(() => settle(true), 150);
    document.body.append(box);
    guard();
    show(0);
    next.focus({ preventScroll: true });
  }

  function show(index) {
    const t = tour;
    clearTimeout(t.done);
    t.done = 0;
    t.bubble.classList.remove('done');
    const first = t.index < 0;
    t.index = index;
    const step = STEPS[index];
    // The first four steps point at things of the Build section.
    if (index < 4 && (root.dataset.mode !== 'build' || !/^(#build.*)?$/.test(location.hash))) go('#build');

    const height = t.bubble.offsetHeight;
    t.count.textContent = `Step ${index + 1} of ${STEPS.length}`;
    t.dots.forEach((dot, i) => { dot.className = i === index ? 'here' : i < index ? 'past' : ''; });
    t.title.textContent = step.title;
    t.text.replaceChildren(...words(step));
    t.word.textContent = step.done ?? '';
    if (index === 0 && document.activeElement === t.back) t.next.focus();
    t.back.hidden = index === 0;
    const last = index === STEPS.length - 1;
    if (last && document.activeElement === t.skip) t.next.focus();
    t.skip.hidden = last;
    t.next.textContent = last ? 'Finish' : 'Next';
    say(`Step ${index + 1} of ${STEPS.length}. ${step.title}. ${[...t.text.children].map((p) => p.textContent).join(' ')}`);

    t.seen = '';
    if (first) {
      settle(false);
      const at = t.bubble.style.transform;
      const enter = calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `${at} translateY(12px) scale(.97)` }, { opacity: 1, transform: at }];
      t.bubble.animate(enter, { duration: 280, easing: 'cubic-bezier(.2,.85,.25,1)' });
      t.box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
      return;
    }
    settle(true);
    if (calm()) {
      for (const el of [t.spot, t.bubble]) el.animate([{ opacity: 0 }, { opacity: el === t.spot ? getComputedStyle(el).opacity : 1 }], { duration: 200, easing: 'ease-out' });
      return;
    }
    t.body.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' });
    // The background grows or shrinks to its new height instead of jumping.
    const size = t.bubble.offsetHeight;
    if (height !== size) t.under.animate([{ transform: `scaleY(${height / size})` }, { transform: 'none' }], { duration: GLIDE, easing: SPRING });
  }

  function words(step) {
    const p = (text, className = '') => Object.assign(document.createElement('p'), { textContent: text, className });
    if (step.list) {
      const lines = moreTabs().map((tab) => {
        const line = p('', 'tour-line');
        line.append(Object.assign(document.createElement('strong'), { textContent: tab.textContent.trim() }), ' ', Object.assign(document.createElement('span'), { textContent: step.list[tab.hash] ?? '' }));
        return line;
      });
      if ($('tour-button')) lines.push(p('Press Tour to see these steps again.', 'tour-more'));
      return lines;
    }
    const lines = [p(step.text)];
    if (step.more) lines.push(p(step.more, 'tour-more'));
    // No camera button in sight, so offer it here.
    if (step.camera && root.dataset.mode === 'build' && !boxOf($('camera-button')) && startCamera) {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'soft', textContent: 'Use my hands' });
      button.addEventListener('click', () => startCamera());
      lines.push(button);
    }
    return lines;
  }

  // The live region has to be on the page before its text changes, or it stays silent.
  function say(text) { const { live } = tour; setTimeout(() => { live.textContent = text; }, 60); }

  function complete() {
    const t = tour;
    if (t.done) return;
    t.bubble.classList.add('done');
    say(STEPS[t.index].done);
    t.done = setTimeout(() => show(t.index + 1), 700);
  }

  // Put the light and the bubble where they belong. glide = move there, otherwise be there at once.
  function settle(glide) {
    const t = tour;
    const step = STEPS[t.index];
    const w = t.bubble.offsetWidth, h = t.bubble.offsetHeight;
    const target = step.target(h);
    const area = step.target === middle;
    const pad = area ? 0 : 6;
    const hole = target && { x: target.x - pad, y: target.y - pad, w: target.w + pad * 2, h: target.h + pad * 2 };
    const at = placeBubble(target && join([hole, step.near?.()]), step.side, w, h);
    if (area && hole) at.x = innerWidth > 860 ? 34 : at.x; // over the message, which says the same
    const seen = [hole && [hole.x, hole.y, hole.w, hole.h].map(Math.round), Math.round(at.x), Math.round(at.y), innerWidth, innerHeight].join();
    if (seen === t.seen) return;
    t.seen = seen;
    glide &&= !calm();

    const old = now(t.bubble);
    const to = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    move(t.bubble, `translate(${old.e}px, ${old.f}px)`, to, glide);

    t.spot.classList.toggle('off', !hole);
    if (!hole) { t.lit = false; return; }
    const from = now(t.spot);
    const [ow, oh] = [t.spot.offsetWidth * from.a, t.spot.offsetHeight * from.d];
    const [sx, sy] = [ow / hole.w, oh / hole.h];
    t.spot.style.width = `${hole.w}px`;
    t.spot.style.height = `${hole.h}px`;
    t.spot.classList.toggle('area', area);
    // The dark around the hole is one wide shadow. It has to fill the window at the smallest scale too.
    t.spot.style.setProperty('--reach', `${Math.ceil((innerWidth + innerHeight) / Math.min(1, sx || 1, sy || 1))}px`);
    move(t.spot, `translate(${from.e}px, ${from.f}px) scale(${sx}, ${sy})`, `translate(${hole.x}px, ${hole.y}px)`, glide && t.lit);
    t.lit = true;
  }
  const moves = new WeakMap();
  function move(el, from, to, glide) {
    moves.get(el)?.cancel();
    el.style.transform = to;
    if (glide) moves.set(el, el.animate([{ transform: from }, { transform: to }], { duration: GLIDE, easing: SPRING }));
  }

  // Skipped or finished: fade out, but give the page back at once.
  function finish() {
    const { box, before } = tour;
    const focused = box.contains(document.activeElement);
    const ghost = box.cloneNode(true);
    dropTour();
    if (focused) homeFocus(before);
    ghost.inert = true;
    ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    ghost.querySelector('[aria-live]').remove();
    ghosts.add(ghost);
    document.body.append(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => { ghost.remove(); ghosts.delete(ghost); }, 180);
  }
  const ghosts = new Set();
  function dropTour() {
    if (!tour) return;
    clearTimeout(tour.done);
    clearInterval(tour.poll);
    tour.off.abort();
    tour.box.remove();
    tour = null;
  }

  function stop() {
    clearTimeout(later);
    const focused = tour?.box.contains(document.activeElement) && tour.before;
    dropWelcome();
    dropTour();
    if (focused) homeFocus(focused);
    ghosts.forEach((ghost) => ghost.remove());
    ghosts.clear();
    watch?.disconnect();
  }

  return { welcome: showWelcome, start, stop };
}

// ЛАБА — поведение страниц. Без зависимостей.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Детерминированный генератор: одинаковая обложка при каждой загрузке.
function rng(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const C = {
  ink: '#000', paper: '#fff', hot: '#FF16B0', sky: '#9CECFB', grass: '#8EFF86', leaf: '#33C94A',
  lemon: '#F3FF7E', sun: '#FFF51F', pink: '#FF86D9', blush: '#FCDAD2', cherry: '#C43E5A', pixel: '#6F7DFF',
};

const STAR = 'M50,8 61,38 93,38 67,57 77,89 50,70 23,89 33,57 7,38 39,38Z';

// ---------- Фирменная обложка из примитивов (пока нет настоящей) ----------
function coverSVG(work) {
  const r = rng(work.id);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const scenes = {
    kids:   { bg: [C.grass, C.sky, C.lemon], fg: [C.pink, C.sun, C.paper, C.hot] },
    brand:  { bg: [C.lemon, C.paper, C.sky], fg: [C.hot, C.ink, C.sun, C.leaf] },
    artist: { bg: [C.ink, C.hot, C.pixel], fg: [C.pink, C.lemon, C.paper, C.sky] },
  };
  const s = scenes[work.kind] || scenes.kids;
  const bg = pick(s.bg);
  const fg = s.fg.filter((c) => c !== bg);
  let shapes = '';
  // большой круг-«солнце» и звезда другого цвета
  const sun = pick(fg);
  const starFill = pick(fg.filter((c) => c !== sun));
  shapes += `<circle cx="${40 + r() * 110}" cy="${36 + r() * 56}" r="${38 + r() * 30}" fill="${sun}"/>`;
  const sx = 80 + r() * 60, sy = 30 + r() * 50, ss = 0.55 + r() * 0.35;
  shapes += `<path d="${STAR}" fill="${starFill}" stroke="${starFill}" stroke-width="8" stroke-linejoin="round" transform="translate(${sx} ${sy}) scale(${ss}) rotate(${r() * 40 - 20} 50 50)"/>`;
  // половинка пластинки или эквалайзер из пилюль
  if (work.kind === 'artist') {
    const disc = bg === C.ink ? C.paper : C.ink;
    shapes += `<circle cx="200" cy="200" r="${90 + r() * 30}" fill="${disc}"/><circle cx="200" cy="200" r="34" fill="${pick(fg)}"/>`;
  } else {
    const x0 = 100 + r() * 30;
    for (let i = 0; i < 4; i++) {
      const h = 30 + r() * 70;
      shapes += `<rect x="${x0 + i * 22}" y="${160 - h}" width="14" height="${h}" rx="7" fill="${pick(fg)}"/>`;
    }
  }
  const text = bg === C.ink || bg === C.pixel || bg === C.hot ? C.paper : C.ink;
  if (bg === C.hot) shapes = shapes.replaceAll(C.hot, C.lemon);
  return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <rect width="200" height="200" fill="${bg}"/>${shapes}
    <text x="14" y="186" fill="${text}" font-family="Nunito, sans-serif" font-weight="900" font-size="${work.client.length > 12 ? 17 : 22}" letter-spacing="-0.4">${esc(work.client.toUpperCase())}</text>
  </svg>`;
}

// ---------- Карточка работы ----------
function listenHTML(w) {
  if (w.audio) {
    return `<div class="player" data-player>
      <button class="player__btn" type="button" aria-label="Слушать фрагмент: ${esc(w.client)}"><svg class="ic"><use href="#i-play"/></svg></button>
      <div class="player__bar" role="slider" tabindex="0" aria-label="Перемотка" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="player__fill"></div></div>
      <span class="player__time">0:00</span>
      <audio preload="none" src="${esc(w.audio)}"></audio>
    </div>`;
  }
  if (w.links && w.links.length) {
    return w.links.map((l) => `<a class="btn btn--paper" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} <svg class="ic" aria-hidden="true"><use href="#i-out"/></svg><span class="sr-only"> (откроется в новой вкладке)</span></a>`).join('');
  }
  return '<span class="card__soon">Учебный пример</span>';
}

function cardHTML(w) {
  const kind = KINDS[w.kind];
  const cover = w.cover
    ? `<img src="${esc(w.cover)}" alt="Обложка: ${esc(w.client)}${w.title ? ' — ' + esc(w.title) : ''}" loading="lazy" width="600" height="600">`
    : coverSVG(w);
  return `<li class="card" data-work="${w.id}" data-kind="${w.kind}">
    <div class="card__cover">${cover}<span class="card__kind">${esc(kind.short)}</span></div>
    <div>
      <h3 class="card__title">${esc(w.client)}</h3>
      ${w.title ? `<p class="card__track">«${esc(w.title)}»</p>` : ''}
    </div>
    <p class="card__task">${esc(w.task)}</p>
    <ul class="card__roles"><li class="card__roles-label">Состав работ:</li>${w.roles.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <div class="card__listen">${listenHTML(w)}</div>
    <a class="card__case" href="work.html?id=${encodeURIComponent(w.id)}" data-case-link aria-label="Открыть работу: ${esc(w.client)}">Открыть работу</a>
  </li>`;
}

function renderWorks() {
  $$('[data-works]').forEach((grid) => {
    const mode = grid.dataset.works;
    const list = mode === 'featured' ? WORKS.filter((w) => w.featured).slice(0, 6) : WORKS;
    grid.innerHTML = list.map(cardHTML).join('');
    initPlayers(grid);
  });
}

// ---------- Фильтры на странице работ ----------
function initFilters() {
  const bar = $('[data-filters]');
  const grid = $('[data-works="all"]');
  if (!bar || !grid) return;
  const empty = document.createElement('li');
  empty.className = 'grid__empty';
  empty.textContent = 'В этом разделе пока нет работ.';
  const apply = (kind) => {
    $$('button', bar).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === kind)));
    let shown = 0;
    $$('.card', grid).forEach((c) => {
      const on = kind === 'all' || c.dataset.kind === kind;
      c.hidden = !on;
      if (on) shown++;
    });
    if (!shown) grid.append(empty); else empty.remove();
    const counter = $('[data-count]');
    if (counter) counter.textContent = `Показано работ: ${shown}`;
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-filter]');
    if (!b) return;
    apply(b.dataset.filter);
    history.replaceState(null, '', b.dataset.filter === 'all' ? location.pathname : `#${b.dataset.filter}`);
  });
  const selectedKind = () => {
    const hash = location.hash.slice(1);
    return Object.hasOwn(KINDS, hash) ? hash : 'all';
  };
  apply(selectedKind());
  grid.addEventListener('click', (event) => {
    const link = event.target.closest('[data-case-link]');
    if (!link) return;
    const id = link.closest('[data-work]').dataset.work;
    const kind = selectedKind();
    const url = new URL(link.href);
    url.searchParams.set('category', kind);
    link.href = url.href;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const saved = { id, kind, y: scrollY };
    history.replaceState({ ...history.state, catalogReturn: saved }, '');
    try { sessionStorage.setItem('laba.catalog.return', JSON.stringify(saved)); } catch {}
  });
  const restore = (id, saved) => {
    const link = $$('[data-case-link]', grid).find((a) => a.closest('[data-work]').dataset.work === id && !a.closest('[data-work]').hidden);
    if (!link) return;
    requestAnimationFrame(() => {
      link.focus({ preventScroll: true });
      if (saved?.id === id && saved.kind === selectedKind()) scrollTo({ top: saved.y, behavior: 'instant' });
      const rect = link.getBoundingClientRect();
      if (rect.top < ($('[data-nav]')?.offsetHeight ?? 0) || rect.bottom > innerHeight) {
        link.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
  };
  const marked = new URLSearchParams(location.search).get('return');
  if (marked) {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem('laba.catalog.return')); } catch {}
    restore(marked, saved);
  }
  window.addEventListener('pageshow', (event) => {
    const fromHistory = event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const saved = history.state?.catalogReturn;
    if (fromHistory && saved?.kind === selectedKind()) restore(saved.id, saved);
  });
}

// ---------- Настоящий плеер (только если в data.js есть audio) ----------
function initPlayers(root) {
  $$('[data-player]', root).forEach((p) => {
    const audio = $('audio', p), btn = $('.player__btn', p), bar = $('.player__bar', p), fill = $('.player__fill', p), time = $('.player__time', p);
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const setIcon = (playing) => { btn.innerHTML = `<svg class="ic"><use href="#i-${playing ? 'pause' : 'play'}"/></svg>`; btn.setAttribute('aria-pressed', String(playing)); };
    btn.addEventListener('click', () => {
      if (audio.paused) {
        $$('audio').forEach((a) => { if (a !== audio) a.pause(); });
        audio.play().catch(() => { time.textContent = 'Ошибка'; });
      } else audio.pause();
    });
    audio.addEventListener('play', () => setIcon(true));
    audio.addEventListener('pause', () => setIcon(false));
    audio.addEventListener('timeupdate', () => {
      const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
      fill.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(Math.round(pct)));
      time.textContent = fmt(audio.currentTime);
    });
    const seek = (pct) => { if (audio.duration) audio.currentTime = audio.duration * Math.min(1, Math.max(0, pct)); };
    bar.addEventListener('click', (e) => { const r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); });
    bar.addEventListener('keydown', (e) => {
      if (!audio.duration) return;
      if (e.key === 'ArrowRight') { audio.currentTime += 5; e.preventDefault(); }
      if (e.key === 'ArrowLeft') { audio.currentTime -= 5; e.preventDefault(); }
    });
  });
}

// ---------- Примеры в каталоге ----------
function renderClients() {
  const list = $('[data-demo-ticker]');
  if (!list) return;
  const names = WORKS.slice(0, 7).map((work) => work.client);
  const star = '<svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>';
  const item = (n, hidden) => `<li${hidden ? ' aria-hidden="true"' : ''}>${esc(n)}${star}</li>`;
  list.innerHTML = names.map((n) => item(n, false)).join('') + names.map((n) => item(n, true)).join('');
}

// ---------- Команда: монограммы, пока нет фото ----------
function avatarSVG(i, name) {
  const initials = name.split(' ').map((w) => w[0]).join('');
  const [bg, disc, label] = [[C.sky, C.ink, C.hot], [C.lemon, C.ink, C.pink]][i % 2];
  return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><rect width="200" height="200" fill="${bg}"/>
    <circle cx="${i % 2 ? 150 : 50}" cy="${i % 2 ? 150 : 155}" r="70" fill="${disc}"/><circle cx="${i % 2 ? 150 : 50}" cy="${i % 2 ? 150 : 155}" r="22" fill="${label}"/>
    <text x="100" y="118" text-anchor="middle" fill="#000" stroke="${bg}" stroke-width="10" paint-order="stroke" font-family="Nunito, sans-serif" font-weight="900" font-size="78" letter-spacing="-2">${esc(initials)}</text></svg>`;
}

function renderTeam() {
  const list = $('[data-team]');
  if (!list) return;
  list.innerHTML = TEAM.map((p, i) => `<li class="person">
    <div class="person__pic">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy">` : avatarSVG(i, p.name)}</div>
    <div><h3>${esc(p.name)}</h3><p class="person__role">${esc(p.role)}</p><p class="person__bio">${esc(p.bio)}</p></div>
  </li>`).join('');
}

// ---------- Герой: главная кнопка опускает тонарм и раскручивает пластинку ----------
function initRecord() {
  const hero = $('.hero');
  if (!hero || !$('[data-record]')) return;
  $$('[data-stars]').forEach((el) => {
    const on = () => hero.classList.add('is-playing');
    const off = () => hero.classList.remove('is-playing');
    el.addEventListener('pointerenter', on);
    el.addEventListener('pointerleave', off);
    el.addEventListener('focus', on);
    el.addEventListener('blur', off);
  });
}

// ---------- Липкая шапка ----------
function initNav() {
  const nav = $('[data-nav]');
  const first = $('main > section');
  if (!nav) return;
  if (first && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => nav.classList.toggle('is-stuck', !e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(first);
  }

  const links = $('.nav__links', nav);
  if (!links) return;
  if (!links.querySelector('[href="lab.html"]')) {
    const works = links.querySelector('[href="works.html"]');
    works?.insertAdjacentHTML('afterend', '<a href="lab.html">Лаборатория</a>');
  }
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'nav__toggle';
  toggle.textContent = 'Меню';
  links.id = 'site-navigation';
  toggle.setAttribute('aria-controls', links.id);
  toggle.setAttribute('aria-expanded', 'false');
  links.before(toggle);
  nav.classList.add('nav--disclosure');

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('nav--open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') === 'false'));
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    event.preventDefault();
    setOpen(false);
    toggle.focus();
  });
  links.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  nav.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
  });
  matchMedia('(max-width: 860px)').addEventListener('change', () => setOpen(false));
}

// ---------- Эквалайзеры из пилюль (трава в «Как работаем», полоса в подвале) ----------
function initEq() {
  const els = $$('[data-eq]');
  if (!els.length) return;
  const draw = () => els.forEach((el) => {
    const strip = el.dataset.eq === 'strip';
    const r = rng('laba-eq-' + el.dataset.eq);
    const pal = strip ? [C.hot, C.ink, C.lemon, C.pink, C.paper] : [C.paper, C.lemon, C.pink, C.hot, C.sky];
    // ширина столбика + зазор: ~38px в «Как работаем», ~18px в подвале
    const count = Math.max(8, Math.floor(el.clientWidth / (strip ? 18 : 38)));
    let html = '';
    for (let i = 0; i < count; i++) {
      // огибающая «как трек»: тихо → громко → тихо, с шумом
      const env = Math.sin((i / (count - 1)) * Math.PI);
      const h = Math.round((0.18 + env * 0.62 + r() * 0.2) * 100);
      html += `<i style="--h:${h}%;--c:${pal[Math.floor(r() * pal.length)]}"></i>`;
    }
    el.innerHTML = html;
  });
  draw();
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 150); });
}

// ---------- A continuous, rounded sound signature beside the wordmark ----------
function initEqLive() {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  $$('.eq--live').forEach((eq) => {
    eq.classList.add('eq--wave');
    eq.setAttribute('aria-hidden', 'true');
    const base = [18, 38, 63, 82, 96, 82, 63, 38, 18];
    eq.innerHTML = `<svg viewBox="0 0 180 104" focusable="false" aria-hidden="true">${base.map((h, i) =>
      `<rect x="${i * 20 + 3}" y="${52 - h / 2}" width="14" height="${h}" rx="7" fill="${i === 4 ? C.ink : C.hot}"/>`).join('')}</svg>`;
    const bars = [...eq.querySelectorAll('rect')];
    const hero = eq.closest('.hero');
    let visible = false, frame = 0, last = 0, phase = 0, energy = 0;
    const draw = (values) => bars.forEach((bar, i) => {
      bar.setAttribute('height', values[i].toFixed(2));
      bar.setAttribute('y', (52 - values[i] / 2).toFixed(2));
    });
    const tick = (now) => {
      const dt = last ? Math.min((now - last) / 1000, .04) : 0;
      last = now;
      const target = hero?.classList.contains('is-playing') ? 1 : 0;
      energy += (target - energy) * (1 - Math.exp(-dt * 5));
      phase += dt * (3.6 + energy * 1.8);
      draw(base.map((h, i) => {
        const wave = (Math.sin(phase - i * .62) + 1) / 2;
        const overtone = (Math.sin(phase * 1.7 + i * .45) + 1) / 2;
        return 14 + (h - 14) * (.52 + wave * .33 + overtone * .10 + energy * .05);
      }));
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); last = 0;
      if (motion.matches) draw(base);
      else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(eq);
    } else { visible = true; sync(); }
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
  });
}

// ---------- Форма заявки ----------
function initForm() {
  const form = $('[data-form]');
  if (!form) return;
  const done = $('[data-done]');
  const status = $('[data-status]');
  const submit = $('[data-submit]');
  const submitLabel = submit.innerHTML;
  submit.disabled = false;

  // Кнопки «Нужна детская песня» и т.п. — предвыбор типа проекта
  $$('[data-kind]').forEach((a) => {
    if (a.tagName !== 'A') return;
    a.addEventListener('click', () => {
      const input = form.querySelector(`input[name="kind"][value="${a.dataset.kind}"]`);
      if (input) input.checked = true;
    });
  });

  const rules = {
    name: (v) => (v.trim().length < 2 ? 'Напишите, как к вам обращаться.' : ''),
    contact: (v) => {
      const s = v.trim();
      if (!s) return 'Введите пример телефона, ника в Telegram или почты.';
      const digits = s.replace(/\D/g, '');
      const isPhone = /^[+\d\s()-]+$/.test(s) && digits.length >= 10 && digits.length <= 15;
      const isTg = /^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(s) || /^(https?:\/\/)?t\.me\/[a-zA-Z0-9_]{5,32}\/?$/.test(s);
      const isMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
      return isPhone || isTg || isMail ? '' : 'Проверьте контакт: нужен номер телефона (от 10 цифр), @ник в Telegram или почта.';
    },
  };

  const check = (name) => {
    const input = form.elements[name];
    const msg = rules[name](input.value);
    const field = input.closest('.field');
    field.classList.toggle('is-invalid', !!msg);
    input.setAttribute('aria-invalid', String(!!msg));
    $(`#f-${name}-err`).textContent = msg;
    return !msg;
  };
  Object.keys(rules).forEach((n) => {
    form.elements[n].addEventListener('blur', () => { if (form.elements[n].value) check(n); });
    form.elements[n].addEventListener('input', () => { if (form.elements[n].closest('.field').classList.contains('is-invalid')) check(n); });
  });

  const setStatus = (text, isError) => { status.textContent = text; status.classList.toggle('is-error', !!isError); };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const bad = Object.keys(rules).filter((n) => !check(n));
    if (bad.length) { form.elements[bad[0]].focus(); setStatus('Поправьте отмеченные поля.', true); return; }

    submit.disabled = true;
    submit.classList.add('is-loading');
    submit.innerHTML = 'Проверяем… <svg class="ic" aria-hidden="true"><use href="#i-star"/></svg>';
    setStatus('');

    try {
      await new Promise((resolve) => setTimeout(resolve, 220));
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch {
      setStatus('Не получилось. Поля сохранились. Попробуйте ещё раз.', true);
    } finally {
      submit.disabled = false;
      submit.classList.remove('is-loading');
      submit.innerHTML = submitLabel;
    }
  });

  $('[data-again]')?.addEventListener('click', () => {
    form.reset();
    form.hidden = false;
    done.hidden = true;
    setStatus('');
    form.elements.name.focus();
  });
}

// ---------- Ховер «полосы» на всём, что кликается (стили .fx в style.css) ----------
function initStripes(root = document) {
  $$('.btn, .chip span, .filters button, .nav__links a, .foot__links a', root).forEach((el) => {
    if (el.classList.contains('fx-host')) return;
    el.classList.add('fx-host');
    el.insertAdjacentHTML('beforeend', '<b class="fx" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></b>');
  });
}

// ---------- Бумбокс: ноты и ключи из динамиков, кассета со случайным артистом ----------
const NOTE_SHAPES = [
  (c) => `<svg viewBox="0 0 40 80"><path d="M20 70C14 74 8 70 11 65c2-3 7-2 7 2L16 12c0-9 11-9 9 1-2 10-18 17-18 32 0 13 20 15 24 4 3-9-8-15-14-10-5 4-2 12 4 12" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13" cy="67" r="4.5" fill="${c}"/></svg>`,
  (c) => `<svg viewBox="0 0 40 48"><ellipse cx="14" cy="38" rx="11" ry="8" transform="rotate(-20 14 38)" fill="${c}"/><rect x="21" y="3" width="5.5" height="36" rx="2.75" fill="${c}"/><path d="M24 3c9 2 14 8 13 17-3-6-7-8-13-8z" fill="${c}"/></svg>`,
  (c) => `<svg viewBox="0 0 52 48"><ellipse cx="11" cy="39" rx="10" ry="7.5" transform="rotate(-20 11 39)" fill="${c}"/><ellipse cx="39" cy="33" rx="10" ry="7.5" transform="rotate(-20 39 33)" fill="${c}"/><rect x="17" y="8" width="5" height="32" rx="2.5" fill="${c}"/><rect x="45" y="2" width="5" height="32" rx="2.5" fill="${c}"/><path d="M17 8 50 2v9L17 17z" fill="${c}"/></svg>`,
];

function initBoombox() {
  const box = $('[data-boombox]');
  if (!box) return;

  // Кассета: случайный учебный пример при каждой загрузке
  const name = $('[data-boombox-name]', box);
  const artists = WORKS.filter((w) => w.kind === 'artist').map((w) => w.client);
  const artist = artists[Math.floor(Math.random() * artists.length)].toUpperCase();
  // Длинное имя из двух слов — в две строки, иначе на кассете будет слишком мелко
  const lines = artist.length > 12 && artist.includes(' ') ? artist.split(' ') : [artist];
  const base = lines.length > 1 ? 14 : 19;
  name.innerHTML = lines.map((l, i) => `<tspan x="300" dy="${lines.length > 1 ? (i ? '1.1em' : '-0.55em') : 0}">${esc(l)}</tspan>`).join('');
  const fit = () => {
    name.setAttribute('font-size', String(base));
    const w = Math.max(...$$('tspan', name).map((t) => t.getComputedTextLength()));
    if (w > 110) name.setAttribute('font-size', String(Math.floor((base * 110) / w * 10) / 10));
  };
  fit();
  document.fonts?.ready.then(fit);

  // Тап на сенсорных экранах открывает/закрывает отсек
  box.addEventListener('click', () => box.classList.toggle('is-open'));

  if (reduceMotion) return;

  // Ноты и скрипичные ключи из динамиков — только пока бумбокс на экране
  const fx = $('[data-boombox-fx]', box);
  const svg = $(':scope > svg', box);
  const colors = [C.lemon, C.paper, C.sky, C.grass, C.ink];
  let timer = null;
  const spawn = () => {
    const open = box.matches(':hover') || box.classList.contains('is-open');
    const r = svg.getBoundingClientRect(), b = box.getBoundingClientRect();
    const k = r.width / 600;
    const left = Math.random() < 0.5;
    const x = r.left - b.left + (left ? 126 : 474) * k;
    const y = r.top - b.top + 120 * k;
    const el = document.createElement('span');
    const size = (open ? 22 : 18) + Math.random() * 14;
    el.style.width = size + 'px';
    el.innerHTML = NOTE_SHAPES[Math.floor(Math.random() * NOTE_SHAPES.length)](colors[Math.floor(Math.random() * colors.length)]);
    fx.append(el);
    const dx = (left ? -1 : 1) * (20 + Math.random() * 70);
    const dy = -(110 + Math.random() * 110);
    const rot = Math.random() * 60 - 30;
    el.animate([
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(0) rotate(${rot}deg)`, opacity: 1 },
      { transform: `translate(${x + dx * 0.4}px, ${y + dy * 0.35}px) translate(-50%, -50%) scale(1) rotate(${rot * 0.3}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${x + dx}px, ${y + dy}px) translate(-50%, -50%) scale(.7) rotate(${-rot}deg)`, opacity: 0 },
    ], { duration: 1800 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
    timer = setTimeout(spawn, open ? 200 + Math.random() * 120 : 600 + Math.random() * 500);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !timer) spawn();
    if (!e.isIntersecting) { clearTimeout(timer); timer = null; }
  }).observe(box);
}

// Конфетти из кругов и пилюль — единственный праздничный момент, только после успешной заявки.
function celebrate() {
  const box = $('[data-confetti]');
  if (!box || reduceMotion) return;
  box.innerHTML = '';
  const r = rng(String(Date.now()));
  const pal = [C.lemon, C.sky, C.paper, C.pink, C.sun];
  for (let i = 0; i < 30; i++) {
    const b = document.createElement('span');
    b.className = 'bit ' + (r() > 0.5 ? 'bit--dot' : 'bit--pill');
    b.style.left = `${r() * 100}%`;
    b.style.setProperty('--w', `${18 + r() * 34}px`);
    b.style.setProperty('--c', pal[Math.floor(r() * pal.length)]);
    b.style.setProperty('--r', `${r() * 80 - 40}deg`);
    b.style.setProperty('--d', `${2.2 + r() * 2.2}s`);
    b.style.animationDelay = `${r() * 0.9}s`;
    box.append(b);
  }
  setTimeout(() => { box.innerHTML = ''; }, 6000);
}

document.addEventListener('DOMContentLoaded', () => {
  renderClients();
  renderWorks();
  renderTeam();
  initFilters();
  initRecord();
  initNav();
  initEq();
  initEqLive();
  initStripes(); // до initForm: форма запоминает разметку кнопки вместе с полосами
  initForm();
  initBoombox();
});

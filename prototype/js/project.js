
/* Additional LABA pages. The demo has no network submission. */
const pageParams = new URLSearchParams(location.search);
const kindNames = { kids: 'Детский проект', brand: 'Бренд', artist: 'Артист', other: 'Другое' };

function casePlayer(work) {
  if (!work.audio && work.id !== 'demo-series-a') return listenHTML(work);
  const demo = !work.audio;
  return `<section class="case-player" aria-label="Прослушивание">
    <strong>${demo ? 'Демо «Нейтральная петля»' : 'Фрагмент работы'}</strong>
    <p>${demo ? 'Оригинальное синтезированное аудио для проверки плеера. Фрагмент создан для этого учебного примера.' : 'Звук включается по нажатию.'}</p>
    <div class="case-player__controls">
      <button class="btn btn--ink" type="button" data-play>Слушать фрагмент</button>
      <span data-time aria-label="Позиция воспроизведения">${demo ? '0:00 / 0:08' : '0:00'}</span>
    </div>
    <progress data-progress max="1" value="0" aria-label="Ход воспроизведения"></progress>
    <p data-player-status role="status"></p>
    <audio preload="none" src="${esc(work.audio || 'assets/demo-loop.wav')}"></audio>
  </section>`;
}
function initCase() {
  const box = $('[data-case]');
  if (!box) return;
  const work = WORKS.find((item) => item.id === pageParams.get('id'));
  const back = $('[data-catalog-return]');
  if (!work) {
    box.innerHTML = '<div class="work-missing"><h1 id="work-title">Работа не найдена</h1><p>Откройте каталог и выберите работу.</p></div>';
    return;
  }
  const category = pageParams.get('category');
  if (category === 'all' || Object.hasOwn(KINDS, category)) {
    back.href = `works.html?return=${encodeURIComponent(work.id)}${category === 'all' ? '' : '#' + category}`;
  }
  document.title = `${work.client} - ЛАБА`;
  const cover = work.cover
    ? `<img src="${esc(work.cover)}" alt="" width="600" height="600">`
    : coverSVG(work);
  box.innerHTML = `<article class="work-layout">
    <div class="work-art">${cover}</div>
    <div class="work-title">
      <p class="work-kind">${esc(KINDS[work.kind].short)}</p>
      <h1 id="work-title">${esc(work.client)}</h1>
      ${work.title ? `<p>${esc(work.title)}</p>` : ''}
    </div>
    <div class="work-audio">${casePlayer(work)}</div>
    <div class="work-context">
      <h2>Задача</h2><p>${esc(work.task)}</p>
      <h2>Состав работ в примере</h2>
      <ul class="card__roles">${work.roles.map((role) => `<li>${esc(role)}</li>`).join('')}</ul>
    </div>
  </article>
  <section class="case-next">
    <h2>Нужна музыка для похожей задачи?</h2>
    <a class="btn btn--hot" href="brief.html?work=${encodeURIComponent(work.id)}">Обсудить похожий проект</a>
  </section>`;
  const audio = $('audio', box);
  if (!audio) return;
  const play = $('[data-play]', box), progress = $('[data-progress]', box), time = $('[data-time]', box), status = $('[data-player-status]', box);
  const fmt = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const readyLabel = 'Слушать фрагмент';
  const unavailable = () => {
    play.textContent = 'Повторить';
    play.removeAttribute('aria-disabled');
    status.textContent = 'Фрагмент недоступен. Попробуйте ещё раз.';
  };
  play.addEventListener('click', async () => {
    if (play.getAttribute('aria-disabled') === 'true') return;
    if (!audio.paused) { audio.pause(); return; }
    $$('audio').forEach((item) => { if (item !== audio) item.pause(); });
    if (audio.error) audio.load();
    status.textContent = 'Загружаем фрагмент.';
    play.setAttribute('aria-disabled', 'true');
    try {
      await audio.play();
      status.textContent = 'Фрагмент играет.';
    } catch { unavailable(); }
    finally { play.removeAttribute('aria-disabled'); }
  });
  audio.addEventListener('playing', () => { play.textContent = 'Пауза'; status.textContent = 'Фрагмент играет.'; });
  audio.addEventListener('pause', () => {
    if (audio.ended || audio.error) return;
    play.textContent = 'Продолжить';
    status.textContent = 'На паузе.';
  });
  audio.addEventListener('ended', () => { play.textContent = readyLabel; status.textContent = 'Фрагмент закончился.'; });
  audio.addEventListener('error', unavailable);
  audio.addEventListener('timeupdate', () => {
    if (!Number.isFinite(audio.duration)) return;
    progress.value = audio.currentTime / audio.duration;
    time.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
  });
  window.addEventListener('pagehide', () => audio.pause());
}

function initBrief() {
  const form = $('[data-brief]');
  if (!form) return;
  const status = $('[data-brief-status]'), done = $('[data-brief-done]'), submit = $('[data-brief-submit]'), fail = $('[data-brief-fail]');
  const fields = form.elements;
  const from = WORKS.find((work) => work.id === pageParams.get('work'));
  const reference = $('[data-reference]');
  if (from) {
    fields.kind.value = from.kind;
    reference.hidden = false;
    $('[data-reference-name]').textContent = 'Учебный пример: ' + from.client;
  } else if (Object.hasOwn(kindNames, pageParams.get('kind'))) fields.kind.value = pageParams.get('kind');
  $('[data-remove-reference]').addEventListener('click', () => {
    reference.hidden = true;
    pageParams.delete('work');
    history.replaceState(null, '', location.pathname + (pageParams.size ? '?' + pageParams : ''));
    fields.task.focus();
  });
  const errors = {
    kind: () => Object.hasOwn(kindNames, fields.kind.value) ? '' : 'Выберите тип проекта.',
    task: () => fields.task.value.trim() ? '' : 'Напишите, для чего нужна музыка.',
    contact: () => {
      const value = fields.contact.value.trim();
      const digits = value.replace(/\D/g, '');
      const ok = (/^[+\d\s()-]+$/.test(value) && digits.length >= 10 && digits.length <= 15)
        || /^@[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(value)
        || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      return ok ? '' : 'Укажите телефон, @ник в Telegram или почту.';
    },
    url: () => {
      if (!fields.url.value.trim()) return '';
      try { if (/^https?:$/.test(new URL(fields.url.value.trim()).protocol)) return ''; } catch {}
      return 'Добавьте ссылку, которая начинается с https:// или http://.';
    },
  };
  function validate(name) {
    const input = fields[name];
    const error = errors[name]();
    input.setAttribute('aria-invalid', String(Boolean(error)));
    document.getElementById(input.id + '-error').textContent = error;
    return !error;
  }
  Object.keys(errors).forEach((name) => {
    const input = fields[name];
    const repair = () => { if (input.getAttribute('aria-invalid') === 'true') validate(name); };
    input.addEventListener('input', repair);
    input.addEventListener('change', repair);
  });
  let pending = false;
  submit.disabled = false;
  function showFailure() {
    status.dataset.error = 'true';
    status.textContent = 'Демо-сбой. Введённое осталось на месте. Нажмите «Повторить».';
    submit.textContent = 'Повторить';
    submit.focus();
  }
  fail.addEventListener('click', showFailure);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (pending) return;
    const invalid = Object.keys(errors).filter((name) => !validate(name));
    if (invalid.length) {
      status.dataset.error = 'true';
      status.textContent = 'Проверьте отмеченные поля.';
      fields[invalid[0]].focus();
      return;
    }
    pending = true;
    status.dataset.error = 'false';
    status.textContent = 'Проверяем бриф…';
    submit.disabled = true;
    fail.disabled = true;
    try {
      await new Promise((resolve) => setTimeout(resolve, 250));
      status.textContent = '';
      form.hidden = true;
      done.hidden = false;
      done.focus();
      submit.textContent = 'Проверить заявку';
    } finally {
      pending = false;
      submit.disabled = false;
      fail.disabled = false;
    }
  });
  $('[data-brief-back]').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    fields.task.focus();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initCase();
  initBrief();
});


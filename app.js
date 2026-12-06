'use strict';
/* SlavaOS 13.0 — квест-обновление. Настройки — в config.js */

const C = window.CONFIG;
const $ = (sel, root = document) => root.querySelector(sel);
const norm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const ALPH = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';

/* ===== состояние (хранится в телефоне) ===== */
const KEY = 'slavaos13';
const fresh = () => ({ level: 0, startedAt: null, levelStartedAt: null, finishedAt: null, stormAt: null });
let state;
try { state = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { state = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

/* ===== звук ===== */
let actx = null;
function unlockAudio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  if (actx && actx.state === 'suspended') actx.resume();
}
document.addEventListener('pointerdown', unlockAudio, { passive: true });
function tone(f, dur, type = 'sine', vol = .14, when = 0) {
  if (!actx) return;
  const t = actx.currentTime + when, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + .02);
}
const sfx = {
  tap: () => tone(900, .05, 'square', .04),
  ok: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, 'triangle', .14, i * .08)),
  err: () => { tone(180, .18, 'sawtooth', .1); tone(140, .22, 'sawtooth', .1, .1); },
  ping: () => tone(1320, .12, 'sine', .12),
  win: () => [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 6 ? .8 : .18, 'triangle', .16, i * .13)),
};

/* ===== экран не гаснет ===== */
async function keepAwake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.startedAt && !state.finishedAt) keepAwake(); });

/* ===== общие элементы ===== */
function fail(node) { sfx.err(); node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); }

function codeBox(parent, expected, onOk, placeholder = 'Введи код') {
  const w = document.createElement('div');
  w.className = 'codebox';
  w.innerHTML = `<input class="input" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="${placeholder}"><button class="btn" type="button">OK</button>`;
  const inp = $('input', w), list = [].concat(expected).map(norm);
  const check = () => { if (list.includes(norm(inp.value))) { inp.blur(); onOk(); } else { fail(w); inp.select(); } };
  $('button', w).onclick = check;
  inp.onkeydown = e => { if (e.key === 'Enter') check(); };
  parent.appendChild(w);
  return w;
}

function modal(html, buttons = [{ text: 'Понятно' }]) {
  const ov = $('#modal');
  ov.innerHTML = `<div class="sheet">${html}<div class="btns"></div></div>`;
  const box = $('.btns', ov);
  buttons.forEach(({ text, cls = '', onClick }) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text;
    b.onclick = () => { if (onClick && onClick() === false) return; ov.classList.remove('open'); };
    box.appendChild(b);
  });
  ov.classList.add('open');
  return ov;
}

function toast(text, ms = 1200) {
  const t = $('#toast');
  t.innerHTML = text; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), ms);
}

function confetti(ms = 4000) {
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const ctx = c.getContext('2d'), d = devicePixelRatio || 1;
  c.width = innerWidth * d; c.height = innerHeight * d;
  const cols = ['#8b5cff', '#00e0ff', '#3ee07f', '#ffd60a', '#ff4d6d', '#ffffff'];
  const P = Array.from({ length: 170 }, () => ({
    x: Math.random() * c.width, y: -Math.random() * c.height * .6,
    vx: (Math.random() - .5) * 4 * d, vy: (2 + Math.random() * 4) * d,
    s: (5 + Math.random() * 7) * d, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
    col: cols[Math.random() * cols.length | 0],
  }));
  const end = performance.now() + ms;
  (function loop(t) {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of P) {
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (p.y > c.height && t < end) { p.y = -20; p.x = Math.random() * c.width; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
    }
    if (t < end + 3500) requestAnimationFrame(loop); else c.remove();
  })(performance.now());
}

/* ===== викторина (используют уровни 2 и 9) ===== */
function quiz(root, questions, { onRight, onDone } = {}) {
  let i = 0;
  const show = () => {
    const q = questions[i];
    root.innerHTML = `<div class="qcount">Вопрос ${i + 1} из ${questions.length}</div>
      ${q.emoji ? `<div class="qemoji">${q.emoji}</div>` : ''}
      <div class="qtext">${q.q}</div><div class="opts"></div>`;
    const box = $('.opts', root);
    shuffle(q.options.map((text, k) => ({ text, right: k === 0 }))).forEach(o => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = o.text;
      b.onclick = () => {
        if (b.disabled) return;
        if (o.right) {
          b.classList.add('right'); sfx.ping(); box.querySelectorAll('button').forEach(x => x.disabled = true);
          onRight && onRight(i);
          setTimeout(() => { i++; i < questions.length ? show() : onDone(); }, 650);
        } else { b.classList.add('wrong'); b.disabled = true; fail(b); }
      };
      box.appendChild(b);
    });
  };
  show();
}

/* ======================================================
   УРОВНИ
   ====================================================== */
const LEVELS = [

/* 1 — убегающая кнопка + капча */
{
  place: '📍 Где угодно',
  hint: 'Кнопка убегает только несколько раз. Тыкай быстро! В капче выбери всех лам 🦙 — и только их.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>Нажми «Установить»</h2>
      <p class="muted" id="msg">Обновление скачано. Осталось только нажать.</p>
      <div class="arena" id="arena"><button class="btn big" id="inst" type="button" style="width:auto">Установить</button></div></div>`;
    const msgs = ['Эй, не так быстро 😏', 'Мимо!', 'Реакция как у бота?', 'Почти!', 'Ну ты упорный 😅', 'Ладно, лови…'];
    const btn = $('#inst', s), arena = $('#arena', s), msg = $('#msg', s);
    let dodges = 0, ready = false;
    btn.addEventListener('pointerdown', () => {
      if (dodges >= msgs.length) { ready = true; return; }
      const r = arena.getBoundingClientRect(), bw = btn.offsetWidth, bh = btn.offsetHeight;
      btn.style.left = (bw / 2 + Math.random() * (r.width - bw)) + 'px';
      btn.style.top = (bh / 2 + Math.random() * (r.height - bh)) + 'px';
      msg.textContent = msgs[dodges++]; sfx.tap();
    });
    btn.addEventListener('click', () => { if (ready) captcha(); });

    function captcha() {
      sfx.ping();
      const L = 'LLAMA';
      const animals = [L, L, L, '🦙', '🦙', '🐑', '🐐', '🐪', '🦄'];
      const draw = () => {
        const items = shuffle(animals);
        s.innerHTML = `<div class="card anim-in"><h2>Проверка: ты не бот?</h2>
          <p>Выбери <b>все</b> картинки с <b>ламой с припасами</b>. Только с ней.</p>
          <div class="capgrid">${items.map((a, k) => `<button type="button" data-k="${k}">${a === L ? '<img src="img/llama.png" alt="">' : a}</button>`).join('')}</div>
          <button class="btn big" id="cok" type="button">Подтвердить</button></div>`;
        s.querySelectorAll('.capgrid button').forEach(b => b.onclick = () => { b.classList.toggle('sel'); sfx.tap(); });
        $('#cok', s).onclick = () => {
          const sel = [...s.querySelectorAll('.capgrid button')].map((b, k) => b.classList.contains('sel') === (items[k] === L));
          if (sel.every(Boolean)) done();
          else { fail($('.capgrid', s)); setTimeout(draw, 500); }
        };
      };
      draw();
    }
  },
},

/* 2 — Фортнайт по эмодзи */
{
  place: '📍 Где угодно',
  hint: 'Всё из Фортнайта. Неправильный ответ ничего не ломает — просто пробуй другой.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>🎮 Проверка скилла</h2><p class="muted">SlavaOS ставится только настоящим игрокам. Угадай по эмодзи.</p><div id="q"></div></div>`;
    quiz($('#q', s), [
      { emoji: '🍌🕺', q: 'Кто это?', options: ['Пили (Peely)', 'Джонси (Jonesy)', 'Фишстик (Fishstick)', 'Мидас (Midas)'] },
      { emoji: '🚌🎈🪂', q: 'С чего начинается каждый матч?', options: ['Боевой автобус', 'Дирижабль', 'Шаттл', 'Поезд'] },
      { emoji: '🦙📦', q: 'Что это за зверь?', options: ['Лама с припасами', 'Сундук', 'Капсула снабжения', 'Тайник'] },
      { emoji: '🌀🟣⏳', q: 'Что сужается и бьёт по здоровью?', options: ['Шторм', 'Рифт', 'Лава', 'Туман'] },
      { emoji: '🏙️↗️', q: 'Какая это локация?', options: ['Tilted Towers', 'Pleasant Park', 'Retail Row', 'Salty Springs'] },
      { emoji: '👑#1', q: 'Что пишут, когда ты остался последним?', options: ['Victory Royale', 'Battle Pass', 'Zero Build', 'Creative'] },
    ], { onDone: done });
  },
},

/* 3 — пазл из фото ящика с ложками */
{
  place: '🏠 Дома',
  hint: 'Нажми на один кусочек, потом на другой — они поменяются местами. Собери картинку и подумай, где это.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>🧩 Битый файл</h2>
      <p>При загрузке картинка рассыпалась. Собери её: нажимай на два кусочка, и они меняются местами.</p>
      <div class="puzzle" id="pz"></div><div id="after"></div></div>`;
    const pz = $('#pz', s);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement('canvas');
      cv.width = cv.height = 720;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 720, 720);
      start(cv.toDataURL('image/jpeg', .85));
    };
    img.onerror = () => start(C.puzzleImage);
    img.src = C.puzzleImage;

    function start(src) {
      let order;
      do { order = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]); } while (order.filter((v, k) => v === k).length > 2);
      let sel = null;
      const draw = () => {
        pz.innerHTML = order.map((t, k) => `<div data-k="${k}" style="background-image:url('${src}');background-position:${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%"></div>`).join('');
        pz.querySelectorAll('div').forEach(d => d.onclick = () => {
          const k = +d.dataset.k;
          if (sel === null) { sel = k; d.classList.add('sel'); sfx.tap(); return; }
          [order[sel], order[k]] = [order[k], order[sel]]; sel = null; sfx.tap(); draw();
          if (order.every((v, i) => v === i)) solved();
        });
      };
      draw();
    }
    function solved() {
      pz.classList.add('done'); pz.querySelectorAll('div').forEach(d => d.onclick = null); sfx.ping();
      $('#after', s).innerHTML = `<p><b>Файл восстановлен.</b> Узнаёшь место? Там тебя ждёт записка — без неё следующий уровень не пройти.</p>
        <button class="btn big okc" type="button" id="nx">Записка у меня ✅</button>`;
      $('#nx', s).onclick = done;
    }
  },
},

/* 4 — верстак Майнкрафта */
{
  place: '🏠 Дома',
  hint: 'Кто в Майнкрафте сделан из снега, а голова у него — тыква? Его строят столбиком: снизу вверх. Выбери блок внизу, потом нажми на клетку верстака. Нажмёшь ещё раз — клетка очистится.',
  render(s, done) {
    const items = [['🎃', 'Тыква'], ['❄️', 'Снег'], ['🪵', 'Палка'], ['🪨', 'Камень'], ['💎', 'Алмаз'], ['🧱', 'Кирпич']];
    const grid = Array(9).fill('');
    let cur = '🎃';
    s.innerHTML = `<div class="card mc"><h2>⛏️ Верстак</h2>
      <p>Скрафти того, кто загадан в записке из ящика с ложками. Он подскажет, куда идти дальше.</p>
      <div class="craft"><div class="cgrid" id="cg"></div><div class="arrow">➜</div><div class="cres" id="res"></div></div>
      <div class="palette" id="pal"></div>
      <button class="btn big" type="button" id="go">Скрафтить</button><div id="after"></div></div>`;
    const cg = $('#cg', s), pal = $('#pal', s);
    const drawGrid = () => { cg.innerHTML = grid.map((v, k) => `<button type="button" data-k="${k}">${v}</button>`).join(''); cg.querySelectorAll('button').forEach(b => b.onclick = () => { const k = +b.dataset.k; grid[k] = grid[k] === cur ? '' : cur; sfx.tap(); drawGrid(); }); };
    const drawPal = () => { pal.innerHTML = items.map(([e, n]) => `<button type="button" class="${e === cur ? 'sel' : ''}" data-e="${e}"><b>${e}</b>${n}</button>`).join(''); pal.querySelectorAll('button').forEach(b => b.onclick = () => { cur = b.dataset.e; sfx.tap(); drawPal(); }); };
    drawGrid(); drawPal();

    // рецепт: столбик сверху вниз — тыква, снег, снег (в любом столбце)
    const ok = () => [0, 1, 2].some(col => grid.every((v, k) => (k % 3 === col ? v === ['🎃', '❄️', '❄️'][Math.floor(k / 3)] : v === '')));
    $('#go', s).onclick = () => {
      if (!ok()) { fail(cg); $('#res', s).textContent = '❌'; setTimeout(() => $('#res', s).textContent = '', 700); return; }
      $('#res', s).textContent = '☃️'; sfx.ping();
      $('#go', s).remove();
      $('#after', s).innerHTML = `<p style="margin-top:14px"><b>Снежный голем создан!</b> Голем тает в тепле. Есть дома место, где всегда зима? Загляни туда — там следующая записка.</p>
        <button class="btn big okc" type="button" id="nx">Нашёл записку ✅</button>`;
      $('#nx', s).onclick = done;
    };
  },
},

/* 5 — шифр Цезаря */
{
  place: '🏠 Дома',
  hint: `Ключ = твой возраст минус 10. Поставь ползунок на это число. Ищи букву из записки в верхнем ряду клетки, под ней — настоящая буква.`,
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>🔐 Шифровка</h2>
      <p>В записке из холодильника — зашифрованное сообщение. Крути ползунок, пока не найдёшь ключ. Верх клетки — буква из записки, низ — настоящая.</p>
      <div class="slider"><span>Ключ</span><input type="range" min="0" max="31" value="0" id="sh"><output id="shv">0</output></div>
      <div class="decoder" id="dec"></div>
      <p class="small muted">Напиши расшифровку целиком:</p></div>`;
    const dec = $('#dec', s), sh = $('#sh', s), shv = $('#shv', s);
    const draw = () => { const k = +sh.value; shv.textContent = k; dec.innerHTML = [...ALPH].map((ch, i) => `<div><span class="t">${ch}</span><span class="b">${ALPH[(i - k + 32) % 32]}</span></div>`).join(''); };
    sh.oninput = () => { draw(); sfx.tap(); };
    draw();
    codeBox($('.card', s), C.cipherPlain, done, 'Расшифровка');
  },
},

/* 6 — терминал на компе */
{
  place: '💻 Комп папы',
  hint: 'Терминал пишет, сколько цифр стоят на своём месте 🟢 и сколько есть, но не там 🟡. Меняй по одной цифре и смотри, что изменилось.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>💻 Секретный терминал</h2>
      <p>Шифровка не врёт. Набери на компе папы этот адрес:</p>
      <div class="url">${C.siteUrl}/pc</div>
      <p style="margin-top:12px">Взломай терминал — он выдаст код. Введи его сюда.</p></div>`;
    codeBox($('.card', s), C.codes.pc, done, 'Код с терминала');
  },
},

/* 7 — ванная, под ковриком */
{
  place: '🏠 Дома',
  hint: 'На тебя встают мокрыми ногами после душа. Это коврик в ванной — подними его.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>📡 Перехват</h2>
      <p>Терминал передал координаты:</p>
      <p class="riddle">Ты встаёшь на меня<br>мокрыми ногами,<br>я не пол и не кровать.<br>Подними меня руками —<br>будет чем тачку открывать 🔑</p>
      <p>Там же записка с кодом.</p></div>`;
    codeBox($('.card', s), C.codes.mat, done);
  },
},

/* 8 — Лексус */
{
  place: '🚗 Машина',
  hint: 'Возьми ключи из-под коврика. Открой Лексус кнопкой и загляни в бардачок перед пассажирским сиденьем.',
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>🚗 Тачка ждёт</h2>
      <p>Одевайся, бери ключи и иди к Лексусу. Открой его и загляни в <b>бардачок</b>. Там карточка с кодом.</p>
      <p class="muted small">Заводить не надо, просто открыть 😉 Потом закрой машину.</p></div>`;
    codeBox($('.card', s), C.codes.glovebox, done);
  },
},

/* 9 — МТБ-викторина → пароль для Озона */
{
  place: '🚗 Машина / по пути',
  hint: 'Неправильный ответ ничего не ломает — пробуй другой. За каждый верный ответ открывается буква пароля.',
  render(s, done) {
    const pw = [...C.ozonPassword];
    s.innerHTML = `<div class="card"><h2>🚵 Райдерский допуск</h2>
      <p class="muted">Каждый верный ответ открывает букву пароля.</p>
      <div class="pw">${pw.map(() => '<span></span>').join('')}</div><div id="q"></div></div>`;
    const spans = s.querySelectorAll('.pw span');
    quiz($('#q', s), [
      { q: 'Подседельный штырь, который опускается кнопкой на руле, — это…', options: ['Дропер', 'Шифтер', 'Кассета', 'Флэт'] },
      { q: 'Езда на заднем колесе БЕЗ кручения педалей — это…', options: ['Мануал', 'Вилли', 'Банни-хоп', 'Стоппи'] },
      { q: 'Прыжок, когда байк отрывается от земли обоими колёсами без трамплина, — это…', options: ['Банни-хоп', 'Барспин', 'Тейлвип', 'Бэкфлип'] },
      { q: 'Что такое «хардтейл»?', options: ['Байк без заднего амортизатора', 'Байк с двумя амортизаторами', 'Байк без тормозов', 'Шоссейный байк'] },
    ].slice(0, pw.length), {
      onRight: i => { spans[i].textContent = pw[i]; spans[i].classList.add('on'); },
      onDone: () => {
        $('#q', s).innerHTML = `<p style="margin-top:8px">Пароль получен. Иди в <b>пункт выдачи Озона</b> и скажи оператору:</p>
          <p style="font-size:20px;text-align:center"><b>«Посылка для SlavaOS. Пароль — ${C.ozonPassword}»</b></p>
          <button class="btn big okc" type="button" id="nx">Иду в Озон 🏃</button>`;
        $('#nx', s).onclick = done;
      },
    });
  },
},

/* 10 — Озон */
{
  place: '📦 Пункт Озона',
  hint: `Скажи оператору: «Посылка для SlavaOS. Пароль — ${C.ozonPassword}». Код — внутри посылки.`,
  render(s, done) {
    s.innerHTML = `<div class="card"><h2>📦 Дроп</h2>
      <p>Скажи оператору Озона:</p>
      <p style="font-size:20px;text-align:center"><b>«Посылка для SlavaOS. Пароль — ${C.ozonPassword}»</b></p>
      <p>В посылке — код. Введи его сюда.</p></div>`;
    codeBox($('.card', s), C.codes.ozon, done);
  },
},

/* 11 — «Шторм» на таймере: дойти до горки, пока не накрыло */
{
  place: '🛷 Двор',
  hint: 'Зимой туда идут с ледянками и ватрушками 🛷, а летом там пусто. Это место у тебя во дворе. Пакетик спрятан рядом — ищи что-то яркое.',
  render(s, done) {
    const total = Math.round(C.stormMinutes * 60);
    s.innerHTML = `<div class="card"><h2>🌪️ Шторм сужается!</h2>
      <p>Координаты безопасной зоны зашифрованы:</p>
      <p class="riddle">Вверх ползёшь — устанешь,<br>вниз — быстрее ветра станешь.<br>Летом скучно мне одной,<br>а зимой — весь двор со мной.</p>
      <p>В зоне спрятан пакетик с кодом. Успей, пока шторм не накрыл!</p>
      <div class="radar"><div class="storm" id="storm"></div><div class="sweep"></div><div class="dot"></div><div class="rlabel" id="tm">${fmt(total * 1000)}</div></div>
      <div class="hp"><span>HP</span><div class="hpbar"><i id="hp"></i></div><b id="hpv">100</b></div>
      <p class="status" id="st">Выйди на улицу и запусти шторм</p>
      <button class="btn big" type="button" id="run">🏃 Я на улице — запускай</button>
      <h3>Код из пакетика</h3></div>`;
    const st = $('#st', s), tm = $('#tm', s), storm = $('#storm', s), hpBar = $('#hp', s), hpv = $('#hpv', s);
    let timer = 0, lastSec = -1;
    const hpAt = over => Math.max(1, 100 - over * 2);   // после конца отсчёта шторм снимает 2 HP в секунду, но не убивает
    function frame() {
      const elapsed = Math.floor((Date.now() - state.stormAt) / 1000), left = total - elapsed;
      if (left === lastSec) return; lastSec = left;
      if (left > 0) {
        tm.textContent = fmt(left * 1000);
        storm.style.transform = `translate(-50%,-50%) scale(${.2 + .8 * left / total})`;
        st.textContent = left <= 30 ? '⚠️ Шторм почти здесь! Беги!' : '🏃 Беги к безопасной зоне';
        if (left <= 10) sfx.tap();
      } else {
        const hp = hpAt(-left);
        tm.textContent = '⚡ ШТОРМ';
        storm.style.transform = 'translate(-50%,-50%) scale(.2)';
        hpBar.style.transform = `scaleX(${hp / 100})`; hpv.textContent = hp;
        st.textContent = hp > 1 ? '⚡ Шторм накрыл! Теряешь HP' : '🩸 1 HP! Найди код — и ты спасён';
        if (-left % 3 === 0) sfx.err();
      }
    }
    function start() {
      const b = $('#run', s); if (b) b.remove();
      frame(); timer = setInterval(frame, 250);
    }
    $('#run', s).onclick = () => { state.stormAt = Date.now(); save(); sfx.ping(); start(); };
    if (state.stormAt) start();   // страницу перезагрузили — таймер продолжается
    codeBox($('.card', s), C.codes.hill, () => {
      clearInterval(timer);
      const left = state.stormAt ? total - Math.floor((Date.now() - state.stormAt) / 1000) : total;
      st.textContent = left > 0 ? '💪 Успел! Ни одного HP не потерял' : `😮‍💨 Выжил с ${hpAt(-left)} HP`;
      setTimeout(done, 900);
    });
    return () => clearInterval(timer);
  },
},

/* 12 — лабиринт-шахта с наклоном: 3 алмаза, лава, портал */
{
  place: '🏠 Дома',
  hint: 'Сначала собери 3 алмаза 💎 — они в тупиках. Портал 🟪 откроется только после этого. Лава 🟧 отправляет на старт: на поворотах тормози, наклоняя телефон в обратную сторону. Наклон не работает — веди пальцем: шар катится к пальцу.',
  render(s, done) {
    s.innerHTML = `<div class="card mc"><h2>⛏️ Шахта</h2>
      <p>Собери <b>3 алмаза</b> 💎 и докати шар до портала 🟪. Не упади в лаву 🟧 — она отправляет на спавн.</p>
      <div class="mhud"><span id="gems">💎 0 / 3</span><span id="deaths">🔥 0</span></div>
      <canvas id="maze"></canvas>
      <p class="small center" id="mmsg" style="min-height:1.4em;margin:0 0 8px"></p>
      <button class="btn big" type="button" id="tilt">📱 Включить наклон</button>
      <p class="small muted center" id="mm" style="margin-top:8px">Можно и пальцем: шар катится туда, куда ведёшь.</p></div>`;

    /* --- генерация лабиринта: 7×7 комнат → поле 15×15 --- */
    const R = 7, N = R * 2 + 1;
    const G = Array.from({ length: N }, () => Array(N).fill('#'));
    (function carve() {
      const st = [[1, 1]]; G[1][1] = '.';
      while (st.length) {
        const [x, y] = st[st.length - 1];
        const nb = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]).filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx > 0 && ny > 0 && nx < N - 1 && ny < N - 1 && G[ny][nx] === '#'; });
        if (!nb.length) { st.pop(); continue; }
        const [dx, dy] = nb[0]; G[y + dy / 2][x + dx / 2] = '.'; G[y + dy][x + dx] = '.'; st.push([x + dx, y + dy]);
      }
    })();
    const open = (x, y) => x >= 0 && y >= 0 && x < N && y < N && G[y][x] !== '#';
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // расстояния и «родители» от старта
    const dist = {}, par = {}, key = (x, y) => x + ',' + y;
    const q = [[1, 1]]; dist[key(1, 1)] = 0;
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (open(nx, ny) && dist[key(nx, ny)] === undefined) { dist[key(nx, ny)] = dist[key(x, y)] + 1; par[key(nx, ny)] = [x, y]; q.push([nx, ny]); } } }
    const deadEnds = [];
    for (let y = 1; y < N; y += 2) for (let x = 1; x < N; x += 2) if (!(x === 1 && y === 1) && DIRS.filter(([dx, dy]) => open(x + dx, y + dy)).length === 1) deadEnds.push([x, y]);
    deadEnds.sort((a, b) => (b[0] + b[1]) - (a[0] + a[1]) || dist[key(...b)] - dist[key(...a)]);
    const exit = deadEnds.shift() || [N - 2, N - 2];
    const gems = shuffle(deadEnds.filter(([x, y]) => dist[key(x, y)] > 6)).slice(0, 3);
    while (gems.length < 3 && deadEnds.length) { const d = deadEnds.pop(); if (!gems.includes(d)) gems.push(d); }
    // петли: пробиваем часть стен, чтобы появились обходные пути
    const walls = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (G[y][x] === '#' && ((x % 2 === 1 && y % 2 === 0 && open(x, y - 1) && open(x, y + 1)) || (x % 2 === 0 && y % 2 === 1 && open(x - 1, y) && open(x + 1, y)))) walls.push([x, y]);
    shuffle(walls).slice(0, 12).forEach(([x, y]) => { G[y][x] = '.'; });
    // лава: ставим на дороги, но так, чтобы до всех алмазов и портала оставался обход
    const lava = new Set();
    const reachable = () => {
      const seen = new Set([key(1, 1)]), qq = [[1, 1]];
      while (qq.length) { const [x, y] = qq.shift(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, kk = key(nx, ny); if (open(nx, ny) && !lava.has(kk) && !seen.has(kk)) { seen.add(kk); qq.push([nx, ny]); } } }
      return [exit, ...gems].every(c => seen.has(key(...c)));
    };
    const banned = new Set([key(1, 1), key(2, 1), key(1, 2), key(...exit), ...gems.map(c => key(...c))]);
    const cand = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (open(x, y) && !banned.has(key(x, y))) cand.push([x, y]);
    for (const c of shuffle(cand)) { if (lava.size >= 10) break; const kk = key(...c); lava.add(kk); if (!reachable()) lava.delete(kk); }
    const gemLeft = new Set(gems.map(c => key(...c)));

    /* --- холст --- */
    const cv = $('#maze', s), ctx = cv.getContext('2d'), dpr = devicePixelRatio || 1;
    const W = cv.getBoundingClientRect().width, cell = W / N;
    cv.style.height = W + 'px'; cv.width = cv.height = Math.round(W * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tex = document.createElement('canvas'); tex.width = tex.height = Math.round(W * dpr);
    const tc = tex.getContext('2d'); tc.setTransform(dpr, 0, 0, dpr, 0, 0);
    const px = cell / 4, pick = a => a[Math.random() * a.length | 0];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      tc.fillStyle = !open(x, y) ? pick(['#7d7d7d', '#6b6b6b', '#8f8f8f', '#5e5e5e'])
        : lava.has(key(x, y)) ? pick(['#ff6a00', '#ff8c1a', '#e84a00', '#ffb020'])
        : pick(['#2a1f17', '#241a13', '#30241a', '#211810']);
      tc.fillRect(x * cell + i * px, y * cell + j * px, px + .5, px + .5);
    }

    const ball = { x: 1.5 * cell, y: 1.5 * cell, vx: 0, vy: 0, r: cell * .27 };
    let ax = 0, ay = 0, base = null, tiltOn = false, touch = null, raf = 0, last = performance.now(), won = false, deaths = 0, frozen = 0, msgT = 0, warnT = 0;
    const msg = (t, ms = 1600) => { $('#mmsg', s).textContent = t; clearTimeout(msgT); msgT = setTimeout(() => { const m = $('#mmsg', s); if (m) m.textContent = ''; }, ms); };

    function onOri(e) {
      if (e.beta == null) return;
      if (!base) base = { b: e.beta, g: e.gamma };
      tiltOn = true;
      ax = clamp((e.gamma - base.g) / 20, -1, 1);
      ay = clamp((e.beta - base.b) / 20, -1, 1);
    }
    $('#tilt', s).onclick = async () => {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          if (await DeviceOrientationEvent.requestPermission() !== 'granted') throw new Error('no');
        }
        base = null; window.addEventListener('deviceorientation', onOri);
        $('#tilt', s).remove(); $('#mm', s).textContent = 'Наклон включён. Как держишь сейчас — это «ровно».';
      } catch { $('#mm', s).textContent = 'Наклон не разрешён — веди пальцем по полю.'; }
    };
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => { touch = pos(e); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (touch) touch = pos(e); });
    cv.addEventListener('pointerup', () => { touch = null; });
    cv.addEventListener('pointercancel', () => { touch = null; });

    const hits = (x, y) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => !open(Math.floor((x + a * ball.r) / cell), Math.floor((y + b * ball.r) / cell)));
    function step(t) {
      const dt = Math.min((t - last) / 1000, .033); last = t;
      if (frozen > t) { draw(t); raf = requestAnimationFrame(step); return; }
      let gx = ax, gy = ay;
      if (touch) { gx = clamp((touch.x - ball.x) / (cell * 2), -1, 1); gy = clamp((touch.y - ball.y) / (cell * 2), -1, 1); }
      else if (!tiltOn) { gx = gy = 0; }
      const A = cell * 20, V = cell * 8;
      ball.vx = clamp((ball.vx + gx * A * dt) * .988, -V, V);
      ball.vy = clamp((ball.vy + gy * A * dt) * .988, -V, V);
      const nx = ball.x + ball.vx * dt; if (hits(nx, ball.y)) ball.vx *= -.3; else ball.x = nx;
      const ny = ball.y + ball.vy * dt; if (hits(ball.x, ny)) ball.vy *= -.3; else ball.y = ny;
      const cx = Math.floor(ball.x / cell), cy = Math.floor(ball.y / cell), k = key(cx, cy);
      if (lava.has(k)) {
        deaths++; $('#deaths', s).textContent = '🔥 ' + deaths; sfx.err(); msg('🔥 Лава! Обратно на спавн');
        ball.x = ball.y = 1.5 * cell; ball.vx = ball.vy = 0; frozen = t + 600;
      } else if (gemLeft.has(k)) {
        gemLeft.delete(k); sfx.ping();
        $('#gems', s).textContent = `💎 ${3 - gemLeft.size} / 3`;
        msg(gemLeft.size ? `💎 Алмаз! Осталось ${gemLeft.size}` : '🟪 Портал открыт! Беги к нему');
      } else if (cx === exit[0] && cy === exit[1]) {
        if (!gemLeft.size && !won) { won = true; draw(t); setTimeout(done, 300); return; }
        if (gemLeft.size && t - warnT > 2500) { warnT = t; sfx.err(); msg(`Портал закрыт: собери ещё ${gemLeft.size} 💎`); }
      }
      draw(t);
      raf = requestAnimationFrame(step);
    }
    function diamond(x, y, r, col) {
      ctx.beginPath(); ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.15); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x - r * .35, y - r * .55, r * .3, r * .3);
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, W); ctx.drawImage(tex, 0, 0, W, W);
      // портал
      const [ex, ey] = exit, on = !gemLeft.size;
      ctx.fillStyle = on ? `rgba(160,60,255,${.6 + .3 * Math.sin(t / 200)})` : 'rgba(60,40,80,.9)';
      ctx.fillRect(ex * cell + 1, ey * cell + 1, cell - 2, cell - 2);
      ctx.strokeStyle = '#120022'; ctx.lineWidth = 2; ctx.strokeRect(ex * cell + 1, ey * cell + 1, cell - 2, cell - 2);
      // алмазы
      for (const g of gemLeft) { const [gx, gy] = g.split(',').map(Number); diamond((gx + .5) * cell, (gy + .5) * cell + Math.sin(t / 250 + gx) * 1.5, cell * .26, '#3ff0e0'); }
      // шар — эндер-жемчуг
      const { x, y, r } = ball;
      if (frozen > t) ctx.globalAlpha = .35 + .35 * Math.sin(t / 40);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#1f6f68'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r * .55, 0, Math.PI * 2); ctx.fillStyle = '#5ff2c8'; ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - r * .5, y - r * .5, r * .3, r * .3);
      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); clearTimeout(msgT); window.removeEventListener('deviceorientation', onOri); };
  },
},

/* 13 — фонарик: найти 4 символа PlayStation, собрать загадку */
{
  place: '🏠 Дома',
  hint: 'Ищи 4 цветных символа с кнопок геймпада: △ ○ ✕ □. Обманки серые. Веди пальцем медленно, рядами сверху вниз, и наводи фонарик прямо на символ. Когда соберёшь все 4 — подумай, о чём загадка: белая, с синим светом, в ней катки…',
  render(s, done) {
    const FR = [
      { sym: '△', col: '#3ee0a0', line: 'Белая, с синим светом,' },
      { sym: '○', col: '#ff5a6e', line: 'в катках с тобой зимой и летом.' },
      { sym: '✕', col: '#6aa8ff', line: 'Где я живу — есть ящик тайный,' },
      { sym: '□', col: '#ff8ae0', line: 'открой его: там лут легендарный.' },
    ];
    const DECOYS = ['▽', '◇', '☆', '◎', 'не тут 🙃', '👀', 'холодно…', 'ищи дальше', 'aw man 🟩', 'GG?', '🦙'];
    s.innerHTML = `<div class="card"><h2>🔦 Последний файл</h2>
      <p>Старый телефон спрятал в темноте <b>4 фрагмента</b> послания. Води пальцем — это фонарик. Наведи луч точно на символ, чтобы забрать его.</p>
      <div class="frags">${FR.map((f, i) => `<span data-i="${i}" style="--c:${f.col}">${f.sym}</span>`).join('')}</div>
      <p class="riddle" id="msg">${FR.map((f, i) => `<span class="ml" data-i="${i}">• • •</span>`).join('<br>')}</p></div>
      <div class="dark" id="dark"><div class="secret" id="sec"></div><div class="found" id="fnd"></div></div>
      <div id="after" style="margin-top:14px"></div>`;
    const dark = $('#dark', s), sec = $('#sec', s), fnd = $('#fnd', s);

    // раскладываем символы и обманки по случайным местам, не слишком близко друг к другу
    const spots = [];
    const place = (minD) => {
      for (let t = 0; t < 400; t++) {
        const x = 12 + Math.random() * 76, y = 7 + Math.random() * 86;
        if (spots.every(p => Math.hypot(p.x - x, (p.y - y) * 1.4) > minD)) { spots.push({ x, y }); return { x, y }; }
      }
      const p = { x: 12 + Math.random() * 76, y: 7 + Math.random() * 86 }; spots.push(p); return p;
    };
    const items = FR.map((f, i) => ({ ...f, i, ...place(24), got: false }));
    items.forEach(it => { sec.insertAdjacentHTML('beforeend', `<span class="sym" data-i="${it.i}" style="left:${it.x}%;top:${it.y}%;color:${it.col}">${it.sym}</span>`); });
    DECOYS.forEach(d => { const p = place(19); sec.insertAdjacentHTML('beforeend', `<span class="${d.length === 1 ? 'sym decoy' : ''}" style="left:${p.x}%;top:${p.y}%">${d}</span>`); });

    let left = FR.length;
    const move = e => {
      const r = dark.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      sec.style.setProperty('--x', x + 'px'); sec.style.setProperty('--y', y + 'px');
      for (const it of items) {
        if (it.got) continue;
        const el = sec.querySelector(`.sym[data-i="${it.i}"]`), b = el.getBoundingClientRect();
        if (Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)) < 26) {
          it.got = true; left--; sfx.ping();
          fnd.insertAdjacentHTML('beforeend', `<span class="sym got" style="left:${it.x}%;top:${it.y}%;color:${it.col}">${it.sym}</span>`);
          s.querySelector(`.frags span[data-i="${it.i}"]`).classList.add('on');
          const ml = s.querySelector(`.ml[data-i="${it.i}"]`); ml.textContent = it.line; ml.classList.add('on');
          if (!left) {
            sfx.ok();
            setTimeout(() => {
              $('#after', s).innerHTML = `<p class="center"><b>Послание собрано.</b> Разгадай его — и беги туда.</p><button class="btn big okc" type="button" id="nx">🎁 Я нашёл подарок!</button>`;
              $('#nx', s).onclick = done;
              $('#msg', s).scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 700);
          }
        }
      }
    };
    dark.addEventListener('pointerdown', move);
    dark.addEventListener('pointermove', move);
  },
},
];

/* ===== движок ===== */
const stage = $('#stage');
let cleanup = null;

function updateBar() {
  const doneCount = clamp(state.level - 1, 0, LEVELS.length);
  const pct = state.level > LEVELS.length ? 100 : Math.round(doneCount / LEVELS.length * 100);
  $('#progress i').style.transform = `scaleX(${pct / 100})`;
  $('#pct').textContent = state.level === 0 ? 'Готово к установке' : state.level > LEVELS.length ? 'Установлено · 100%' : `Установка обновления · ${pct}%`;
}

function render() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  stage.innerHTML = ''; window.scrollTo(0, 0);
  $('#hintBtn').hidden = true;
  updateBar(); tick();
  if (state.level === 0) return renderIntro();
  if (state.level > LEVELS.length) return renderFinal();
  const L = LEVELS[state.level - 1];
  const head = document.createElement('div');
  head.className = 'lvlhead';
  head.innerHTML = `<span class="lvlnum">ЭТАП ${state.level} / ${LEVELS.length}</span><span class="place">${L.place}</span>`;
  const body = document.createElement('div');
  body.className = 'anim-in';
  stage.append(head, body);
  let finished = false;
  cleanup = L.render(body, () => { if (finished) return; finished = true; complete(); }) || null;
}

function complete() {
  sfx.ok();
  const pct = Math.round(state.level / LEVELS.length * 100);
  $('#progress i').style.transform = `scaleX(${pct / 100})`;
  toast(`✅ Этап ${state.level} пройден<br><span style="font-size:15px">Установка: ${pct}%</span>`, 1300);
  setTimeout(() => go(state.level + 1), 1450);
}

function go(level) {
  state.level = clamp(level, 0, LEVELS.length + 1);
  state.levelStartedAt = Date.now();
  state.stormAt = null;
  if (state.level <= LEVELS.length) state.finishedAt = null;
  save(); render();
}

function tick() {
  if (state.startedAt) $('#timer').textContent = '⏱ ' + fmt((state.finishedAt || Date.now()) - state.startedAt);
  else $('#timer').textContent = '';
  if (state.level >= 1 && state.level <= LEVELS.length && Date.now() - state.levelStartedAt > C.hintDelay * 1000) $('#hintBtn').hidden = false;
}
setInterval(tick, 1000);

$('#hintBtn').onclick = () => {
  const L = LEVELS[state.level - 1];
  if (L) modal(`<h2>💡 Подсказка</h2><p>${L.hint}</p>`);
};

function renderIntro() {
  const now = new Date();
  const time = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  stage.innerHTML = `<div class="lock anim-in">
    <div class="ltime">${time}</div><div class="ldate">${date}</div>
    <div class="notif" id="notif"><div class="nicon">⚙️</div>
      <div style="flex:1"><div class="ntitle">Обновление ПО <span>сейчас</span></div>
      <div class="ntext">Доступна SlavaOS 13.0 для пользователя ${C.name}. Размер: 13 лет.</div></div></div>
    <p class="muted small">Нажми на уведомление</p></div>`;
  $('#notif').onclick = () => {
    sfx.ping();
    stage.innerHTML = `<div class="card anim-in" style="text-align:center">
      <div class="appicon">13</div><h2>SlavaOS 13.0</h2>
      <p class="muted">Размер: 13 лет · Разработчик: Папа</p>
      <div style="text-align:left">
        <h3>Что нового</h3>
        <ul><li>+1 к уровню. Теперь 13</li><li>Режим «почти взрослый»</li><li>Новое железо <b>(???)</b></li></ul>
        <h3>Как установить</h3>
        <p>Пройди 13 этапов проверки: дома, во дворе и не только. Это около часа. Понадобятся этот телефон, куртка и голова.</p>
        <p>Застрял? Через 2 минуты на этапе появится кнопка «Подсказка».</p>
        <p class="muted small">Сделай звук погромче 🔊</p>
      </div>
      <button class="btn big" type="button" id="start">Загрузить и установить</button></div>`;
    $('#start').onclick = () => {
      unlockAudio(); keepAwake();
      state.startedAt = Date.now(); state.finishedAt = null;
      go(1);
    };
  };
}

function renderFinal() {
  if (!state.finishedAt) { state.finishedAt = Date.now(); save(); }
  updateBar(); tick();
  stage.innerHTML = `<div class="final anim-in">
    <div class="vr">VICTORY<br>ROYALE</div>
    <div class="big13">13</div>
    <h1>С днём рождения, ${C.name}!</h1>
    <p class="ok">✅ SlavaOS 13.0 установлена</p>
    <p>Время прохождения: <b>${fmt(state.finishedAt - (state.startedAt || state.finishedAt))}</b></p>
    <div class="card">${C.finalMessage}</div>
    <div class="card">📱 Этот телефон уходит на пенсию. Спасибо за службу, бро. Передаю дела новому 🫡</div>
    <button class="btn wide ghost" type="button" id="again">🎉 Ещё салют</button></div>`;
  sfx.win(); confetti(6000);
  $('#again').onclick = () => { sfx.win(); confetti(4000); };
}

/* ===== режим родителя: 5 тапов по «SlavaOS 13.0» ===== */
let taps = [];
$('#osname').addEventListener('click', () => {
  const t = Date.now(); taps = taps.filter(x => t - x < 2500); taps.push(t);
  if (taps.length >= 5) { taps = []; askMaster(); }
});
function askMaster() {
  modal(`<h2>🔐 Режим родителя</h2><input class="input" id="mc" type="password" autocomplete="off" placeholder="Мастер-код">`, [
    { text: 'Войти', onClick() { if (norm($('#mc').value) === norm(C.masterCode)) { setTimeout(parentMenu, 30); return; } fail($('#mc')); return false; } },
    { text: 'Отмена', cls: 'ghost' },
  ]);
  setTimeout(() => $('#mc') && $('#mc').focus(), 100);
}
function parentMenu() {
  modal(`<h2>🛠 Режим родителя</h2><p class="muted small">Сейчас этап ${state.level} из ${LEVELS.length}.</p>`, [
    { text: '⏭ Пропустить этап', onClick() { go(state.level + 1); } },
    { text: '⏮ Назад на этап', onClick() { go(Math.max(1, state.level - 1)); } },
    { text: '🔢 Перейти к этапу…', onClick() { setTimeout(jumpMenu, 30); } },
    { text: '🔑 Показать все коды', onClick() { setTimeout(() => modal(`<h2>🔑 Коды</h2><p>Терминал: <b>${C.codes.pc}</b><br>Коврик: <b>${C.codes.mat}</b><br>Бардачок: <b>${C.codes.glovebox}</b><br>Пароль Озона: <b>${C.ozonPassword}</b><br>Конверт Озона: <b>${C.codes.ozon}</b><br>Горка: <b>${C.codes.hill}</b><br>Шифр: <b>${C.cipherPlain}</b></p>`), 30); } },
    { text: '♻️ Сбросить всё (начать заново)', onClick() { setTimeout(() => modal('<h2>Точно сбросить?</h2><p>Весь прогресс пропадёт.</p>', [{ text: 'Да, сбросить', onClick() { state = fresh(); save(); render(); } }, { text: 'Нет', cls: 'ghost' }]), 30); } },
    { text: 'Закрыть', cls: 'ghost' },
  ]);
}
function jumpMenu() {
  modal(`<h2>Перейти к этапу</h2><input class="input" id="jl" type="number" inputmode="numeric" min="0" max="${LEVELS.length + 1}" placeholder="0 — начало, 14 — финал">`, [
    { text: 'Перейти', onClick() { const n = parseInt($('#jl').value, 10); if (isNaN(n)) return false; if (n >= 1 && !state.startedAt) state.startedAt = Date.now(); go(n); } },
    { text: 'Отмена', cls: 'ghost' },
  ]);
}

if (state.startedAt && !state.finishedAt) keepAwake();
render();

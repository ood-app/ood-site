// O:OD 소개 페이지의 스크롤·버튼·눈금자. 3D 장면(scene.js)은 여기서 나중에 불러온다.
// 글은 전부 HTML에 있어서, 이 파일이나 3D가 실패해도 페이지는 읽힌다.

const root = document.documentElement;
const query = new URLSearchParams(location.search);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const smoother = (k) => k * k * k * (k * (k * 6 - 15) + 10);

// ---------------------------------------------------------------- 옷과 기온
// 옷장 예시의 여섯 벌. 순서는 추운 날 옷에서 더운 날 옷으로.
const GARMENTS = [
  // worn: 카드에 적힌 날짜·기온(scene.js의 같은 표)을 글로도 읽을 수 있게 한 것
  { id: 'puffer', at: -2, name: '롱패딩', worn: '1월 8일(-2°)에 입은 롱패딩' },
  { id: 'coat', at: 4, name: '울 코트', worn: '11월 28일(4°)에 입은 울 코트' },
  { id: 'trench', at: 9, name: '트렌치코트', worn: '3월 12일(9°)에 입은 트렌치코트' },
  { id: 'cardigan', at: 14, name: '가디건', worn: '9월 30일(14°)에 입은 가디건' },
  { id: 'shirt', at: 20, name: '셔츠', worn: '5월 20일(20°)에 입은 셔츠' },
  { id: 'tee', at: 27, name: '반팔', worn: '7월 24일(27°)에 입은 반팔' },
];
const TODAY = 2; // 이야기 속 '오늘 입은 옷'은 트렌치코트(9°)

/** 기온을 옷의 자리(0~5, 소수는 두 옷 사이)로 바꾼다. 각 옷의 기온에서 정수가 된다. */
function slotForTemperature(temp) {
  if (temp <= GARMENTS[0].at) return 0;
  for (let i = 0; i < GARMENTS.length - 1; i++) {
    const a = GARMENTS[i].at, b = GARMENTS[i + 1].at;
    // 두 옷 사이는 기온에 비례해 고르게 넘어간다(k: 두 옷 사이에서의 위치 0~1).
    const k = (temp - a) / (b - a);
    if (temp <= b) return i + k;
  }
  return GARMENTS.length - 1;
}

// ---------------------------------------------------------------- 장면과 나누는 상태
const chapters = [...document.querySelectorAll('[data-chapter]')].map((el) => ({
  el, name: el.dataset.chapter, pin: el.querySelector('.pin'), panel: el.querySelector('.panel'), top: 0, height: 0, shown: -1,
}));
const index = Object.fromEntries(chapters.map((c, i) => [c.name, i]));

const shared = {
  t: 0,                                     // 장 위치. 정수면 그 장에 머무는 중, 소수면 다음 장으로 넘어가는 중
  u: new Array(chapters.length).fill(0),    // 장마다 고정된 구간을 얼마나 지났는지(0~1)
  vote: null,                               // 'cold' | 'ok' | 'hot'
  voteAt: -1e9,                             // 마지막으로 답한 시각(performance.now), 장면이 여기서 반짝인다
  slot: TODAY,                              // 옷장에서 앞에 올 옷의 자리(소수 가능)
  warmth: 0.4,                              // 옷장의 빛: 0 추운 날 ~ 1 더운 날
  screen: 0,                                // 앱 장에서 폰이 보일 화면: 0 오늘, 1 옷장, 2 그날의 착장
  hold: false,                              // 참이면 폰이 그 화면을 붙든다(동의 화면으로 넘어가지 않는다)
  pointer: { x: 0, y: 0 },
  reduced: reducedQuery.matches,
  centred: query.has('poster'),             // 대체 그림을 찍을 때: 글을 숨기고 무대를 화면 가운데에 둔다
  index,
};
window.__ood = { ready: false, shared }; // 화면을 찍는 도구(tools/site/shoot.mjs)가 들여다보는 손잡이

// ---------------------------------------------------------------- 스크롤 → 장 위치
const rail = [...document.querySelectorAll('.rail i')];
const veil = document.querySelector('.veil');

// 글을 붙잡아 두지 않는 배치일 때 참: 3D 대신 그림을 보일 때, 그리고 화면이 낮아 글이 한 화면에 다 들어가지 않을 때.
let flowing = false;

function measure() {
  // 가로로 든 폰이나 낮은 창에서는 붙잡아 둔 글의 아래쪽(답 버튼 등)이 화면 밖에 남는다. 그때는 글을 그냥 흘려보낸다.
  const still3d = !root.classList.contains('no-3d');
  root.classList.remove('flow');
  // 글의 높이는 글 상자 자체로 잰다. 붙잡는 틀의 scrollHeight는 숨는 글이 아래로 밀려나는 만큼(28px)도 세기 때문이다.
  const needs = (c) => { const s = getComputedStyle(c.pin); return c.panel.offsetHeight + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom); };
  const tall = still3d && chapters.some((c) => needs(c) > window.innerHeight + 2);
  root.classList.toggle('flow', tall);
  flowing = tall || !still3d;
  const y = window.scrollY;
  for (const c of chapters) {
    const r = c.el.getBoundingClientRect();
    c.top = r.top + y;
    c.height = r.height;
  }
}

function onScroll() {
  const y = window.scrollY;
  const vh = window.innerHeight;
  const last = chapters.length - 1;
  let t = 0;
  chapters.forEach((c, i) => {
    const pinned = Math.max(1, c.height - vh);
    const u = clamp((y - c.top) / pinned);
    shared.u[i] = u;

    // 글 패널: 자리에 붙기 직전에 나타나고, 다음 장으로 넘어가기 전에 사라진다.
    const approach = clamp((y - (c.top - vh)) / vh);
    let show = i === 0 ? 1 : smooth(0.35, 0.8, approach);
    if (i < last) show *= 1 - smooth(0.84, 0.98, u);
    if (flowing) show = 1; // 흘려보내는 배치에서는 글이 늘 보이고, 버튼이 늘 눌린다
    show = Math.round(show * 100) / 100;
    if (show !== c.shown) {
      c.shown = show;
      c.panel.style.setProperty('--show', show);
      c.panel.toggleAttribute('data-off', show < 0.4);
    }

    // 장면: 고정 구간의 뒤쪽 4분의 1부터 다음 장으로 넘어가기 시작한다.
    if (y >= c.top) {
      if (i === last) { t = i; return; }
      const from = c.top + pinned * 0.76;
      const to = c.top + c.height - vh * 0.06;
      t = i + smoother(clamp((y - from) / (to - from)));
    }
  });
  shared.t = t;

  const active = Math.round(t);
  rail.forEach((dot, i) => dot.classList.toggle('on', i === active));
  veil.style.setProperty('--veil', mix(1, 0.45, smooth(last - 0.6, last, t)).toFixed(2));

  driveTemperature(y);
  driveScreens();
  demoVote();
}

// ---------------------------------------------------------------- 앱 화면
// 앱 장에서 폰의 화면은 오늘 → 옷장 → 그날의 착장으로 넘어간다. 어느 화면인지는 여기서 정해 shared.screen에 적고, scene.js가 읽는다.
// 글을 붙잡아 둔 배치에서는 스크롤 위치가 화면을 정하고, 이름을 누르면 그 위치로 스크롤한다.
// 글을 흘려보내는 배치에는 그런 스크롤 구간이 없어서, 이름을 누른 대로 바뀐다. 이 배치에서는 장면이 다음 장으로 넘어간 뒤에도
// 이름이 화면에 남으므로, 이름이 화면 안에 있는 동안에는 폰이 고른 화면을 붙든다(shared.hold). 그래서 보이는 이름은 언제 눌러도 폰이 따라온다.
// 3D가 없으면 화면이 넘어가지 않으므로 단추를 꺼 둔다.
const screenList = document.querySelector('[data-screens]');
const screenItems = [...screenList.querySelectorAll('button')];
const SCREEN_AT = [0.08, 0.37, 0.64]; // 각 화면이 보이는 스크롤 위치(장의 고정 구간에서 0~1)
let screenPick = 0;
function driveScreens() {
  const alive = root.classList.contains('has-3d');
  const flow = root.classList.contains('flow');
  const u = shared.u[index.app];
  const at = flow ? screenPick : u < 0.25 ? 0 : u < 0.5 ? 1 : 2;
  shared.screen = at;
  const r = flow ? screenList.getBoundingClientRect() : null;
  shared.hold = alive && flow && r.bottom > 0 && r.top < window.innerHeight;
  // 원칙 장으로 넘어가면 폰은 동의 화면을 보인다. 그때는 어느 이름에도 표시하지 않는다.
  const marked = alive && (shared.hold || shared.t - index.app <= 0.5);
  screenItems.forEach((item, i) => {
    item.disabled = !alive;
    item.classList.toggle('on', marked && i === at);
    if (marked && i === at) item.setAttribute('aria-current', 'true'); else item.removeAttribute('aria-current');
  });
}
for (const [i, item] of screenItems.entries()) {
  item.addEventListener('click', () => {
    if (root.classList.contains('flow')) { screenPick = i; driveScreens(); return; }
    const c = chapters[index.app];
    window.scrollTo({ top: c.top + Math.max(1, c.height - window.innerHeight) * SCREEN_AT[i], behavior: shared.reduced ? 'auto' : 'smooth' });
  });
}

// ---------------------------------------------------------------- 밤의 답
const replyEl = document.querySelector('[data-reply]');
const nightNote = document.querySelector('[data-night-note]');
const morningBody = document.querySelector('[data-morning-body]');
const morningSub = document.querySelector('[data-morning-sub]');
const voteButtons = [...document.querySelectorAll('[data-vote]')];
const morningPoster = document.querySelector('[data-morning-poster]');

// 알림 속 문구는 앱이 실제로 보내는 문장이다(backend/app/notifications/compose.py의 제목, 근거 한 줄, 답에 붙는 꼬리말).
// 날짜·기온·옷은 예시.
const RECORDED = '기록했어요 · 내일 추천에 반영할게요';
// 답 하나가 하는 일(backend/app/recommendation_service/rule_based_v2.py): 추웠던 옷은 3° 더 따뜻한 날에 입은 옷처럼,
// 더웠던 옷은 3° 더 서늘한 날에 입은 옷처럼 다루고, 좋았던 옷에는 점수를 더한다.
const NOTE = {
  cold: '이 옷은 3°쯤 더 따뜻한 날에 맞는 옷으로 기억해요. 내려가서 다음 아침을 보세요.',
  ok: '좋았던 옷은 비슷한 날의 추천에서 앞쪽으로 와요. 내려가서 다음 아침을 보세요.',
  hot: '이 옷은 3°쯤 더 서늘한 날에 맞는 옷으로 기억해요. 내려가서 다음 아침을 보세요.',
};
// 예시 옷장에서 9°에 맞는 옷은 트렌치코트뿐이라, 어느 답이든 같은 옷이 오고 알림의 말이 달라진다.
const MORNING_BODY = {
  cold: "3월 12일(9.0°C) 트렌치코트를 입고 '추워요'라고 했어요. 오늘은 한 겹 더 챙겨 보세요.",
  ok: "3월 12일(9.0°C) 트렌치코트를 입고 '좋아요'라고 했어요.",
  hot: "3월 12일(9.0°C) 트렌치코트를 입고 '더워요'라고 했어요. 오늘은 조금 가볍게 입어 보세요.",
};
const MORNING = {
  cold: "밤에 고른 '추워요'가 아침 알림에 그대로 돌아와요. 옷장에 이 날씨에 더 맞는 옷이 있으면 그 옷이 먼저 와요.",
  ok: "밤에 고른 '좋아요'가 아침 알림에 그대로 돌아와요. 좋았던 옷은 비슷한 날의 추천에서 앞쪽으로 와요.",
  hot: "밤에 고른 '더워요'가 아침 알림에 그대로 돌아와요. 옷장에 이 날씨에 더 맞는 옷이 있으면 그 옷이 먼저 와요.",
};
let votedByHand = false;

function setVote(vote, { demo = false } = {}) {
  shared.vote = vote;
  shared.voteAt = performance.now();
  for (const b of voteButtons) b.setAttribute('aria-pressed', String(b.dataset.vote === vote));
  replyEl.textContent = RECORDED;
  nightNote.textContent = demo ? `예시로 '좋아요'를 눌러 봤어요. 다른 답도 눌러 보세요. 다음 아침이 달라져요.` : NOTE[vote];
  morningBody.textContent = MORNING_BODY[vote];
  morningSub.textContent = MORNING[vote];
  morningPoster.src = `./assets/posters/morning-${vote}.jpg`; // 3D가 없을 때 보이는 그림도 답을 따라 바뀐다
  // 답에 따라 아침 장의 글이 길어진다. 한 화면에 들어가는지 다시 잰다(스크롤 처리 중에 불릴 수 있어 다음 프레임에 한다).
  requestAnimationFrame(() => { measure(); onScroll(); });
}
for (const b of voteButtons) {
  b.addEventListener('click', () => { votedByHand = true; setVote(b.dataset.vote); });
}
/** 아무것도 누르지 않고 지나가는 사람에게도 '답이 다음 아침을 바꾼다'가 보이도록, 밤 장의 중간에서 한 번 눌러 보인다. */
function demoVote() {
  if (votedByHand || shared.vote || root.classList.contains('no-3d') || shared.u[index.night] < 0.5) return;
  setVote('ok', { demo: true });
}

// ---------------------------------------------------------------- 옷장의 눈금자
const tempInput = document.querySelector('[data-temp]');
const tempNum = document.querySelector('[data-temp-num]');
const tempName = document.querySelector('[data-temp-name]');
const TEMP_MIN = -5, TEMP_MAX = 30;
let temperature = 9;
let handAt = null; // 눈금자를 손으로 움직였을 때의 스크롤 위치. 여기서 멀어지면 다시 스크롤이 기온을 정한다.

function showTemperature(temp, fromHand) {
  temperature = clamp(temp, TEMP_MIN, TEMP_MAX);
  const rounded = Math.round(temperature);
  shared.slot = slotForTemperature(temperature);
  shared.warmth = clamp((temperature - TEMP_MIN) / (TEMP_MAX - TEMP_MIN));
  if (tempNum.textContent !== String(rounded)) tempNum.textContent = rounded;
  const name = GARMENTS[Math.round(shared.slot)].worn;
  if (tempName.textContent !== name) tempName.textContent = name;
  if (!fromHand && Number(tempInput.value) !== rounded) tempInput.value = rounded;
  tempInput.setAttribute('aria-valuetext', `${rounded}도, ${GARMENTS[Math.round(shared.slot)].name}`);
}
function driveTemperature(y) {
  if (root.classList.contains('no-3d')) { showTemperature(14, false); return; } // 그림은 14°의 옷장 한 장이다
  if (flowing) return; // 흘려보내는 배치에는 붙잡힌 구간이 없으니, 기온은 눈금자와 끌기로만 바뀐다
  if (handAt !== null) {
    if (Math.abs(y - handAt) < 140) return;
    handAt = null;
  }
  const u = shared.u[index.wardrobe];
  showTemperature(mix(-3, 28, smooth(0.06, 0.7, u)), false);
}
tempInput.addEventListener('input', () => {
  handAt = window.scrollY;
  showTemperature(Number(tempInput.value), true);
});

// 옷장 장에서는 무대를 옆으로 끌어도 눈금자가 움직인다(눈금자와 화살표 키가 같은 일을 한다).
const wardrobePin = chapters[index.wardrobe].el.querySelector('.pin');
wardrobePin.style.touchAction = 'pan-y';
let drag = null;
wardrobePin.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.panel') || Math.round(shared.t) !== index.wardrobe) return;
  drag = { x: e.clientX, y: e.clientY, temp: temperature, on: false, id: e.pointerId };
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    shared.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    shared.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
    drag.on = true;
    wardrobePin.setPointerCapture?.(drag.id);
    root.classList.add('dragging');
  }
  handAt = window.scrollY;
  // 화면 폭의 절반쯤을 끌면 눈금자 끝에서 끝까지 간다. 왼쪽으로 끌면 더운 날 옷이 온다.
  showTemperature(drag.temp - (dx / (window.innerWidth * 0.55)) * (TEMP_MAX - TEMP_MIN), false);
});
const endDrag = () => { drag = null; root.classList.remove('dragging'); };
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

// ---------------------------------------------------------------- 3D 불러오기
function fallBack(reason) {
  root.classList.add('no-3d');
  root.classList.remove('has-3d');
  window.__ood.ready = true;
  window.__ood.fallback = reason;
  measure(); // 그림 배치로 바뀌었으니 다시 재고, 글을 모두 보이게 한다
  onScroll();
}
function canDraw3d() {
  if (query.has('no3d')) return false;
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
async function boot3d() {
  if (!canDraw3d()) { fallBack('no-webgl'); return; }
  try {
    const { createStage } = await import('./scene.js');
    const stage = await createStage(document.getElementById('stage'), shared, {
      onFirstFrame() { root.classList.add('has-3d'); window.__ood.ready = true; onScroll(); },
      onLost(reason = 'context-lost') { fallBack(reason); },
    });
    window.__ood.stage = stage;
  } catch (error) {
    console.warn('3D 장면을 시작하지 못해 그림으로 대신해요.', error);
    fallBack('error');
  }
}

reducedQuery.addEventListener('change', () => { shared.reduced = reducedQuery.matches; });
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { measure(); onScroll(); });
window.addEventListener('load', () => { measure(); onScroll(); });
if (document.fonts?.ready) document.fonts.ready.then(() => { measure(); onScroll(); });
if (query.has('poster')) root.classList.add('poster-mode');

measure();
onScroll();
showTemperature(temperature, false);
// 글이 먼저 그려진 뒤에 3D를 불러온다.
requestAnimationFrame(() => setTimeout(boot3d, 0));

// ---------------------------------------------------------------- 출시 알림 신청 모달
const NOTIFY_STORAGE_KEY = 'ood.launchNotify.v1';
const NOTIFY_CONSENT_VERSION = '2026-12-18-launch-v1';
const PLATFORM_LABELS = { ios: 'iOS', android: 'Android', both: 'iOS · Android' };

function isLoopbackHost(hostname) {
  return hostname === '127.0.0.1' || hostname === 'localhost';
}

function resolveApiBase() {
  if (isLoopbackHost(location.hostname)) {
    const override = query.get('api');
    if (override) {
      try {
        const parsed = new URL(override);
        if (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:')
          && isLoopbackHost(parsed.hostname)
          && (parsed.pathname === '' || parsed.pathname === '/')
          && !parsed.search
          && !parsed.hash
        ) {
          return `${parsed.protocol}//${parsed.host}`;
        }
      } catch { /* 잘못된 쿼리 값은 무시한다 */ }
    }
  }
  const meta = document.querySelector('meta[name="ood-api-base"]');
  const configured = (meta?.getAttribute('content') || '').trim().replace(/\/+$/, '');
  return configured;
}

function readSavedNotify() {
  try {
    const raw = localStorage.getItem(NOTIFY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed
      && typeof parsed.maskedHandle === 'string'
      && typeof parsed.cancelToken === 'string'
      && typeof parsed.platform === 'string'
      && Object.prototype.hasOwnProperty.call(PLATFORM_LABELS, parsed.platform)
    ) {
      return parsed;
    }
  } catch { /* 개인정보 보호 브라우징 등에서 스토리지가 막힐 수 있다 */ }
  return null;
}

function writeSavedNotify(state) {
  try {
    if (state) localStorage.setItem(NOTIFY_STORAGE_KEY, JSON.stringify(state));
    else localStorage.removeItem(NOTIFY_STORAGE_KEY);
  } catch { /* 스토리지 쓰기 실패 시 메모리 상태만 유지한다 */ }
}

const notifyDialog = document.getElementById('notify-dialog');
if (notifyDialog) {
  const apiBase = resolveApiBase();
  const openTriggers = [...document.querySelectorAll('[data-open-notify]')];
  const closeTriggers = [...notifyDialog.querySelectorAll('[data-notify-close]')];
  const formView = notifyDialog.querySelector('[data-notify-view="form"]');
  const doneView = notifyDialog.querySelector('[data-notify-view="done"]');
  const formTitle = notifyDialog.querySelector('#notify-title');
  const doneTitle = notifyDialog.querySelector('#notify-done-title');
  const signupOnlyEls = [...notifyDialog.querySelectorAll('[data-notify-signup-only]')];
  const form = notifyDialog.querySelector('[data-notify-form]');
  const emailInput = notifyDialog.querySelector('#notify-email');
  const hpInput = notifyDialog.querySelector('#notify-hp-extra');
  const consentInput = notifyDialog.querySelector('#notify-consent');
  const submitBtn = notifyDialog.querySelector('[data-notify-submit]');
  const backBtn = notifyDialog.querySelector('[data-notify-back]');
  const leadEl = notifyDialog.querySelector('[data-notify-lead]');
  const formMsg = notifyDialog.querySelector('[data-notify-msg]');
  const doneMsg = notifyDialog.querySelector('[data-done-msg]');
  const doneHandle = notifyDialog.querySelector('[data-done-handle]');
  const donePlatform = notifyDialog.querySelector('[data-done-platform]');
  const editBtn = notifyDialog.querySelector('[data-notify-edit]');
  const cancelBtn = notifyDialog.querySelector('[data-notify-cancel]');
  const pillLabel = document.querySelector('[data-notify-pill]');
  const pillBtn = pillLabel?.closest('button');
  const endCta = document.querySelector('[data-notify-cta]');
  const endSummary = document.querySelector('[data-notify-summary]');

  let savedNotify = readSavedNotify();
  let editingExisting = false;
  let busy = false;
  let lastTrigger = null;

  function setMessage(el, text, tone = 'info') {
    if (!text) {
      el.hidden = true;
      el.textContent = '';
      el.removeAttribute('data-tone');
      return;
    }
    el.textContent = text;
    el.dataset.tone = tone;
    el.hidden = false;
  }

  function syncOuterCtas() {
    if (savedNotify) {
      if (pillLabel) pillLabel.textContent = '출시 알림 신청됨';
      pillBtn?.classList.add('is-subscribed');
      if (endCta) endCta.textContent = '알림 신청 관리';
      if (endSummary) {
        endSummary.textContent = `${savedNotify.maskedHandle} · ${PLATFORM_LABELS[savedNotify.platform]} 출시 알림을 신청했어요.`;
      }
    } else {
      if (pillLabel) pillLabel.textContent = '2027년 2월 오픈 · 알림 신청';
      pillBtn?.classList.remove('is-subscribed');
      if (endCta) endCta.textContent = '출시 알림 받기';
      if (endSummary) endSummary.textContent = '앱이 열리면 이메일로 한 번 알려 드려요.';
    }
  }

  function syncButtons() {
    submitBtn.disabled = busy || !apiBase;
    editBtn.disabled = busy || !apiBase;
    cancelBtn.disabled = busy || !apiBase;
    backBtn.disabled = busy;
  }

  function renderDialogView() {
    setMessage(formMsg, '');
    setMessage(doneMsg, '');
    if (savedNotify && !editingExisting) {
      formView.hidden = true;
      doneView.hidden = false;
      notifyDialog.setAttribute('aria-labelledby', 'notify-done-title');
      doneHandle.textContent = savedNotify.maskedHandle;
      donePlatform.textContent = PLATFORM_LABELS[savedNotify.platform];
      syncButtons();
      if (!apiBase) {
        setMessage(doneMsg, '출시 알림 서버를 연결하고 있어요. 잠시 후 다시 시도해 주세요.', 'warn');
      }
      return;
    }

    formView.hidden = false;
    doneView.hidden = true;
    notifyDialog.setAttribute('aria-labelledby', 'notify-title');
    backBtn.hidden = !editingExisting;
    for (const el of signupOnlyEls) el.hidden = editingExisting;
    if (editingExisting && savedNotify) {
      formTitle.textContent = '알림 받을 기기 변경';
      leadEl.textContent = `${savedNotify.maskedHandle}으로 받을 출시 알림 기기를 골라 주세요.`;
      submitBtn.textContent = '기기 변경 저장하기';
      const radio = form.querySelector(`input[name="platform"][value="${savedNotify.platform}"]`);
      if (radio) radio.checked = true;
    } else {
      formTitle.textContent = '오픈할 때 알려 드릴게요';
      leadEl.textContent = '앱이 열리면 등록한 이메일로 한 번 안내해 드려요. 광고 메일은 보내지 않아요.';
      submitBtn.textContent = '출시 알림 신청하기';
    }
    emailInput.removeAttribute('aria-invalid');
    syncButtons();
    if (!apiBase) {
      setMessage(formMsg, '출시 알림 서버를 연결하고 있어요. 잠시 후 다시 찾아와 주세요.', 'warn');
    }
  }

  function openNotifyDialog(triggerEl = null) {
    lastTrigger = triggerEl || document.activeElement;
    editingExisting = false;
    renderDialogView();
    if (!notifyDialog.open) notifyDialog.showModal();
    if (!doneView.hidden) {
      doneTitle?.focus();
    } else if (apiBase) {
      emailInput.focus();
    } else {
      formTitle?.focus();
    }
  }

  function closeNotifyDialog() {
    if (notifyDialog.open) notifyDialog.close();
  }

  notifyDialog.addEventListener('close', () => {
    editingExisting = false;
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  });
  notifyDialog.addEventListener('click', (e) => {
    if (e.target === notifyDialog) closeNotifyDialog();
  });

  for (const trigger of openTriggers) {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      openNotifyDialog(trigger);
    });
    if (trigger.tagName === 'A') {
      trigger.addEventListener('keydown', (e) => {
        if (e.key === ' ') {
          e.preventDefault();
          openNotifyDialog(trigger);
        }
      });
    }
  }
  for (const btn of closeTriggers) {
    btn.addEventListener('click', closeNotifyDialog);
  }

  editBtn.addEventListener('click', () => {
    if (!savedNotify || busy) return;
    editingExisting = true;
    renderDialogView();
    const checkedRadio = form.querySelector('input[name="platform"]:checked');
    (checkedRadio || formTitle)?.focus();
  });
  backBtn.addEventListener('click', () => {
    if (busy) return;
    editingExisting = false;
    renderDialogView();
    editBtn.focus();
  });

  async function postJson(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${apiBase}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      let data = null;
      if (res.status !== 204) {
        try { data = await res.json(); } catch { data = null; }
      }
      return { ok: res.ok, status: res.status, data };
    } finally {
      clearTimeout(timer);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || !apiBase) return;

    const platform = form.querySelector('input[name="platform"]:checked')?.value || 'both';

    if (editingExisting && savedNotify?.cancelToken) {
      busy = true;
      syncButtons();
      submitBtn.textContent = '저장하는 중…';
      setMessage(formMsg, '');
      try {
        const result = await postJson('/v1/launch-notifications/platform', {
          cancel_token: savedNotify.cancelToken,
          platform,
        });
        if (!result.ok || !result.data?.cancel_token) {
          const msg = result.data?.message || (result.status === 429
            ? '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
            : '기기 변경을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
          setMessage(formMsg, msg, 'warn');
          return;
        }
        savedNotify = {
          maskedHandle: savedNotify.maskedHandle,
          platform: result.data.platform,
          cancelToken: result.data.cancel_token,
        };
        writeSavedNotify(savedNotify);
        editingExisting = false;
        busy = false;
        syncOuterCtas();
        renderDialogView();
        doneTitle?.focus();
      } catch {
        setMessage(formMsg, '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'warn');
      } finally {
        busy = false;
        syncButtons();
        if (!formView.hidden) submitBtn.textContent = '기기 변경 저장하기';
      }
      return;
    }

    const email = emailInput.value.trim();
    if (!email || !emailInput.checkValidity()) {
      emailInput.setAttribute('aria-invalid', 'true');
      setMessage(formMsg, '올바른 이메일 주소를 입력해 주세요.', 'warn');
      emailInput.focus();
      return;
    }
    emailInput.removeAttribute('aria-invalid');

    if (!consentInput.checked) {
      setMessage(formMsg, '출시 알림 발송을 위한 개인정보 수집·이용에 동의해 주세요.', 'warn');
      consentInput.focus();
      return;
    }

    const payload = {
      email,
      platform,
      consent_agreed: true,
      consent_version: NOTIFY_CONSENT_VERSION,
      website: hpInput?.value || '',
    };

    busy = true;
    syncButtons();
    submitBtn.textContent = '신청하는 중…';
    setMessage(formMsg, '');

    try {
      const result = await postJson('/v1/launch-notifications', payload);
      if (!result.ok || !result.data?.cancel_token) {
        const msg = result.data?.message || (result.status === 429
          ? '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
          : '신청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
        setMessage(formMsg, msg, 'warn');
        return;
      }
      savedNotify = {
        maskedHandle: result.data.masked_handle,
        platform: result.data.platform,
        cancelToken: result.data.cancel_token,
      };
      writeSavedNotify(savedNotify);
      editingExisting = false;
      form.reset();
      busy = false;
      syncOuterCtas();
      renderDialogView();
      doneTitle?.focus();
    } catch {
      setMessage(formMsg, '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'warn');
    } finally {
      busy = false;
      syncButtons();
      if (!formView.hidden) {
        submitBtn.textContent = editingExisting ? '기기 변경 저장하기' : '출시 알림 신청하기';
      }
    }
  });

  cancelBtn.addEventListener('click', async () => {
    if (busy || !apiBase || !savedNotify?.cancelToken) return;
    busy = true;
    syncButtons();
    cancelBtn.textContent = '삭제하는 중…';
    setMessage(doneMsg, '');
    try {
      const result = await postJson('/v1/launch-notifications/cancel', {
        cancel_token: savedNotify.cancelToken,
      });
      if (!result.ok) {
        setMessage(doneMsg, result.data?.message || '취소를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.', 'warn');
        return;
      }
      savedNotify = null;
      writeSavedNotify(null);
      editingExisting = false;
      busy = false;
      syncOuterCtas();
      renderDialogView();
      setMessage(formMsg, '이 브라우저의 출시 알림 신청을 취소하고 삭제를 요청했어요.', 'info');
      formTitle?.focus();
    } catch {
      setMessage(doneMsg, '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 'warn');
    } finally {
      busy = false;
      cancelBtn.textContent = '신청 취소 · 기록 삭제';
      syncButtons();
    }
  });

  syncOuterCtas();
  window.__ood.notify = { open: openNotifyDialog, close: closeNotifyDialog, apiBase };
}

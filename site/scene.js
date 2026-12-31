// O:OD 소개 페이지의 3D 무대.
//
// 등장하는 것은 로고의 조각들이다. 아치(D)는 착장 카드의 틀, 오렌지 점은 아침 해, 아이보리 점은 밤의 달이고,
// 해와 달은 로고의 점처럼 빛을 받지 않는 납작한 원으로 그린다.
// 마지막 장에서 두 고리(O)가 어둠에서 걸어 나와 이 조각들과 함께 O:OD가 된다.
//
// 장마다 '놓임새'(STATES의 한 줄)가 있고, 스크롤 위치 shared.t에 따라 이웃한 두 놓임새를 섞는다.
// 숫자와 배열만 섞기 때문에, 장면을 고치려면 STATES의 값만 바꾸면 된다.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDevice, screenTexture } from './device.js';

const INK = 0xede7dd, EMBER = 0xd96e3a, OBSIDIAN = 0x0b0c0e;
const TAU = Math.PI * 2, DEG = Math.PI / 180;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const damp = (current, target, rate, dt) => lerp(current, target, 1 - Math.exp(-rate * dt));

// 옷: 추운 날 옷에서 더운 날 옷으로. 사진은 이미지 생성 모델로 만든 예시이고(tools/site/garment_photos.py),
// height는 카드 안에서의 키다(긴 외투와 짧은 윗옷의 어깨 폭이 비슷해 보이게 정한 값).
const GARMENTS = [
  { id: 'puffer', worn: '01.08 · -2°', height: 2.24 },
  { id: 'coat', worn: '11.28 · 4°', height: 2.24 },
  { id: 'trench', worn: '03.12 · 9°', height: 2.24 },
  { id: 'cardigan', worn: '09.30 · 14°', height: 1.66 },
  { id: 'shirt', worn: '05.20 · 20°', height: 1.8 },
  { id: 'tee', worn: '07.24 · 27°', height: 1.56 },
];
const TODAY = 2;

// 로고 치수(design/brand/ood-wordmark.svg, O의 반지름을 1로 둔 값)
const LOGO = { o1: -2.839, colonX: -1.131, colonY: 0.472, dot: 0.2535, o2: 0.576, dArc: 2.871, dRadius: 0.972, dLeg: 0.687, tube: 0.1244 };

// 아치 틀: 반원의 반지름 ARCH.a, 기둥 길이는 장에 따라 달라진다(카드일 때 길고, 글자 D일 때 짧다).
// tube는 로고의 굵기다. 카드를 감쌀 때는 TRIM만큼 가늘게 그리고, 글자 D가 될 때 제 굵기로 돌아온다.
const ARCH = { a: 1.12, tube: 0.128, leg: 1.8, lift: 0.34 };
const TRIM = 0.06;

// ---------------------------------------------------------------- 장마다의 놓임새
// 좌표는 앞자리 카드의 가운데를 원점으로 한다. anchor는 그 원점이 화면의 어디에 오는지(-1~1)다.
const HIDE_BELOW = -9.5;
const FAR = -34; // 안개 너머. 여기 있는 것은 보이지 않는다.
const BG = [0.043, 0.047, 0.055]; // #0B0C0E
const STATES = [
  { // 0 첫 화면: 카드 한 장과 해
    spread: 23, radius: 6.5, push: 17, face: 1, cards: [0, 0, 0], cardsFade: 0,
    frame: [0, 0, 0], frameRot: 0, frameScale: 1, frameLeg: ARCH.leg,
    sun: [1.7, 1.86, 0.7], sunSize: 0.29, sunGlow: 0.8, sunLight: 6,
    moon: [-2.6, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 0,
    phone: [-2.2, HIDE_BELOW, 0.4], phoneRot: 18, phoneScale: 1,
    cam: [0, 0.1, 11.2], look: [0, 0, 0], anchor: [0.3, -0.03], anchorM: [0, 0.35],
    bg: BG, key: 1.9, rim: 2.2, warm: 0.8, dawn: 0.5, captions: 1, stars: 0.4,
    m: { sun: [1.18, 1.52, -0.5] },
  },
  { // 1 낮: 카드들이 모인다
    spread: 23, radius: 6.5, push: 17, face: 1, cards: [0, 0, 0], cardsFade: 0,
    frame: [0, 0, 0], frameRot: 0, frameScale: 1, frameLeg: ARCH.leg,
    sun: [2.5, 2.6, -1.2], sunSize: 0.26, sunGlow: 0.75, sunLight: 6,
    moon: [-2.6, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 0,
    phone: [-2.2, HIDE_BELOW, 0.4], phoneRot: 18, phoneScale: 1,
    cam: [0, 0.2, 12.8], look: [0, 0, 0], anchor: [0.36, 0], anchorM: [0, 0.38],
    bg: BG, key: 1.9, rim: 2.1, warm: 0.7, dawn: 0.4, captions: 1, stars: 0.35,
    m: { sun: [1.3, 1.62, -0.8] },
  },
  { // 2 밤: 오늘 입은 옷과 달
    spread: 26, radius: 6.5, push: 6.5, face: 1, cards: [0, 0, 0], cardsFade: 0,
    frame: [0, 0, 0], frameRot: 0, frameScale: 1, frameLeg: ARCH.leg,
    sun: [3.4, -8, -2], sunSize: 0.29, sunGlow: 0, sunLight: 0,
    moon: [-1.72, 1.86, 0.7], moonSize: 0.26, moonGlow: 0.7, moonLight: 9,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 0,
    phone: [-2.2, HIDE_BELOW, 0.4], phoneRot: 18, phoneScale: 1,
    cam: [0, 0.1, 11.2], look: [0, 0, 0], anchor: [0.36, -0.03], anchorM: [0, 0.54],
    bg: [0.03, 0.036, 0.055], key: 0.95, rim: 2.4, warm: 0.04, dawn: 0, captions: 1, stars: 1,
    m: { moon: [-1.08, 1.34, -1.2], moonSize: 0.2, cam: [0, 0.1, 12.8] },
  },
  { // 3 아침: 해가 뜨고, 오늘 옷이 다시 온다. 밤의 답은 그 카드에 적혀 있다
    spread: 26, radius: 6.5, push: 14, face: 1, cards: [0, 0, 0], cardsFade: 0,
    frame: [0, 0, 0], frameRot: 0, frameScale: 1, frameLeg: ARCH.leg,
    sun: [2.35, 2.1, -2.6], sunSize: 0.46, sunGlow: 1.1, sunLight: 14,
    moon: [-3.4, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 0,
    phone: [-2.2, HIDE_BELOW, 0.4], phoneRot: 18, phoneScale: 1,
    cam: [0, 0.1, 11.6], look: [0, 0, 0], anchor: [0.36, -0.03], anchorM: [0, 0.44],
    bg: [0.058, 0.044, 0.04], key: 1.6, rim: 3, warm: 1, dawn: 1.0, captions: 1, stars: 0.12,
    m: { sun: [1.3, 1.62, -1.2], sunSize: 0.36 },
  },
  { // 4 옷장: 눈금판 위에서 카드가 돈다
    spread: 60, radius: 3.5, push: 0, face: 0.5, cards: [0, 0.25, 0], cardsFade: 0,
    frame: [0, 0.25, 0], frameRot: 0, frameScale: 1, frameLeg: ARCH.leg,
    sun: [2.9, 2.4, -2.2], sunSize: 0.34, sunGlow: 0.95, sunLight: 16,
    moon: [-3.4, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 1, orbit: 0,
    phone: [0, HIDE_BELOW, 0.3], phoneRot: 18, phoneScale: 1,
    cam: [0, 1.5, 13.4], look: [0, -0.2, -1.6], anchor: [0.35, 0.02], anchorM: [0, 0.4],
    bg: BG, key: 1.5, rim: 2.3, warm: 0.5, dawn: 0.4, captions: 1, stars: 0.3,
  },
  { // 5 앱: 폰이 뒷면을 보이며 올라와 돌아서고, 화면이 오늘 → 옷장 → 그날의 착장으로 넘어간다
    spread: 8, radius: 6.5, push: 0, face: 1, cards: [0, 0, -1.2], cardsFade: 1,
    frame: [0, 0, -17], frameRot: 0, frameScale: 0.8, frameLeg: ARCH.leg,
    sun: [2.3, 2.3, -2.4], sunSize: 0.24, sunGlow: 0.6, sunLight: 7,
    moon: [-3.4, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 0,
    phone: [0, 0.02, 0.3], phoneRot: -15, phoneScale: 1.46,
    cam: [0, 0.1, 12.2], look: [0, 0, 0], anchor: [0.36, 0], anchorM: [0, 0.44],
    bg: BG, key: 1.7, rim: 2.3, warm: 0.6, dawn: 0.35, captions: 0, stars: 0.35,
    m: { sun: [1.42, 1.3, -1.2], sunSize: 0.16, phone: [0, 0.2, 0.3], phoneScale: 1.0 },
  },
  { // 6 원칙: 사진은 폰 안에. 폰이 선 바닥에 가는 고리 둘이 경계처럼 놓이고, 화면은 동의 화면이다
    spread: 8, radius: 6.5, push: 0, face: 1, cards: [0, 0, -1.2], cardsFade: 1,
    frame: [0, 0, -17], frameRot: 0, frameScale: 0.8, frameLeg: ARCH.leg,
    sun: [2.5, 2.35, -2.4], sunSize: 0.2, sunGlow: 0.5, sunLight: 6,
    moon: [-3.4, -7.5, -1], moonSize: 0.27, moonGlow: 0, moonLight: 0,
    o1: [LOGO.o1, 0, FAR], o2: [LOGO.o2, 0, FAR], table: 0, orbit: 1,
    phone: [0, 0.2, 0.3], phoneRot: 15, phoneScale: 1.3,
    cam: [0, 0.1, 12.2], look: [0, 0, 0], anchor: [0.36, 0], anchorM: [0, 0.44],
    bg: BG, key: 1.6, rim: 2.2, warm: 0.6, dawn: 0.3, captions: 0, stars: 0.35,
    m: { sun: [1.42, 1.0, -1.2], sunSize: 0.16, phone: [0, 0.2, 0.3], phoneScale: 0.9 },
  },
  { // 7 끝: 조각들이 모여 O:OD
    spread: 8, radius: 6.5, push: 0, face: 1, cards: [0, 0, -1.2], cardsFade: 1,
    frame: [LOGO.dArc, 0, 0], frameRot: -90, frameScale: LOGO.dRadius / ARCH.a, frameLeg: LOGO.dLeg / (LOGO.dRadius / ARCH.a),
    sun: [LOGO.colonX, LOGO.colonY, 0], sunSize: LOGO.dot, sunGlow: 0.5, sunLight: 7,
    moon: [LOGO.colonX, -LOGO.colonY, 0], moonSize: LOGO.dot, moonGlow: 0.1, moonLight: 0,
    o1: [LOGO.o1, 0, 0], o2: [LOGO.o2, 0, 0], table: 0, orbit: 0,
    phone: [0, HIDE_BELOW, 0.3], phoneRot: 15, phoneScale: 1,
    cam: [0, 0, 13], look: [0, 0, 0], anchor: [0, 0.4], anchorM: [0, 0.34],
    bg: BG, key: 1.7, rim: 2.4, warm: 0.85, dawn: 0.5, captions: 0, stars: 0.45,
  },
];
const END = STATES.length - 1;
const PHONE_BACK = 202; // 폰이 뒷면을 보일 때의 각도(도). 살짝 틀어 옆면도 보인다
const CENTRE = [0, 0];

/** 두 놓임새를 섞는다. 숫자는 숫자끼리, 배열은 칸끼리. */
function blend(a, b, k, out) {
  for (const key in a) {
    if (key === 'm' || key === 'wordmark') continue;
    const va = a[key], vb = b[key];
    if (typeof va === 'number') out[key] = lerp(va, vb, k);
    else { const o = out[key] ?? (out[key] = []); for (let i = 0; i < va.length; i++) o[i] = lerp(va[i], vb[i], k); }
  }
  return out;
}
/** 좁은 화면용 값(m)을 덮어쓴 놓임새. */
function forScreen(state, compact) {
  if (!compact || !state.m) return state;
  return { ...state, ...state.m };
}

// ---------------------------------------------------------------- 작은 재료들
function glowTexture(inner = 0.0) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * inner, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function glowSprite(texture, colour, fog = false) {
  const material = new THREE.SpriteMaterial({ map: texture, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog, toneMapped: false });
  return new THREE.Sprite(material);
}
/** 카드 안의 날짜·기온 표시. 글자는 페이지와 같은 Jost로 그린다. */
function captionTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.font = "400 46px Jost, 'Pretendard Variable', Pretendard, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ede7dd';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillText(text, 256, 50);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
/** 아치의 바깥선(닫힌 선). 가운데가 반원의 중심이고, 기둥은 아래로 leg만큼 내려간다. */
function archPoints(a, leg, steps = 40) {
  const pts = [new THREE.Vector3(-a, -leg, 0), new THREE.Vector3(-a, 0, 0)];
  for (let i = 1; i < steps; i++) { const t = Math.PI - (Math.PI * i) / steps; pts.push(new THREE.Vector3(Math.cos(t) * a, Math.sin(t) * a, 0)); }
  pts.push(new THREE.Vector3(a, 0, 0), new THREE.Vector3(a, -leg, 0));
  return pts;
}

export async function createStage(canvas, shared, { onFirstFrame, onLost } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; // 브랜드 색(오렌지·아이보리)이 바래지 않는 톤 매핑
  renderer.toneMappingExposure = 1.02;
  let running = true;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; onLost?.('context-lost'); });
  // 옷 모델이나 화면 그림을 못 받으면 빈 카드를 보여 주지 않고, 무대를 멈추고 대체 그림으로 넘긴다.
  let broken = false;
  const giveUp = (error) => {
    if (broken) return;
    broken = true;
    running = false;
    console.warn('3D에 필요한 파일을 받지 못해 그림으로 대신해요.', error);
    onLost?.('asset-failed');
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(OBSIDIAN);
  scene.fog = new THREE.Fog(OBSIDIAN, 13.5, 27);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.16;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80);

  // 빛: 한쪽에서 오는 주광 하나, 뒤에서 윤곽을 따는 빛 하나. 나머지는 해와 달이 낸다.
  const key = new THREE.DirectionalLight(0xfff3e6, 1.6);
  key.position.set(-7.2, 5.2, 3.8);
  const rim = new THREE.DirectionalLight(EMBER, 2.6);
  rim.position.set(5.5, 2.6, -6);
  scene.add(key, rim);
  const RIM_COOL = new THREE.Color(0xa9bedb), RIM_WARM = new THREE.Color(0xf2a878);

  const glow = glowTexture();

  // ------------------------------------------------------------ 해와 달
  const ballGeo = new THREE.SphereGeometry(1, 48, 32);
  const flat = (colour) => new THREE.MeshBasicMaterial({ color: colour, fog: false, toneMapped: false });
  const sun = new THREE.Mesh(ballGeo, flat(EMBER));
  const sunGlow = glowSprite(glow, 0xf07a3c);
  const sunLight = new THREE.PointLight(0xffa268, 0, 0, 1.6);
  const moon = new THREE.Mesh(ballGeo, flat(INK));
  const moonGlow = glowSprite(glow, 0xcfdcf2);
  const moonLight = new THREE.PointLight(0xd5e2ff, 0, 0, 1.6);
  const sky = glowSprite(glow, 0xd96e3a);
  sky.renderOrder = -2;
  scene.add(sky, sunGlow, moonGlow, sun, moon, sunLight, moonLight);
  const MOON_TINT = { cold: new THREE.Color(0xb7cdf2), ok: new THREE.Color(0xf2ead8), hot: new THREE.Color(0xf3b58a), none: new THREE.Color(0xcfdcf2) };

  // ------------------------------------------------------------ 별(먼지)
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const s = Math.sin(i * 12.9898) * 43758.5453, r1 = s - Math.floor(s);
    const s2 = Math.sin(i * 78.233) * 12543.123, r2 = s2 - Math.floor(s2);
    const s3 = Math.sin(i * 39.425) * 9631.77, r3 = s3 - Math.floor(s3);
    starPos.set([(r1 - 0.5) * 34, (r2 - 0.5) * 18, -6 - r3 * 16], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: INK, size: 0.055, sizeAttenuation: true, transparent: true, opacity: 0.3, depthWrite: false, fog: false }));
  scene.add(stars);

  // ------------------------------------------------------------ 로고의 고리 둘(끝 장에서만 앞으로 나온다)
  const ceramic = new THREE.MeshPhysicalMaterial({ color: INK, emissive: INK, emissiveIntensity: 0, roughness: 0.5, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.45 });
  // 관의 굵기를 줄인다: 원환·원기둥·구의 법선은 모두 관의 중심선에서 바깥을 향하므로, 법선 방향으로 당기면 굵기만 준다.
  const trim = { value: TRIM };
  ceramic.onBeforeCompile = (shader) => {
    shader.uniforms.uTrim = trim;
    shader.vertexShader = `uniform float uTrim;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed -= normal * uTrim;');
  };
  const torusGeo = new THREE.TorusGeometry(1, LOGO.tube, 24, 120);
  const o1 = new THREE.Mesh(torusGeo, ceramic), o2 = new THREE.Mesh(torusGeo, ceramic);
  scene.add(o1, o2);

  // ------------------------------------------------------------ 옷장의 눈금판: 바닥에 누운 어두운 띠와 아이보리 눈금
  const TABLE = { inner: 3.15, outer: 3.9, drop: 1.62 };
  const table = new THREE.Group();
  const band = new THREE.Mesh(
    new THREE.RingGeometry(TABLE.inner, TABLE.outer, 160),
    new THREE.MeshPhysicalMaterial({ color: 0x17181d, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35, side: THREE.DoubleSide }),
  );
  band.rotation.x = -Math.PI / 2;
  const inkLine = new THREE.MeshStandardMaterial({ color: INK, emissive: INK, emissiveIntensity: 0.3, roughness: 0.5 });
  const bandEdge = new THREE.Mesh(new THREE.TorusGeometry(TABLE.outer, 0.012, 8, 200), inkLine);
  bandEdge.rotation.x = -Math.PI / 2;
  const tickCount = 72;
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.012, 0.3), inkLine, tickCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * TAU;
    const long = i % 12 === 0;
    q.setFromAxisAngle(up, angle);
    const r = TABLE.outer - 0.1 - (long ? 0.22 : 0.12);
    v3.set(Math.sin(angle) * r, 0.008, Math.cos(angle) * r);
    s3.set(long ? 1.5 : 1, 1, long ? 1.45 : 0.8);
    ticks.setMatrixAt(i, m4.compose(v3, q, s3));
  }
  // 고른 자리를 가리키는 오렌지 점(돌지 않는다)
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshStandardMaterial({ color: EMBER, emissive: EMBER, emissiveIntensity: 1.2, roughness: 0.4 }));
  marker.position.set(0, 0.05, TABLE.outer + 0.16);
  table.add(band, bandEdge, ticks, marker);
  scene.add(table);

  // ------------------------------------------------------------ 폰을 두르는 가는 고리 둘과 그 위를 도는 점
  const orbit = new THREE.Group();
  const orbitGeo = new THREE.TorusGeometry(1, 0.0065, 8, 220);
  const ringA = new THREE.Mesh(orbitGeo, inkLine), ringB = new THREE.Mesh(orbitGeo, new THREE.MeshStandardMaterial({ color: INK, emissive: INK, emissiveIntensity: 0.1, roughness: 0.6 }));
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshStandardMaterial({ color: EMBER, emissive: EMBER, emissiveIntensity: 1.6 }));
  ringA.rotation.x = 90 * DEG;  // 바닥에 누운 고리. 폰의 화면을 가로지르지 않는다.
  ringB.rotation.x = 90 * DEG;
  ringB.scale.setScalar(1.22);
  ringA.add(bead);
  const orbitA = new THREE.Group(), orbitB = new THREE.Group();
  orbitA.add(ringA);
  orbitB.add(ringB);
  orbit.add(orbitA, orbitB);
  scene.add(orbit);

  // ------------------------------------------------------------ 아치 틀(D)
  const frame = new THREE.Group();
  const frameArc = new THREE.Mesh(new THREE.TorusGeometry(ARCH.a, ARCH.tube, 24, 80, Math.PI), ceramic);
  // 끝이 열린 관: 끝면은 관을 가늘게 그릴 때 제 반지름으로 남아 턱처럼 튀어나온다. 이음매는 원환과 구가 덮는다.
  const legGeo = new THREE.CylinderGeometry(ARCH.tube, ARCH.tube, 1, 24, 1, true);
  const legL = new THREE.Mesh(legGeo, ceramic), legR = new THREE.Mesh(legGeo, ceramic);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(ARCH.tube, ARCH.tube, ARCH.a * 2, 24, 1, true), ceramic);
  bar.rotation.z = Math.PI / 2;
  const knobGeo = new THREE.SphereGeometry(ARCH.tube, 24, 16);
  const knobL = new THREE.Mesh(knobGeo, ceramic), knobR = new THREE.Mesh(knobGeo, ceramic);
  frame.add(frameArc, legL, legR, bar, knobL, knobR);
  scene.add(frame);
  function setFrameLeg(leg) {
    legL.scale.y = legR.scale.y = leg;
    legL.position.set(-ARCH.a, -leg / 2, 0);
    legR.position.set(ARCH.a, -leg / 2, 0);
    bar.position.y = -leg;
    knobL.position.set(-ARCH.a, -leg, 0);
    knobR.position.set(ARCH.a, -leg, 0);
  }

  // ------------------------------------------------------------ 착장 카드 여섯 장
  const plateA = ARCH.a - ARCH.tube * 0.45;
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-plateA, -ARCH.leg);
  plateShape.lineTo(-plateA, 0);
  plateShape.absarc(0, 0, plateA, Math.PI, 0, true);
  plateShape.lineTo(plateA, -ARCH.leg);
  plateShape.closePath();
  const plateGeo = new THREE.ExtrudeGeometry(plateShape, { depth: 0.06, bevelEnabled: false, curveSegments: 48 });
  plateGeo.translate(0, 0, -0.06);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x101116, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
  const edgeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPoints(plateA, ARCH.leg), true, 'catmullrom', 0.02), 180, 0.014, 8, true);
  const edgeMat = new THREE.MeshStandardMaterial({ color: INK, emissive: INK, emissiveIntensity: 0.22, roughness: 0.5 });

  const captionGeo = new THREE.PlaneGeometry(0.98, 0.184);
  let plainCaption = null, stampedCaption = null; // 오늘 옷의 카드에 붙는 두 가지 표시: 날짜·기온만, 그리고 밤의 답까지
  const cards = GARMENTS.map((g, i) => {
    const group = new THREE.Group();
    const inner = new THREE.Group(); // 틀의 가운데(반원의 중심)를 원점으로 두고, 카드 가운데가 group 원점에 오게 올린다
    inner.position.y = ARCH.lift;
    const halo = glowSprite(glow, 0xf3e6d2, true);
    halo.scale.set(3.2, 3.9, 1);
    halo.position.set(0, -0.36, 0.03);
    halo.material.opacity = 0.2;
    inner.add(new THREE.Mesh(plateGeo, plateMat), new THREE.Mesh(edgeGeo, edgeMat), halo);
    const caption = new THREE.Mesh(captionGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    caption.position.set(0, -ARCH.leg + 0.2, 0.012);
    inner.add(caption);
    const hanger = new THREE.Group();
    hanger.position.set(0, 0, 0.1);
    inner.add(hanger);
    group.add(inner);
    scene.add(group);
    return { group, hanger, halo, caption, garment: null, shown: 0, spec: g, index: i };
  });
  // 글꼴이 준비된 뒤에 날짜·기온을 그린다(못 받으면 기본 글꼴로 그린다).
  (document.fonts?.load ? document.fonts.load('400 46px Jost').catch(() => {}) : Promise.resolve()).then(() => {
    for (const card of cards) { card.caption.material.map = captionTexture(card.spec.worn); card.caption.material.needsUpdate = true; }
    plainCaption = cards[TODAY].caption.material.map;
  });

  // 옷은 사진 한 장을 부조처럼 세운다: 색과 투명도가 든 그림, 그리고 가운데가 도톰한 높이 그림(밝을수록 앞).
  // 높이 그림 하나가 세 가지 일을 한다: 면을 앞으로 밀어 두께를 만들고, 빛의 방향에 따라 주름이 살고, 카드에 그림자를 드리운다.
  const textures = new THREE.TextureLoader();
  const RELIEF = 0.2;
  async function loadGarment(card) {
    const at = (name) => new URL(`./assets/garments/${name}.webp`, import.meta.url).href;
    const [photo, depth] = await Promise.all([textures.loadAsync(at(card.spec.id)), textures.loadAsync(at(`${card.spec.id}-depth`))]);
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const h = card.spec.height, w = h * photo.image.width / photo.image.height;
    const cloth = new THREE.MeshStandardMaterial({
      map: photo, transparent: true, alphaTest: 0.03, roughness: 0.94, metalness: 0,
      displacementMap: depth, displacementScale: RELIEF, bumpMap: depth, bumpScale: 3,
      emissive: 0xffffff, emissiveMap: photo, emissiveIntensity: 0.16,
    });
    const garment = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 80, 112), cloth);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.1, h * 1.07),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: depth, transparent: true, opacity: 0.62, depthWrite: false }),
    );
    shadow.position.set(0.05, -0.06, -0.085); // 카드 바닥 바로 위
    const model = new THREE.Group();
    model.add(shadow, garment);
    // 옷걸이에 건 것처럼 윗선을 맞추되, 짧은 옷은 조금 내려 카드 가운데로 온다.
    model.position.y = 0.9 - h / 2 - (2.3 - h) * 0.34;
    card.hanger.add(model);
    card.garment = model;
  }

  // ------------------------------------------------------------ 폰
  // 폰은 앱 장과 원칙 장에 나온다. 화면은 앱의 화면 그림이다: 오늘, 옷장, 그날의 착장, 그리고 동의 화면.
  const SCREENS = ['today', 'wardrobe', 'detail', 'consent'];
  const device = createDevice({ screens: SCREENS.length });
  const phone = device.group;
  const images = new THREE.ImageLoader();
  const statusFont = document.fonts?.load ? document.fonts.load("600 33px 'Pretendard Variable'", '7:30').catch(() => {}) : Promise.resolve();
  SCREENS.forEach((name, i) => {
    Promise.all([images.loadAsync(new URL(`./assets/screens/${name}.png`, import.meta.url).href), statusFont]).then(([image]) => {
      const texture = screenTexture(image);
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      device.setScreen(i, texture);
    }).catch(giveUp);
  });
  scene.add(phone);

  // ------------------------------------------------------------ 크기
  let width = 1, height = 1, compact = false, fit = 1;
  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    const aspect = width / height;
    compact = aspect < 0.82;
    fit = clamp(0.69 / aspect, 1, 1.7); // 좁은 화면에서는 카메라가 물러나 카드가 폭에 들어온다
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.75 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ 매 프레임
  const now = {}; // 지금의 놓임새(섞인 값)
  const live = { t: shared.t, slot: shared.slot, warmth: shared.warmth, px: 0, py: 0, front: TODAY, time: 0, screenAt: 0, cover: 0, screen: 0, intro: shared.reduced ? 1 : 0 };
  const colourA = new THREE.Color(), colourB = new THREE.Color();
  const lookAt = new THREE.Vector3();
  const VOTE_LABEL = { cold: '추워요', ok: '좋아요', hot: '더워요' };
  let stamped = null; // stampedCaption에 적힌 답
  let last = performance.now(), firstFrame = false;

  function frontFor(chapter) {
    if (chapter >= shared.index.wardrobe) return live.slot;
    return TODAY;
  }

  function tick(time) {
    if (!running) return;
    requestAnimationFrame(tick);
    if (document.hidden) { last = time; return; }
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const still = shared.reduced;
    const rate = still ? 60 : 1;
    if (!still) live.time += dt;
    live.t = damp(live.t, shared.t, still ? 400 : 7, dt);
    live.slot = damp(live.slot, shared.slot, still ? 400 : 6, dt);
    live.warmth = damp(live.warmth, shared.warmth, still ? 400 : 4, dt);
    live.px = damp(live.px, still ? 0 : shared.pointer.x, 3.5, dt);
    live.py = damp(live.py, still ? 0 : shared.pointer.y, 3.5, dt);
    live.intro = Math.min(1, live.intro + dt / 1.7 * rate);
    const intro = 1 - Math.pow(1 - live.intro, 3);

    const i = Math.min(END - 1, Math.floor(live.t)), k = clamp(live.t - i);
    blend(forScreen(STATES[i], compact), forScreen(STATES[i + 1], compact), k, now);
    const u = shared.u;
    const inWardrobe = 1 - clamp(Math.abs(live.t - shared.index.wardrobe));
    const inMorning = 1 - clamp(Math.abs(live.t - shared.index.morning));
    const inCollect = 1 - clamp(Math.abs(live.t - shared.index.collect));
    const wordmark = smooth(END - 1, END, live.t);
    trim.value = TRIM * (1 - smooth(0.25, 0.9, wordmark));
    ceramic.emissiveIntensity = 0.42 * wordmark; // 끝 장에서는 납작한 로고에 가깝게, 음영을 줄인다

    // 끝 장의 워드마크는 화면 폭에 맞춘다.
    const camZ = now.cam[2] * fit;
    const visibleWidth = 2 * camZ * Math.tan((camera.fov * DEG) / 2) * camera.aspect;
    const markScale = lerp(1, Math.min(0.74, (visibleWidth * 0.8) / 7.93), wordmark);
    const mark = (p) => [p[0] * lerp(1, markScale, wordmark), p[1] * lerp(1, markScale, wordmark), p[2]];

    // 카메라: 원점이 화면의 anchor에 오도록 시야를 민다(원근은 그대로다).
    const anchor = shared.centred ? CENTRE : compact ? now.anchorM : now.anchor;
    camera.position.set(now.cam[0] + live.px * 0.32, now.cam[1] - live.py * 0.2, camZ);
    lookAt.set(now.look[0], now.look[1], now.look[2]);
    camera.lookAt(lookAt);
    camera.setViewOffset(width, height, (-anchor[0] * width) / 2, (anchor[1] * height) / 2, width, height);

    // 옷장의 따뜻함은 빛의 색온도로만 보인다.
    const warm = lerp(now.warm, lerp(0.12, 1, live.warmth), inWardrobe);
    rim.color.copy(RIM_COOL).lerp(RIM_WARM, warm);
    rim.intensity = now.rim;
    key.intensity = now.key * lerp(0.55, 1, intro);
    scene.background.setRGB(now.bg[0], now.bg[1], now.bg[2], THREE.SRGBColorSpace);
    scene.background.lerp(colourA.setRGB(0.066, 0.05, 0.043, THREE.SRGBColorSpace), inWardrobe * smooth(0.5, 1, live.warmth));
    scene.background.lerp(colourA.setRGB(0.034, 0.04, 0.056, THREE.SRGBColorSpace), inWardrobe * (1 - smooth(0, 0.4, live.warmth)));
    scene.fog.color.copy(scene.background);
    scene.fog.near = 13.5 * fit;
    scene.fog.far = 27 * fit;

    // 해: 아침 장에서는 스크롤을 따라 떠오르고, 옷장에서는 기온을 따라 낮게/높게 뜬다.
    const rise = lerp(1, smooth(0, 0.5, u[shared.index.morning]), inMorning);
    const sunPos = mark(now.sun);
    sunPos[1] = lerp(sunPos[1], lerp(-2.6, sunPos[1], rise), inMorning);
    // 옷장에서는 해가 카드들 위를 왼쪽(추운 날)에서 오른쪽(더운 날)으로 건넌다. 카드 뒤로도, 머리글 위로도 가지 않는다.
    const arc = lerp(160, 20, live.warmth) * DEG;
    sunPos[0] = lerp(sunPos[0], Math.cos(arc) * (compact ? 1.5 : 3.3), inWardrobe);
    sunPos[1] = lerp(sunPos[1], (compact ? 2.34 : 2.2) + Math.sin(arc) * (compact ? 0.08 : 0.4), inWardrobe);
    const sunPower = lerp(1, lerp(0.3, 1.15, live.warmth), inWardrobe) * lerp(1, lerp(0.35, 1, rise), inMorning) * intro;
    const sunSize = now.sunSize * lerp(1, markScale, wordmark) * lerp(1, lerp(0.7, 1.15, live.warmth) * (compact ? 0.55 : 1), inWardrobe);
    sun.position.set(sunPos[0], sunPos[1] + Math.sin(live.time * 0.7) * 0.03 * (1 - wordmark), sunPos[2]);
    sun.scale.setScalar(sunSize);
    sun.material.color.setHex(EMBER).multiplyScalar(lerp(0.72, 1, clamp(sunPower)));
    sunGlow.position.copy(sun.position);
    sunGlow.scale.setScalar(sunSize * 11 * (1 + Math.sin(live.time * 1.3) * 0.03));
    sunGlow.material.opacity = now.sunGlow * sunPower;
    sunLight.position.copy(sun.position);
    sunLight.intensity = now.sunLight * sunPower;
    sky.position.set(sun.position.x * 0.8, sun.position.y - 1.2, -13);
    sky.scale.setScalar(34);
    sky.material.opacity = now.dawn * 0.3 * lerp(1, lerp(0.25, 1, rise), inMorning) * lerp(1, lerp(0.2, 1.3, live.warmth), inWardrobe);

    // 달: 밤 장에서 뜬다. 답을 누르면 그 답의 색으로 잠깐 물든다.
    const pulse = still ? 0 : clamp(1 - (performance.now() - shared.voteAt) / 1500);
    const moonPos = mark(now.moon);
    moon.position.set(moonPos[0], moonPos[1] + Math.sin(live.time * 0.6 + 2) * 0.03 * (1 - wordmark), moonPos[2]);
    moon.scale.setScalar(now.moonSize * lerp(1, markScale, wordmark) * (1 + pulse * 0.12));
    const tint = MOON_TINT[shared.vote ?? 'none'];
    moon.material.color.setHex(INK).lerp(tint, pulse * 0.6);
    moonGlow.material.color.copy(tint);
    moonLight.color.copy(tint);
    moonGlow.position.copy(moon.position);
    moonGlow.scale.setScalar(now.moonSize * 11 * (1 + pulse * 0.5));
    moonGlow.material.opacity = now.moonGlow * (1 + pulse * 0.8);
    moonLight.position.copy(moon.position);
    moonLight.intensity = now.moonLight * (1 + pulse * 1.5);
    stars.material.opacity = now.stars * 0.55;
    stars.position.x = live.px * -0.25 + Math.sin(live.time * 0.05) * 0.4;

    // 카드: 앞자리를 기준으로 원둘레에 놓인다. 펼침각이 60°인 옷장에서는 앞과 양옆만 보이고, 더 먼 카드는 뒤로 돌아가 사라진다.
    const front = lerp(frontFor(i), frontFor(i + 1), k);
    live.front = front;
    const spread = now.spread * DEG;
    const ring = smooth(40, 58, now.spread);
    const arrive = u[shared.index.collect];
    // 밤에 고른 답은 오늘 옷의 카드에 기록으로 남는다. 답하기 전의 장(첫 화면, 낮)에서는 보이지 않는다.
    if (shared.vote !== stamped && plainCaption) {
      const vote = shared.vote;
      stamped = vote;
      const text = `${cards[TODAY].spec.worn} · ${VOTE_LABEL[vote]}`;
      (document.fonts?.load ? document.fonts.load("400 46px 'Pretendard Variable'", VOTE_LABEL[vote]).catch(() => {}) : Promise.resolve()).then(() => {
        if (stamped !== vote) return; // 그 사이에 다른 답을 눌렀다
        stampedCaption?.dispose();
        stampedCaption = captionTexture(text);
      });
    }
    const todayCaption = stampedCaption && live.t > shared.index.night - 0.5 ? stampedCaption : plainCaption;
    if (todayCaption && cards[TODAY].caption.material.map !== todayCaption) cards[TODAY].caption.material.map = todayCaption;
    live.stamp = !!stampedCaption && todayCaption === stampedCaption; // 화면을 찍는 도구가 읽는 값
    cards.forEach((card, n) => {
      const flat = n - front;
      const d = flat; // 기온은 원이 아니라 선이다. 가장 추운 옷 옆에 가장 더운 옷이 오지 않게, 돌려서 잇지 않는다.
      const theta = d * spread;
      const frontness = clamp(1 - Math.abs(d));
      // 낮 장에서는 가까운 카드부터 차례로 어둠에서 걸어 나온다.
      const stagger = 0.06 + Math.min(3, Math.abs(flat)) * 0.13;
      const arrived = smooth(stagger, stagger + 0.3, arrive);
      const pushAt = (chapter) => (chapter === shared.index.collect ? lerp(17, 0.5, arrived) : STATES[chapter].push);
      const push = lerp(pushAt(i), pushAt(i + 1), k);
      const back = (1 - frontness) * push + now.cardsFade * 17;
      const float = Math.sin(live.time * 0.55 + n * 1.7) * 0.035 * (1 - ring * 0.5);
      card.group.position.set(
        now.cards[0] + Math.sin(theta) * now.radius,
        now.cards[1] + float + (1 - intro) * -0.7 * frontness,
        now.cards[2] + Math.cos(theta) * now.radius - now.radius - back,
      );
      card.group.rotation.y = theta * now.face + live.px * 0.07 * frontness + (1 - intro) * -0.5 * frontness;
      card.group.rotation.x = -live.py * 0.04 * frontness;
      // 회전 진열대에서는 뒤로 돌아간 카드가 작아지며 사라진다(앞 카드 뒤로 비쳐 보이지 않게).
      const away = ring * smooth(1.1, 1.8, Math.abs(d));
      card.group.scale.setScalar(1 - away * 0.999);
      card.group.visible = back < 16.5 && away < 0.98;
      card.caption.material.opacity = now.captions * intro * lerp(0.4, 0.9, frontness) * (1 - away);
      // 옷은 불러온 뒤에 부풀듯이 나타난다.
      if (card.garment) {
        card.shown = Math.min(1, card.shown + dt * 2.2 * rate);
        const pop = 1 - Math.pow(1 - card.shown, 3);
        card.hanger.scale.setScalar(lerp(0.82, 1, pop));
        card.hanger.visible = true;
        card.hanger.rotation.y = Math.sin(live.time * 0.5 + n) * 0.05 * frontness + live.px * 0.1 * frontness;
      } else card.hanger.visible = false;
      const voteGlow = n === Math.round(front) ? pulse : 0;
      card.halo.material.opacity = (0.07 + 0.1 * frontness) * intro + voteGlow * 0.5;
      card.halo.material.color.copy(colourA.setHex(0xf3e6d2)).lerp(colourB.copy(shared.vote ? MOON_TINT[shared.vote] : colourA), voteGlow);
    });

    // 아치 틀: 앞자리 카드를 감싼다. 끝 장에서는 눕혀져 글자 D가 된다.
    const framePos = mark(now.frame);
    const frameScale = lerp(now.frameScale, now.frameScale * markScale, wordmark) * (1 + Math.sin(pulse * Math.PI) * 0.03);
    setFrameLeg(now.frameLeg);
    frame.position.set(framePos[0], framePos[1] + ARCH.lift * (1 - wordmark) + Math.sin(live.time * 0.55 + TODAY * 1.7) * 0.035 * (1 - wordmark) + (1 - intro) * -0.7, framePos[2] + 0.02);
    frame.rotation.set(-live.py * 0.04 * (1 - wordmark), live.px * 0.07 * (1 - wordmark) + (1 - intro) * -0.5, now.frameRot * DEG);
    frame.scale.setScalar(frameScale);

    // 로고의 두 고리: 끝 장에서 안개 너머에서 앞으로 나온다.
    for (const [ring, at] of [[o1, now.o1], [o2, now.o2]]) {
      const p = mark(at);
      ring.position.set(p[0], p[1], p[2]);
      ring.scale.setScalar(lerp(1, markScale, wordmark));
      ring.visible = p[2] > FAR + 1;
    }

    // 옷장의 눈금판: 카드들이 도는 원의 바닥. 아래에서 올라오고, 카드와 같이 돈다.
    table.position.set(now.cards[0], now.cards[1] - TABLE.drop - (1 - now.table) * 8, now.cards[2] - now.radius);
    table.visible = now.table > 0.02;
    ticks.rotation.y = -front * spread;
    marker.scale.setScalar(1 + Math.sin(live.time * 2) * 0.08);

    // 원칙 장의 가는 고리
    orbit.position.set(now.phone[0], now.phone[1] - 1.78 * now.phoneScale, now.phone[2]);
    orbit.scale.setScalar(Math.max(0.0001, now.orbit) * 1.9);
    orbit.visible = now.orbit > 0.02;
    bead.position.set(Math.cos(live.time * 0.7), Math.sin(live.time * 0.7), 0);

    // 폰
    // 앱 장으로 들어올 때는 뒷면(카메라)을 보이며 먼저 올라오고, 다 올라온 뒤에 화면 쪽으로 돌아선다.
    const appAt = shared.index.app, entering = live.t < appAt, enter = clamp(live.t - (appAt - 1));
    const arrival = entering && enter > 0 ? forScreen(STATES[appAt], compact) : now; // 폰이 안 보이는 장에서는 계산하지 않는다
    const phoneY = entering ? lerp(HIDE_BELOW, arrival.phone[1], smooth(0.05, 0.62, enter)) : now.phone[1];
    const phoneRot = entering ? lerp(PHONE_BACK, arrival.phoneRot, smooth(0.52, 1, enter)) : now.phoneRot;
    phone.position.set(now.phone[0], phoneY + Math.sin(live.time * 0.5 + 1) * 0.04, now.phone[2]);
    phone.rotation.set(-0.04 - live.py * 0.05, phoneRot * DEG + live.px * 0.1, 0.015);
    phone.scale.setScalar(arrival.phoneScale);
    phone.visible = phoneY > HIDE_BELOW + 0.6;
    // 폰 화면: 앱 장에서는 app.js가 정한 화면(오늘, 옷장, 그날의 착장)으로 부드럽게 넘어간다.
    // 원칙 장으로 가면 동의 화면이 그 위를 바로 덮는다(사이 화면을 거치지 않는다). 화면 이름이 아직 화면에 보이는 동안(shared.hold)에는 덮지 않는다.
    live.screenAt = damp(live.screenAt, shared.screen, still ? 400 : 9, dt);
    live.cover = damp(live.cover, shared.hold ? 0 : smooth(0.3, 0.7, live.t - shared.index.app), still ? 400 : 12, dt);
    live.screen = lerp(live.screenAt, 3, live.cover); // 검사 도구가 읽는 값: 0 오늘, 1 옷장, 2 그날의 착장, 3 동의 화면(정수가 아니면 넘어가는 중)
    device.show(live.screenAt, live.cover);

    renderer.render(scene, camera);
    if (!firstFrame) { firstFrame = true; onFirstFrame?.(); }
  }

  // 첫 화면의 옷(트렌치코트)을 기다렸다가 그리기 시작하고, 나머지는 뒤따라 온다.
  setFrameLeg(ARCH.leg);
  await Promise.race([loadGarment(cards[TODAY]).catch(giveUp), new Promise((r) => setTimeout(r, 2500))]);
  if (broken) throw new Error('garment model failed to load');
  for (const card of cards) if (card.index !== TODAY) loadGarment(card).catch(giveUp);
  renderer.compile(scene, camera);
  last = performance.now();
  requestAnimationFrame(tick);

  return { renderer, scene, camera, live, resize, device };
}

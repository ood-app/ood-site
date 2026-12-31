// O:OD 소개 페이지의 폰.
//
// 요즘 플래그십 폰의 생김새로 만든다: 평평한 알루미늄 옆면, 화면 위쪽의 알약 모양 카메라 구멍,
// 뒷면 위쪽을 가로지르는 카메라 턱과 렌즈 셋. 비율은 150 × 71.9 × 8.75mm, 화면은 402 × 874pt를 따른다.
// 어느 회사의 로고도 이름도 넣지 않는다.
//
// 화면에는 앱의 화면 그림을 여러 장 겹쳐 두고 show(v)로 넘긴다(v가 1.4면 둘째 화면 위에 셋째가 40% 비친다).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1.5, H = W * 150 / 71.9, D = W * 8.75 / 71.9;
const CORNER = 0.232, EDGE = 0.02;
const SCREEN = { w: W * 66.9 / 71.9, h: W * 145.4 / 71.9 }; // 6.3형 화면
const PT = SCREEN.w / 402; // 화면 1pt의 길이
export const DEVICE = { width: W, height: H, depth: D };

function roundedRect(w, h, r) {
  const x = -w / 2, y = -h / 2, s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** 모서리가 둥근 판. 앞뒤 모서리도 EDGE만큼 둥글고, 두께의 가운데가 z = 0이다. */
function slab(w, h, r, depth, edge = EDGE) {
  const geo = new THREE.ExtrudeGeometry(roundedRect(w - edge * 2, h - edge * 2, Math.max(0.001, r - edge)), {
    depth: depth - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 5, curveSegments: 28,
  });
  geo.translate(0, 0, -(depth - edge * 2) / 2);
  return geo;
}

/** 둥근 네모 면. 그림을 입힐 수 있게 uv를 0~1로 편다. */
function face(w, h, r) {
  const geo = new THREE.ShapeGeometry(roundedRect(w, h, r), 28);
  const position = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  return geo;
}

/**
 * 앱 화면 그림 한 장을 폰 화면에 앉힌다.
 *
 * 화면 그림(저장소의 README용 스크린샷)은 Android에서 찍은 것이라 맨 위에 상태 표시줄 자리(strip)가 비어 있고,
 * 둘레에 테두리(inset)와 둥근 모서리가 그려져 있다. 그 둘을 잘라 내고, 폰의 상태 표시줄 자리 바로 아래부터 놓는다.
 * 아래쪽 독이 화면 끝에 닿지 않을 만큼만 키우기 때문에 양옆이 조금 남는데, 그 자리와 상태 표시줄 자리는
 * 그림의 가장자리 색을 늘여서 채운다(배경과 사진이 화면 끝까지 이어져 보인다).
 */
export function screenTexture(image, { time = '7:30', inset = 2, strip = 48 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 804;   // 402 × 874pt의 두 배
  canvas.height = 1748;
  const ctx = canvas.getContext('2d');
  const STATUS = 108;   // 상태 표시줄 자리(54pt)
  const sw = image.width - inset * 2, sh = image.height - strip - inset;
  const dw = Math.round(canvas.width * 0.96), scale = dw / sw, x0 = Math.round((canvas.width - dw) / 2);
  ctx.drawImage(image, inset, strip + 1, sw, 1, x0, 0, dw, STATUS + 1);            // 첫 줄의 색을 위로 늘인다
  ctx.drawImage(image, inset, strip, sw, sh, x0, STATUS, dw, sh * scale);
  ctx.drawImage(canvas, x0 + 1, 0, 1, canvas.height, 0, 0, x0 + 1, canvas.height);  // 왼쪽 가장자리
  ctx.drawImage(canvas, x0 + dw - 2, 0, 1, canvas.height, x0 + dw - 1, 0, canvas.width - x0 - dw + 1, canvas.height); // 오른쪽
  const top = ctx.getImageData(138, 40, 1, 1).data;
  const ink = (top[0] * 0.299 + top[1] * 0.587 + top[2] * 0.114) > 140 ? '#141414' : '#f4f1ea';
  ctx.fillStyle = ink;
  ctx.font = "600 33px 'Pretendard Variable', Pretendard, -apple-system, 'Helvetica Neue', sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(time, 138, 61);
  // 신호 막대 넷
  for (let i = 0; i < 4; i++) ctx.fillRect(604 + i * 11, 71 - (8 + i * 5), 7, 8 + i * 5);
  // 배터리
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.roundRect(664, 47, 50, 25, 8);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.roundRect(668, 51, 36, 17, 4.5);
  ctx.fill();
  ctx.globalAlpha = 0.45;
  ctx.fillRect(717, 55, 3.5, 9);
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createDevice({ screens = 1, colour = 0xd27a48 } = {}) {
  const group = new THREE.Group();

  // 몸: 양극 처리한 알루미늄. 브랜드의 오렌지에 맞춘 색이다.
  const aluminium = new THREE.MeshPhysicalMaterial({ color: colour, metalness: 0.92, roughness: 0.4, envMapIntensity: 1.5 });
  const polished = new THREE.MeshPhysicalMaterial({ color: colour, metalness: 1, roughness: 0.2, envMapIntensity: 1.7 });
  group.add(new THREE.Mesh(slab(W, H, CORNER, D), aluminium));

  // 앞: 검은 유리, 그 위에 화면들
  const front = D / 2;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x040405, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 });
  const frontGlass = new THREE.Mesh(face(W - 0.018, H - 0.018, CORNER - 0.009), glass);
  frontGlass.position.z = front + 0.0006;
  group.add(frontGlass);
  const screenGeo = face(SCREEN.w, SCREEN.h, CORNER - (W - SCREEN.w) / 2);
  const layers = Array.from({ length: screens }, (_, i) => {
    const material = new THREE.MeshBasicMaterial({ color: 0x050506, transparent: i > 0, opacity: i > 0 ? 0 : 1, toneMapped: false });
    const mesh = new THREE.Mesh(screenGeo, material);
    mesh.position.z = front + 0.0014 + i * 0.0003;
    mesh.renderOrder = 2 + i;
    group.add(mesh);
    return material;
  });
  const island = new THREE.Mesh(face(125 * PT, 37 * PT, 18.5 * PT), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  island.position.set(0, SCREEN.h / 2 - (11 + 18.5) * PT, front + 0.0014 + screens * 0.0003 + 0.0004);
  island.renderOrder = 3 + screens;
  const selfie = new THREE.Mesh(new THREE.CircleGeometry(5.2 * PT, 24), new THREE.MeshBasicMaterial({ color: 0x0c1220 }));
  selfie.position.set(38 * PT, island.position.y, island.position.z + 0.0003);
  selfie.renderOrder = 4 + screens;
  group.add(island, selfie);

  // 옆: 왼쪽에 동작 버튼과 음량 둘, 오른쪽에 전원과 카메라 버튼
  const button = (side, y, length, out = 0.012) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.03, length, 0.066, 3, 0.012), polished);
    mesh.position.set(side * (W / 2 + out - 0.012), y, 0);
    group.add(mesh);
  };
  button(-1, 0.87, 0.14);
  button(-1, 0.58, 0.25);
  button(-1, 0.27, 0.25);
  button(1, 0.44, 0.42);
  button(1, -0.56, 0.3, 0.004);

  // 뒤: 위쪽을 가로지르는 카메라 턱, 아래쪽의 유리판
  const back = -D / 2;
  const plateau = { w: W - 0.11, h: 0.8, y: H / 2 - 0.058 - 0.4, rise: 0.05 };
  const plateauMesh = new THREE.Mesh(slab(plateau.w, plateau.h, 0.25, plateau.rise * 2, 0.014), aluminium);
  plateauMesh.position.set(0, plateau.y, back);
  group.add(plateauMesh);
  const panel = { w: W - 0.2, top: plateau.y - plateau.h / 2 - 0.075, bottom: -H / 2 + 0.105 };
  const backGlass = new THREE.Mesh(
    face(panel.w, panel.top - panel.bottom, 0.15),
    new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.06), metalness: 0.5, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.4 }),
  );
  backGlass.rotation.y = Math.PI;
  backGlass.position.set(0, (panel.top + panel.bottom) / 2, back - 0.0008);
  group.add(backGlass);

  // 렌즈 셋(뒤에서 볼 때 왼쪽에 세모로), 플래시와 센서(오른쪽)
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07080b, roughness: 0.08, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 });
  const lensDeep = new THREE.MeshPhysicalMaterial({ color: 0x0d1626, roughness: 0.2, metalness: 0.6, clearcoat: 1 });
  const disc = (radius, depth, material, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 48), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, plateau.y + y, z - depth / 2);
    group.add(mesh);
  };
  const top = back - plateau.rise;
  for (const [x, y] of [[0.42, 0.19], [0.42, -0.19], [0.085, 0]]) {
    disc(0.168, 0.03, polished, x, y, top);
    disc(0.138, 0.034, lensGlass, x, y, top);
    disc(0.07, 0.036, lensDeep, x, y, top);
    disc(0.026, 0.037, lensGlass, x, y, top);
  }
  disc(0.058, 0.004, new THREE.MeshStandardMaterial({ color: 0xf3ead6, emissive: 0xf3ead6, emissiveIntensity: 0.25, roughness: 0.5 }), -0.47, 0.2, top);
  disc(0.05, 0.004, lensGlass, -0.47, -0.2, top);
  disc(0.012, 0.004, lensGlass, -0.47, 0, top);

  /** 화면 그림을 넣는다(순서대로). */
  function setScreen(i, texture) {
    layers[i].map = texture;
    layers[i].color.setHex(0xffffff);
    layers[i].needsUpdate = true;
  }
  /**
   * v번째 화면을 보인다. 소수면 다음 화면이 그만큼 비친다.
   * cover(0~1)는 마지막 화면을 그 위에 바로 덮는 정도다. 어느 화면에서든 사이 화면을 거치지 않고 마지막 화면으로 넘어갈 때 쓴다.
   */
  function show(v, cover = 0) {
    const base = Math.floor(v), over = v - base, top = layers.length - 1;
    layers.forEach((layer, i) => {
      if (i === 0) return;
      const through = i <= base ? 1 : i === base + 1 ? over : 0;
      layer.opacity = i === top ? Math.max(through, cover) : through;
    });
  }
  /** 화면마다 지금 얼마나 보이는지(0~1). 검사 도구가 읽는다. */
  const shown = () => layers.map((layer, i) => (i === 0 ? 1 : layer.opacity));
  return { group, setScreen, show, shown };
}

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as TWEEN from '@tweenjs/tween.js';

const canvas = document.getElementById("game");
const statusEl = document.getElementById("status");
const metaEl = document.getElementById("meta");

const PIECE_ICONS = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
};

const PIECE_VALUES = {
  K: 20000, Q: 900, R: 500, B: 330, N: 320, P: 100,
};

const MATERIAL_GLINT = {
  w: "rgba(230,225,215,0.8)",
  b: "rgba(40,35,30,0.8)",
};

const FILES = "abcdefgh";
const BOARD_SIZE = 8;
const HUMAN = "w";
const BOT = "b";

const ui = {
  selected: null,
  legalMoves: [],
  lastMove: null,
  botThinking: false,
  winner: null,
};

const game = {
  board: createInitialBoard(),
  turn: "w",
  castling: { wK: true, wQ: true, bK: true, bQ: true },
  enPassant: null,
  halfmove: 0,
  fullmove: 1,
};

function createInitialBoard() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(""));
  board[0] = ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"];
  board[1] = Array(8).fill("bP");
  board[6] = Array(8).fill("wP");
  board[7] = ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"];
  return board;
}



// --- Theme Definitions ---
const THEMES = {
  dungeon: {
    name: 'Dungeon',
    bodyClass: '',
    sceneBg: new THREE.Color(0x0b0c0f),
    fog: new THREE.Color(0x0a0a0c),
    fogDensity: 0.05,
    ambientColor: new THREE.Color(0x1a1410),
    ambientInt: 0.16,
    dirColor: new THREE.Color(0xf7e0b0),
    dirInt: 1.8,
    rimColor: new THREE.Color(0x283244),
    rimInt: 0.55,
    torchColor: new THREE.Color(0xff7a2a),
    torchInt: 160,
    hemiColor: new THREE.Color(0x1a1d25),
    hemiInt: 0.12,
    boardBaseColor: new THREE.Color(0x181512),
    sqLight: { color: new THREE.Color(0x6b6b66), emissive: new THREE.Color(0x1f0f00), emissiveInt: 0.55, rough: 0.9, metal: 0.08 },
    sqDark: { color: new THREE.Color(0x111112), emissive: new THREE.Color(0x120700), emissiveInt: 0.45, rough: 0.95, metal: 0.12 },
    pieceW: { color: new THREE.Color(0x7a7f85), roughness: 0.35, metalness: 0.85, clearcoat: 0.08 },
    pieceB: { color: new THREE.Color(0x2b2e33), roughness: 0.42, metalness: 0.9, clearcoat: 0.05 },
    highlightMove: 0xff6a1a,
    highlightCapture: 0x7a0000,
    highlightSelected: 0xffb347,
  },
  sky: {
    name: 'Peaceful Sky',
    bodyClass: 'theme-sky',
    sceneBg: new THREE.Color(0xbfd8ff),
    fog: new THREE.Color(0xd7e6ff),
    fogDensity: 0.008,
    ambientColor: new THREE.Color(0xffffff),
    ambientInt: 0.58,
    dirColor: new THREE.Color(0xfff4d4),
    dirInt: 1.4,
    rimColor: new THREE.Color(0x8fb4ff),
    rimInt: 0.25,
    torchColor: new THREE.Color(0xffffff),
    torchInt: 0,
    hemiColor: new THREE.Color(0xbfd8ff),
    hemiInt: 0.6,
    boardBaseColor: new THREE.Color(0xe7e2d8),
    sqLight: { color: new THREE.Color(0xf7f7f2), emissive: new THREE.Color(0x000000), emissiveInt: 0, rough: 0.2, metal: 0.05 },
    sqDark: { color: new THREE.Color(0x1f1f22), emissive: new THREE.Color(0x000000), emissiveInt: 0.05, rough: 0.25, metal: 0.08 },
    pieceW: { color: new THREE.Color(0xfafafa), roughness: 0.18, metalness: 0.08, clearcoat: 0.2 },
    pieceB: { color: new THREE.Color(0x2f3035), roughness: 0.22, metalness: 0.25, clearcoat: 0.12 },
    highlightMove: 0x66a8ff,
    highlightCapture: 0xff8b8b,
    highlightSelected: 0x9fc7ff,
  }
};

let currentTheme = 'dungeon';

function getTheme() { return THEMES[currentTheme]; }

// --- 3D Setup ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const initialTheme = getTheme();
scene.background = initialTheme.sceneBg.clone();
scene.fog = new THREE.FogExp2(initialTheme.fog, initialTheme.fogDensity);

const camera = new THREE.PerspectiveCamera(42, canvas.clientWidth / canvas.clientHeight || 1.5, 0.1, 1000);
camera.position.set(0, 10.8, 15.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.maxPolarAngle = Math.PI / 2 - 0.15;
controls.minPolarAngle = 0.55;
controls.minDistance = 6.5;
controls.maxDistance = 25;
controls.target.set(0, 1.4, 0);

// Lighting
const ambientLight = new THREE.AmbientLight(initialTheme.ambientColor || 0xffffff, initialTheme.ambientInt);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(initialTheme.dirColor || 0xffffff, initialTheme.dirInt);
dirLight.position.set(8, 18, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 60;
dirLight.shadow.camera.left = -18;
dirLight.shadow.camera.right = 18;
dirLight.shadow.camera.top = 18;
dirLight.shadow.camera.bottom = -18;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(initialTheme.rimColor || 0xffffff, initialTheme.rimInt);
rimLight.position.set(-9, 11, -10);
scene.add(rimLight);

const torch1 = new THREE.PointLight(initialTheme.torchColor || 0xff8f3d, initialTheme.torchInt, 32, 2);
torch1.position.set(-8.5, 4.2, 8.4);
scene.add(torch1);

const torch2 = new THREE.PointLight(initialTheme.torchColor || 0xff8f3d, initialTheme.torchInt, 32, 2);
torch2.position.set(8.5, 4.2, -8.4);
scene.add(torch2);

const moonFill = new THREE.HemisphereLight(initialTheme.hemiColor || 0xffffff, 0x000000, initialTheme.hemiInt);
scene.add(moonFill);

// Board & Pieces 3D State
const boardGroup = new THREE.Group();
scene.add(boardGroup);
const squares3D = [];
let boardBaseMesh;

const SQUARE_SIZE = 1.6;
const offsetX = (BOARD_SIZE - 1) * SQUARE_SIZE / 2;
const offsetZ = (BOARD_SIZE - 1) * SQUARE_SIZE / 2;

function boardToWorld(r, c) {
  return {
    x: c * SQUARE_SIZE - offsetX,
    y: 0,
    z: r * SQUARE_SIZE - offsetZ
  };
}

function create3DBoard() {
  const geom = new THREE.BoxGeometry(SQUARE_SIZE * 0.98, 0.4, SQUARE_SIZE * 0.98);
  const theme = getTheme();

  const baseGeom = new THREE.BoxGeometry(BOARD_SIZE * SQUARE_SIZE + 1.5, 0.6, BOARD_SIZE * SQUARE_SIZE + 1.5);
  const baseMat = new THREE.MeshStandardMaterial({
    color: theme.boardBaseColor,
    roughness: 0.92,
    metalness: 0.08,
  });
  boardBaseMesh = new THREE.Mesh(baseGeom, baseMat);
  boardBaseMesh.position.y = -0.5;
  boardBaseMesh.receiveShadow = true;
  boardGroup.add(boardBaseMesh);

  for (let r = 0; r < BOARD_SIZE; r++) {
    squares3D[r] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const isLight = (r + c) % 2 === 0;
      const sqTheme = isLight ? theme.sqLight : theme.sqDark;
      
      const squareMat = new THREE.MeshStandardMaterial({
        color: sqTheme.color.clone(),
        emissive: sqTheme.emissive.clone(),
        emissiveIntensity: sqTheme.emissiveInt,
        roughness: sqTheme.rough ?? (isLight ? 0.8 : 0.95),
        metalness: sqTheme.metal ?? (isLight ? 0.1 : 0.2),
      });

      const mesh = new THREE.Mesh(geom, squareMat);
      const pos = boardToWorld(r, c);
      mesh.position.set(pos.x, -0.2, pos.z);
      mesh.receiveShadow = true;
      mesh.userData = { r, c, isLight };
      boardGroup.add(mesh);
      squares3D[r][c] = mesh;
    }
  }
  applyBoardTheme(theme);

  // Handle Theme Toggle
  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', switchTheme);
  }
}

function switchTheme() {
  const oldThemeName = currentTheme;
  currentTheme = currentTheme === 'dungeon' ? 'sky' : 'dungeon';
  const theme = getTheme();
  
  document.body.className = theme.bodyClass;

  const startValues = {
    bg: scene.background.clone(),
    fog: scene.fog.color.clone(),
    fogDensity: scene.fog.density,
    ambColor: ambientLight.color.clone(),
    amb: ambientLight.intensity,
    dirColor: dirLight.color.clone(),
    dir: dirLight.intensity,
    rimColor: rimLight.color.clone(),
    rim: rimLight.intensity,
    torchColor: torch1.color.clone(),
    torch: torch1.intensity,
    hemiColor: moonFill.color.clone(),
    hemi: moonFill.intensity,
    boardBase: boardBaseMesh.material.color.clone()
  };

  new TWEEN.Tween({ t: 0 })
    .to({ t: 1 }, 800)
    .easing(TWEEN.Easing.Quadratic.InOut)
    .onUpdate((v) => {
      scene.background.copy(startValues.bg).lerp(theme.sceneBg, v.t);
      scene.fog.color.copy(startValues.fog).lerp(theme.fog, v.t);
      scene.fog.density = startValues.fogDensity + (theme.fogDensity - startValues.fogDensity) * v.t;
      
      ambientLight.color.copy(startValues.ambColor).lerp(theme.ambientColor || startValues.ambColor, v.t);
      ambientLight.intensity = startValues.amb + (theme.ambientInt - startValues.amb) * v.t;
      dirLight.color.copy(startValues.dirColor).lerp(theme.dirColor || startValues.dirColor, v.t);
      dirLight.intensity = startValues.dir + (theme.dirInt - startValues.dir) * v.t;
      rimLight.color.copy(startValues.rimColor).lerp(theme.rimColor || startValues.rimColor, v.t);
      rimLight.intensity = startValues.rim + (theme.rimInt - startValues.rim) * v.t;
      torch1.color.copy(startValues.torchColor).lerp(theme.torchColor || startValues.torchColor, v.t);
      torch2.color.copy(startValues.torchColor).lerp(theme.torchColor || startValues.torchColor, v.t);
      torch1.intensity = startValues.torch + (theme.torchInt - startValues.torch) * v.t;
      torch2.intensity = startValues.torch + (theme.torchInt - startValues.torch) * v.t;
      moonFill.color.copy(startValues.hemiColor).lerp(theme.hemiColor || startValues.hemiColor, v.t);
      moonFill.intensity = startValues.hemi + (theme.hemiInt - startValues.hemi) * v.t;

      boardBaseMesh.material.color.copy(startValues.boardBase).lerp(theme.boardBaseColor, v.t);

      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const sq = squares3D[r][c];
          const sqTheme = sq.userData.isLight ? theme.sqLight : theme.sqDark;
          const prevTheme = THEMES[oldThemeName];
          const prevSqTheme = sq.userData.isLight ? prevTheme.sqLight : prevTheme.sqDark;
          
          sq.material.color.copy(prevSqTheme.color).lerp(sqTheme.color, v.t);
          sq.material.emissive.copy(prevSqTheme.emissive).lerp(sqTheme.emissive, v.t);
          sq.material.emissiveIntensity = prevSqTheme.emissiveInt + (sqTheme.emissiveInt - prevSqTheme.emissiveInt) * v.t;
        }
      }
    })
    .onComplete(() => {
      applyBoardTheme(theme);
      sync3DPieces();
      updateHighlights();
    })
    .start();
}

function applyBoardTheme(theme) {
  if (!boardBaseMesh) return;
  boardBaseMesh.material.color.copy(theme.boardBaseColor);
  boardBaseMesh.material.needsUpdate = true;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const sq = squares3D[r][c];
      const sqTheme = sq.userData.isLight ? theme.sqLight : theme.sqDark;
      sq.material.color.copy(sqTheme.color);
      sq.material.emissive.copy(sqTheme.emissive);
      sq.material.emissiveIntensity = sqTheme.emissiveInt;
      sq.material.roughness = sqTheme.rough ?? sq.material.roughness;
      sq.material.metalness = sqTheme.metal ?? sq.material.metalness;
      sq.material.needsUpdate = true;
    }
  }
}

// ─── Canvas Texture Generators ───
function makeCanvasTexture(drawFn, w = 64, h = 64) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skinTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#c8a882';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(${150 + Math.random() * 40},${125 + Math.random() * 40},${95 + Math.random() * 35},0.18)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  ctx.strokeStyle = 'rgba(95,70,55,0.08)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * w, Math.random() * h);
    ctx.lineTo(Math.random() * w, Math.random() * h);
    ctx.stroke();
  }
}, 128, 128);
const armorTex = makeCanvasTexture((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#e8e8e8'); g.addColorStop(1, '#acacac');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  for (let y = 0; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`;
    const px = Math.random() * w;
    const py = Math.random() * h;
    ctx.fillRect(px, py, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}, 128, 128);
const chainTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#cccccc';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
    ctx.beginPath(); ctx.arc(x + (y % 8 === 0 ? 0 : 2), y, 1.5, 0, Math.PI * 2); ctx.stroke();
  }
}, 128, 128);
const clothTex = makeCanvasTexture((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#dddddd');
  g.addColorStop(1, '#aaaaaa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  for (let y = 3; y < h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + 2);
    ctx.stroke();
  }
}, 128, 128);
const leatherTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#cccccc';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`;
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}, 128, 128);

const skinMat = new THREE.MeshStandardMaterial({
  map: skinTex,
  bumpMap: skinTex,
  bumpScale: 0.02,
  roughness: 0.85,
  metalness: 0.0,
});
const armorMatW = new THREE.MeshPhysicalMaterial({
  map: armorTex,
  bumpMap: armorTex,
  bumpScale: 0.08,
  color: 0xffffff,
  roughness: 0.8,
  metalness: 0.1,
  clearcoat: 0.1,
  clearcoatRoughness: 0.7,
});
const armorMatB = new THREE.MeshPhysicalMaterial({
  map: armorTex,
  bumpMap: armorTex,
  bumpScale: 0.08,
  color: 0x111111,
  roughness: 0.85,
  metalness: 0.15,
  clearcoat: 0.1,
  clearcoatRoughness: 0.8,
});
const chainMatW = new THREE.MeshStandardMaterial({
  map: chainTex,
  bumpMap: chainTex,
  bumpScale: 0.05,
  color: 0xe0e0e0,
  roughness: 0.9,
  metalness: 0.1,
});
const chainMatB = new THREE.MeshStandardMaterial({
  map: chainTex,
  bumpMap: chainTex,
  bumpScale: 0.05,
  color: 0x1f1f1f,
  roughness: 0.9,
  metalness: 0.15,
});
const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeeeedd, roughness: 0.3 });
const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.2 });
const browMat = new THREE.MeshStandardMaterial({ color: 0x2f221d, roughness: 0.95 });
const lipMat = new THREE.MeshStandardMaterial({ color: 0x8b4040, roughness: 0.9 });
const nailMat = new THREE.MeshStandardMaterial({ color: 0xe0c4ad, roughness: 0.6 });
const clothMatW = new THREE.MeshStandardMaterial({
  map: clothTex, bumpMap: clothTex, bumpScale: 0.03,
  color: 0xffffff, roughness: 0.93, metalness: 0.02, side: THREE.DoubleSide,
});
const clothMatB = new THREE.MeshStandardMaterial({
  map: clothTex, bumpMap: clothTex, bumpScale: 0.03,
  color: 0x111111, roughness: 0.93, metalness: 0.02, side: THREE.DoubleSide,
});
const hairMat = new THREE.MeshStandardMaterial({
  map: leatherTex, bumpMap: leatherTex, bumpScale: 0.03,
  color: 0x2b221e, roughness: 0.9, metalness: 0.0,
});
const leatherMatW = new THREE.MeshStandardMaterial({
  map: leatherTex, bumpMap: leatherTex, bumpScale: 0.05,
  color: 0xdcdcdc, roughness: 0.8, metalness: 0.05,
});
const leatherMatB = new THREE.MeshStandardMaterial({
  map: leatherTex, bumpMap: leatherTex, bumpScale: 0.05,
  color: 0x151515, roughness: 0.8, metalness: 0.05,
});
const goldMat = new THREE.MeshPhysicalMaterial({
  color: 0xd0ad4f,
  roughness: 0.28,
  metalness: 0.94,
  clearcoat: 0.2,
  clearcoatRoughness: 0.25,
});
const mossMat = new THREE.MeshStandardMaterial({ color: 0x4a6b2a, roughness: 1.0, metalness: 0.0 });

const stoneTex = makeCanvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#6a6a69';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    const shade = 72 + Math.random() * 100;
    ctx.fillStyle = `rgba(${shade},${shade},${shade + Math.random() * 18},0.18)`;
    const r = 1 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(25,25,25,0.18)';
  for (let i = 0; i < 32; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * w, Math.random() * h);
    ctx.lineTo(Math.random() * w, Math.random() * h);
    ctx.stroke();
  }
}, 256, 256);

const boardLightTex = makeCanvasTexture((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#a9a29a');
  g.addColorStop(1, '#7f7a74');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 180; i++) {
    const shade = 150 + Math.random() * 60;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.14)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}, 256, 256);

const boardDarkTex = makeCanvasTexture((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#46433f');
  g.addColorStop(1, '#2a2927');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 210; i++) {
    const shade = 50 + Math.random() * 70;
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 8},0.17)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
  }
}, 256, 256);

const stoneMatW = new THREE.MeshPhysicalMaterial({
  map: stoneTex,
  bumpMap: stoneTex,
  bumpScale: 0.11,
  color: 0xbec2c6,
  roughness: 0.92,
  metalness: 0.03,
  clearcoat: 0.06,
  clearcoatRoughness: 0.95,
});
const stoneMatB = new THREE.MeshPhysicalMaterial({
  map: stoneTex,
  bumpMap: stoneTex,
  bumpScale: 0.14,
  color: 0x4b5055,
  roughness: 0.93,
  metalness: 0.04,
  clearcoat: 0.03,
  clearcoatRoughness: 0.95,
});

const EXTERNAL_MODEL_URLS = {
  soldier: './assets/models/Soldier.glb',
  horse: './assets/models/Horse.glb',
};

const PIECE_MAX_FOOTPRINT = SQUARE_SIZE * 0.42;

const PIECE_ASSET_MANIFEST = {
  P: {
    model: 'soldier',
    targetHeight: 1.1,
    yaw: Math.PI,
    profile: 'pawn',
    footprintRadius: SQUARE_SIZE * 0.34,
    propScale: 0.55,
    separationProfile: 0.75,
  },
  R: {
    model: 'soldier',
    targetHeight: 1.22,
    yaw: Math.PI,
    profile: 'rook',
    footprintRadius: SQUARE_SIZE * 0.35,
    propScale: 0.62,
    separationProfile: 0.8,
  },
  N: {
    model: 'horse',
    targetHeight: 1.18,
    yaw: Math.PI,
    profile: 'knight',
    footprintRadius: SQUARE_SIZE * 0.39,
    propScale: 0.7,
    separationProfile: 0.82,
  },
  B: {
    model: 'soldier',
    targetHeight: 1.3,
    yaw: Math.PI,
    profile: 'bishop',
    footprintRadius: SQUARE_SIZE * 0.35,
    propScale: 0.66,
    separationProfile: 0.78,
  },
  Q: {
    model: 'soldier',
    targetHeight: 1.42,
    yaw: Math.PI,
    profile: 'queen',
    footprintRadius: SQUARE_SIZE * 0.36,
    propScale: 0.72,
    separationProfile: 0.82,
  },
  K: {
    model: 'soldier',
    targetHeight: 1.48,
    yaw: Math.PI,
    profile: 'king',
    footprintRadius: SQUARE_SIZE * 0.38,
    propScale: 0.78,
    separationProfile: 0.85,
  },
};

// ─── Helpers ───
function addMoss(group, positions) {
  for (const [x, y, z, s] of positions) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s || 0.08, 0), mossMat);
    m.position.set(x, y, z); m.scale.set(1, 0.6, 1);
    m.userData.isMoss = true;
    group.add(m);
  }
}

function markPart(obj, tag, extras = {}) {
  obj.userData = { ...obj.userData, [tag]: true, ...extras };
  return obj;
}

function createCapsulePart(radius, length, tag = 'isArmor', scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 16));
  mesh.scale.set(scale[0], scale[1], scale[2]);
  return markPart(mesh, tag);
}

function createScaledSphere(radius, tag = 'isArmor', scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12));
  mesh.scale.set(scale[0], scale[1], scale[2]);
  return markPart(mesh, tag);
}

function createLathedSkirt(points, tag = 'isChain') {
  return markPart(
    new THREE.Mesh(new THREE.LatheGeometry(points, 20)),
    tag
  );
}

function createPedestal(scale = 1) {
  const base = new THREE.Group();
  const foot = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.44 * scale, 0.5 * scale, 0.14 * scale, 24)), 'isArmor');
  foot.position.y = 0.07 * scale;
  base.add(foot);

  const ring = markPart(new THREE.Mesh(new THREE.TorusGeometry(0.37 * scale, 0.035 * scale, 8, 24)), 'isArmor');
  ring.position.y = 0.14 * scale;
  ring.rotation.x = Math.PI / 2;
  base.add(ring);

  const plinth = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.34 * scale, 0.38 * scale, 0.1 * scale, 24)), 'isArmor');
  plinth.position.y = 0.22 * scale;
  base.add(plinth);
  return base;
}

function createBreastplate(scale = 1) {
  const plate = createScaledSphere(0.18 * scale, 'isArmor', [1.08, 1.12, 0.65]);
  plate.position.z = 0.08 * scale;
  return plate;
}

function createFauld(scale = 1, tag = 'isChain') {
  const points = [
    new THREE.Vector2(0.12 * scale, 0),
    new THREE.Vector2(0.16 * scale, 0.05 * scale),
    new THREE.Vector2(0.22 * scale, 0.14 * scale),
    new THREE.Vector2(0.25 * scale, 0.28 * scale),
  ];
  return createLathedSkirt(points, tag);
}

function createRobe(scale = 1) {
  const points = [
    new THREE.Vector2(0.1 * scale, 0),
    new THREE.Vector2(0.14 * scale, 0.08 * scale),
    new THREE.Vector2(0.24 * scale, 0.9 * scale),
    new THREE.Vector2(0.36 * scale, 1.45 * scale),
  ];
  return createLathedSkirt(points, 'isCloth');
}

function createCloak(scale = 1) {
  const cloak = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.33 * scale, 1.35 * scale, 20, 1, true)), 'isCloth');
  cloak.scale.z = 0.76;
  cloak.rotation.y = Math.PI;
  return cloak;
}

function createPauldron(scale = 1) {
  return markPart(
    new THREE.Mesh(new THREE.SphereGeometry(0.12 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    'isArmor'
  );
}

function createHelmet(scale = 1, style = 'open') {
  const helmet = new THREE.Group();
  const dome = markPart(
    new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    'isArmor'
  );
  dome.position.y = 0.04 * scale;
  helmet.add(dome);

  const brow = markPart(new THREE.Mesh(new THREE.TorusGeometry(0.12 * scale, 0.025 * scale, 6, 18)), 'isArmor');
  brow.rotation.x = Math.PI / 2;
  brow.position.set(0, -0.015 * scale, 0.01 * scale);
  helmet.add(brow);

  if (style === 'great') {
    const mask = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.14 * scale, 0.22 * scale, 16)), 'isArmor');
    mask.position.set(0, -0.06 * scale, 0.04 * scale);
    mask.scale.z = 0.82;
    helmet.add(mask);
  } else {
    const noseGuard = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.03 * scale, 0.17 * scale, 0.05 * scale)), 'isArmor');
    noseGuard.position.set(0, -0.06 * scale, 0.125 * scale);
    helmet.add(noseGuard);
  }

  if (style === 'plume') {
    const plume = markPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.05 * scale, 0.35 * scale, 8, 12)), 'isCloth');
    plume.position.set(0, 0.24 * scale, -0.06 * scale);
    plume.rotation.z = 0.2;
    plume.rotation.x = -0.2;
    helmet.add(plume);
  }

  return helmet;
}

function createShield(style = 'kite', scale = 1) {
  const shape = new THREE.Shape();
  if (style === 'tower') {
    shape.moveTo(-0.16 * scale, 0.26 * scale);
    shape.lineTo(0.16 * scale, 0.26 * scale);
    shape.lineTo(0.17 * scale, -0.26 * scale);
    shape.lineTo(-0.17 * scale, -0.26 * scale);
  } else {
    shape.moveTo(0, -0.34 * scale);
    shape.bezierCurveTo(0.2 * scale, -0.12 * scale, 0.22 * scale, 0.22 * scale, 0.08 * scale, 0.34 * scale);
    shape.lineTo(-0.08 * scale, 0.34 * scale);
    shape.bezierCurveTo(-0.22 * scale, 0.22 * scale, -0.2 * scale, -0.12 * scale, 0, -0.34 * scale);
  }
  const body = markPart(
    new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.045 * scale, bevelEnabled: false })),
    'isShield',
    { isArmor: true }
  );
  body.rotation.x = Math.PI;
  body.rotation.z = Math.PI;
  return body;
}

function createSword(length = 0.9, scale = 1) {
  const sword = new THREE.Group();
  const blade = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.045 * scale, length * scale, 0.022 * scale)), 'isWeapon');
  blade.position.y = length * scale * 0.5;
  sword.add(blade);

  const guard = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 0.045 * scale, 0.05 * scale)), 'isArmor');
  guard.position.y = length * scale;
  sword.add(guard);

  const grip = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.025 * scale, 0.18 * scale, 8)), 'isLeather');
  grip.position.y = length * scale + 0.12 * scale;
  sword.add(grip);

  const pommel = markPart(new THREE.Mesh(new THREE.SphereGeometry(0.04 * scale, 10, 10)), 'isGold');
  pommel.position.y = length * scale + 0.23 * scale;
  sword.add(pommel);
  return sword;
}

function createStaff(length = 1.8, scale = 1) {
  const staff = new THREE.Group();
  const shaft = markPart(
    new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.03 * scale, length * scale, 8)),
    'isStaff',
    { isLeather: true }
  );
  shaft.position.y = length * scale * 0.5;
  staff.add(shaft);

  const head = markPart(new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 12, 12)), 'isGold');
  head.position.y = length * scale + 0.06 * scale;
  staff.add(head);
  return staff;
}

function createMace(scale = 1) {
  const mace = new THREE.Group();
  const handle = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.035 * scale, 0.03 * scale, 0.8 * scale, 8)), 'isLeather');
  handle.position.y = 0.4 * scale;
  mace.add(handle);

  const head = markPart(new THREE.Mesh(new THREE.SphereGeometry(0.12 * scale, 12, 12)), 'isArmor');
  head.position.y = 0.8 * scale;
  mace.add(head);

  for(let i=0; i<6; i++) {
    const spike = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.04 * scale, 0.15 * scale, 4)), 'isArmor');
    const angle = (i / 6) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.12 * scale, 0.8 * scale, Math.sin(angle) * 0.12 * scale);
    spike.rotation.x = Math.PI / 2;
    spike.rotation.z = -angle;
    mace.add(spike);
  }
  const topSpike = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.04 * scale, 0.15 * scale, 4)), 'isArmor');
  topSpike.position.y = 0.92 * scale;
  mace.add(topSpike);

  return mace;
}

function createLance(scale = 1) {
  const lance = new THREE.Group();
  const shaft = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.03 * scale, 2.0 * scale, 12)), 'isLeather');
  shaft.position.y = 1.0 * scale;
  lance.add(shaft);

  const guard = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.18 * scale, 12)), 'isArmor');
  guard.position.y = 0.4 * scale;
  guard.rotation.x = Math.PI;
  lance.add(guard);

  const tip = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.03 * scale, 0.3 * scale, 8)), 'isArmor');
  tip.position.y = 2.15 * scale;
  lance.add(tip);

  return lance;
}

function createBook(scale = 1) {
  const book = new THREE.Group();
  const cover = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.05 * scale, 0.24 * scale)), 'isLeather');
  book.add(cover);
  const pages = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.15 * scale, 0.036 * scale, 0.2 * scale)), 'isCloth');
  pages.position.y = 0.008 * scale;
  book.add(pages);
  return book;
}

function createCrown(scale = 1) {
  const crown = new THREE.Group();
  const ring = markPart(new THREE.Mesh(new THREE.TorusGeometry(0.12 * scale, 0.03 * scale, 8, 18)), 'isGold');
  ring.rotation.x = Math.PI / 2;
  crown.add(ring);
  for (let i = 0; i < 5; i++) {
    const spike = markPart(new THREE.Mesh(new THREE.ConeGeometry(0.03 * scale, 0.12 * scale, 5)), 'isGold');
    const angle = (i / 5) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.12 * scale, 0.09 * scale, Math.sin(angle) * 0.12 * scale);
    crown.add(spike);
  }
  return crown;
}

// Face: head + eyes + brows + ears + nose + mouth + hair cap
function addFace(group, headY, headR, faceZ) {
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 18, 18), skinMat);
  head.position.set(0, headY, faceZ);
  head.scale.set(0.95, 1.06, 0.92);
  head.userData.isHead = true;
  group.add(head);

  const jaw = markPart(new THREE.Mesh(new THREE.SphereGeometry(headR * 0.78, 14, 12), skinMat), 'isSkin');
  jaw.position.set(0, headY - headR * 0.28, faceZ + headR * 0.08);
  jaw.scale.set(0.9, 0.65, 0.8);
  group.add(jaw);

  const eyeGap = headR * 0.42;
  for (const side of [-1, 1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.18, 10, 10), eyeWhiteMat);
    eyeW.position.set(side * eyeGap, headY + headR * 0.08, faceZ + headR * 0.72);
    eyeW.scale.set(1, 0.65, 0.45);
    eyeW.userData.isEyeWhite = true;

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.08, 10, 10), pupilMat);
    pupil.position.set(side * eyeGap, headY + headR * 0.08, faceZ + headR * 0.83);
    pupil.userData.isPupil = true;
    group.add(eyeW, pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.22, headR * 0.035, headR * 0.03), browMat);
    brow.position.set(side * eyeGap, headY + headR * 0.26, faceZ + headR * 0.67);
    brow.rotation.z = -side * 0.16;
    brow.userData.isBrow = true;
    group.add(brow);
  }

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.14, 8, 8), skinMat);
    ear.position.set(side * headR * 0.86, headY - headR * 0.02, faceZ + headR * 0.02);
    ear.scale.set(0.6, 0.95, 0.45);
    ear.userData.isSkin = true;
    group.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.1, headR * 0.24, 7), skinMat);
  nose.position.set(0, headY - headR * 0.04, faceZ + headR * 0.77);
  nose.rotation.x = Math.PI / 2;
  nose.userData.isSkin = true;
  group.add(nose);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.3, headR * 0.045, headR * 0.05), lipMat);
  mouth.position.set(0, headY - headR * 0.28, faceZ + headR * 0.73);
  mouth.userData.isMouth = true;
  group.add(mouth);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.01, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    hairMat
  );
  hairCap.position.set(0, headY + headR * 0.18, faceZ - headR * 0.04);
  hairCap.scale.set(0.95, 0.9, 0.92);
  hairCap.userData.isHair = true;
  group.add(hairCap);
  return head;
}

function addHand(group, x, y, z, mat, handRole = 'neutral') {
  const h = new THREE.Group();
  h.userData.isHand = true;
  h.userData.handRole = handRole;

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), mat || skinMat);
  palm.scale.set(1.05, 0.72, 1.2);
  palm.userData.isSkin = true;
  h.add(palm);

  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.04, 4, 6), mat || skinMat);
    finger.position.set(-0.022 + i * 0.015, -0.05, 0.02);
    finger.rotation.x = 0.55;
    finger.userData.isFinger = true;
    finger.userData.isSkin = true;
    h.add(finger);

    const nail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.003, 0.008), nailMat);
    nail.position.set(-0.022 + i * 0.015, -0.078, 0.046);
    nail.userData.isNail = true;
    h.add(nail);
  }

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.035, 4, 6), mat || skinMat);
  thumb.position.set(-0.04, -0.012, 0.036);
  thumb.rotation.z = 0.9;
  thumb.rotation.x = 0.5;
  thumb.userData.isFinger = true;
  thumb.userData.isSkin = true;
  h.add(thumb);

  const thumbNail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.003, 0.008), nailMat);
  thumbNail.position.set(-0.054, -0.028, 0.059);
  thumbNail.rotation.z = 0.9;
  thumbNail.userData.isNail = true;
  h.add(thumbNail);

  h.position.set(x, y, z);
  group.add(h);
  return h;
}

// ─── Procedural Piece Generators ───
const pieceGeometries = {};
const externalPieceTemplates = {};
let externalAssetsReady = false;

function tagExternalMeshParts(group) {
  group.traverse((child) => {
    if (!child.isMesh) return;
    child.userData = { ...child.userData, isExternalBase: true };
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

function measureBounds(group) {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  return { box, size, center, topY: box.max.y, minY: box.min.y };
}

function centerAndGround(group) {
  const b = measureBounds(group);
  group.position.x -= b.center.x;
  group.position.z -= b.center.z;
  group.position.y -= b.minY;
  group.position.y += 0.01;
}

function getFootprintRadius(group) {
  const b = measureBounds(group);
  return Math.max(b.size.x, b.size.z) * 0.5;
}

function clampAnchorXZ(anchor, maxRadius) {
  const len = Math.hypot(anchor.x, anchor.z);
  if (len > maxRadius) {
    const k = maxRadius / len;
    anchor.x *= k;
    anchor.z *= k;
  }
  return anchor;
}

function normalizeTemplateToHeight(group, targetHeight) {
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const safeHeight = Math.max(size.y, 0.0001);
  const scale = targetHeight / safeHeight;
  group.scale.multiplyScalar(scale);
  centerAndGround(group);
}

function fitPieceTemplate(kind, group, cfg) {
  normalizeTemplateToHeight(group, cfg.targetHeight);
  const maxFootprint = Math.min(cfg.footprintRadius || PIECE_MAX_FOOTPRINT, PIECE_MAX_FOOTPRINT);
  const actualFootprint = getFootprintRadius(group);
  if (actualFootprint > maxFootprint) {
    const k = maxFootprint / Math.max(actualFootprint, 0.0001);
    group.scale.multiplyScalar(k);
    centerAndGround(group);
  }
  const measured = measureBounds(group);
  group.userData.templateHeight = measured.size.y;
  group.userData.templateFootprint = getFootprintRadius(group);
  group.userData.separationProfile = cfg.separationProfile || 0.8;
  group.userData.footprintLimit = maxFootprint;
}

function resolvePropAnchors(group, cfg) {
  const b = measureBounds(group);
  const spread = cfg.separationProfile || 0.8;
  const maxRadius = Math.min(cfg.footprintRadius || PIECE_MAX_FOOTPRINT, PIECE_MAX_FOOTPRINT) * 0.9;

  const rightHand = clampAnchorXZ(
    { x: b.size.x * (0.36 + spread * 0.08), y: b.size.y * 0.34, z: b.size.z * 0.11 },
    maxRadius
  );
  const leftHand = clampAnchorXZ(
    { x: -b.size.x * (0.36 + spread * 0.08), y: b.size.y * 0.38, z: b.size.z * 0.11 },
    maxRadius
  );
  const shoulder = clampAnchorXZ(
    { x: b.size.x * 0.23, y: b.size.y * 0.62, z: b.size.z * 0.08 },
    maxRadius
  );
  const head = { x: 0, y: b.topY + 0.05, z: 0 };
  const back = clampAnchorXZ(
    { x: 0, y: b.size.y * 0.42, z: -b.size.z * (0.15 + spread * 0.08) },
    maxRadius
  );
  return { rightHand, leftHand, shoulder, head, back, size: b.size };
}

function validateFootprint(kind, group, cfg) {
  const maxFootprint = Math.min(cfg.footprintRadius || PIECE_MAX_FOOTPRINT, PIECE_MAX_FOOTPRINT);
  const actual = getFootprintRadius(group);
  if (actual <= maxFootprint) return;
  const k = maxFootprint / Math.max(actual, 0.0001);
  group.scale.multiplyScalar(k);
  centerAndGround(group);
}

function addMovieStyleProps(group, kind, cfg) {
  const anchors = resolvePropAnchors(group, cfg);
  const pScale = cfg.propScale || 0.65;

  if (kind === 'K') {
    const crown = createCrown(0.8 * pScale);
    crown.position.set(anchors.head.x, anchors.head.y, anchors.head.z);
    group.add(crown);

    const sword = createSword(0.8 * pScale + 0.18, 0.72 * pScale + 0.32);
    sword.position.set(anchors.rightHand.x, anchors.rightHand.y, anchors.rightHand.z);
    group.add(sword);

    const shield = createShield('kite', 0.66 * pScale + 0.3);
    shield.position.set(anchors.leftHand.x, anchors.leftHand.y, anchors.leftHand.z);
    shield.rotation.y = 0.28;
    group.add(shield);
  } else if (kind === 'Q') {
    const crown = createCrown(0.68 * pScale + 0.18);
    crown.position.set(anchors.head.x, anchors.head.y, anchors.head.z);
    group.add(crown);

    const cloak = createCloak(0.62 * pScale + 0.42);
    cloak.position.set(anchors.back.x, anchors.back.y, anchors.back.z);
    group.add(cloak);
  } else if (kind === 'B') {
    const staff = createStaff(0.85 + pScale * 0.9, 0.52 + pScale * 0.28);
    staff.position.set(anchors.rightHand.x, anchors.rightHand.y * 0.95, anchors.rightHand.z);
    group.add(staff);
  } else if (kind === 'N') {
    const barding = markPart(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.45, 8, 14)), 'isArmor');
    barding.position.set(0, anchors.size.y * 0.58, 0);
    barding.scale.set(1.08, 0.58, 0.82);
    group.add(barding);

    const helm = createHelmet(0.48 + pScale * 0.35, 'great');
    const horseHead = clampAnchorXZ({ x: anchors.size.x * 0.16, y: anchors.size.y * 0.9, z: anchors.size.z * 0.26 }, cfg.footprintRadius * 0.9);
    helm.position.set(horseHead.x, horseHead.y, horseHead.z);
    helm.rotation.y = 0.26;
    group.add(helm);
  } else if (kind === 'R') {
    const crest = markPart(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10)), 'isArmor');
    crest.position.set(anchors.head.x, anchors.head.y, anchors.head.z);
    group.add(crest);

    const shield = createShield('tower', 0.52 + pScale * 0.22);
    shield.position.set(anchors.leftHand.x * 0.84, anchors.leftHand.y * 0.98, anchors.leftHand.z);
    shield.rotation.y = 0.24;
    group.add(shield);
  } else if (kind === 'P') {
    const sword = createSword(0.55 + pScale * 0.35, 0.45 + pScale * 0.28);
    sword.position.set(anchors.rightHand.x * 0.85, anchors.rightHand.y * 0.85, anchors.rightHand.z * 0.9);
    group.add(sword);
  }

  validateFootprint(kind, group, cfg);
}

function clonePieceTemplate(kind) {
  const source = pieceGeometries[kind];
  if (!source) return null;
  return source.clone(true);
}

async function loadExternalPieceTemplates() {
  const loader = new GLTFLoader();
  const loadedModels = {};

  const entries = Object.entries(EXTERNAL_MODEL_URLS);
  await Promise.all(entries.map(async ([id, url]) => {
    const gltf = await loader.loadAsync(url);
    loadedModels[id] = gltf.scene;
  }));

  for (const [kind, cfg] of Object.entries(PIECE_ASSET_MANIFEST)) {
    const baseScene = loadedModels[cfg.model];
    if (!baseScene) continue;

    const template = cloneSkinned(baseScene);
    fitPieceTemplate(kind, template, cfg);
    template.rotation.y = cfg.yaw || 0;
    tagExternalMeshParts(template);
    addMovieStyleProps(template, kind, cfg);
    template.userData = {
      ...template.userData,
      pieceKind: kind,
      isExternalTemplate: true,
      footprintRadius: cfg.footprintRadius,
      separationProfile: cfg.separationProfile,
    };
    externalPieceTemplates[kind] = template;
  }

  externalAssetsReady = Object.keys(externalPieceTemplates).length === 6;
  return externalAssetsReady;
}

function initPieceGeometries() {
  const S = SQUARE_SIZE;
  // ──── PAWN: armored infantry ────
  const pw = new THREE.Group();
  pw.add(createPedestal(0.95));
  for (const side of [-1, 1]) {
    const leg = createCapsulePart(0.055, 0.34, 'isArmor', [0.95, 1.02, 0.95]);
    leg.position.set(side * 0.1, 0.55, 0.01);
    pw.add(leg);

    const knee = createScaledSphere(0.06, 'isArmor', [1, 0.75, 1]);
    knee.position.set(side * 0.1, 0.73, 0.06);
    pw.add(knee);
  }
  const pFauld = createFauld(0.95, 'isChain');
  pFauld.position.y = 0.3;
  pw.add(pFauld);
  const pTorso = createCapsulePart(0.14, 0.34, 'isArmor', [1.15, 1.08, 0.9]);
  pTorso.position.y = 1.0;
  pw.add(pTorso);
  const pPlate = createBreastplate(0.95);
  pPlate.position.y = 1.02;
  pw.add(pPlate);
  for (const side of [-1, 1]) {
    const pauldron = createPauldron(0.95);
    pauldron.position.set(side * 0.21, 1.2, 0.02);
    pauldron.rotation.z = -side * 0.18;
    pw.add(pauldron);

    const arm = createCapsulePart(0.043, 0.3, 'isArmor', [0.9, 1, 0.9]);
    arm.position.set(side * 0.23, 0.98, 0.04);
    arm.rotation.z = -side * 0.16;
    pw.add(arm);
  }
  const pBelt = markPart(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 18)), 'isLeather');
  pBelt.position.set(0, 0.82, 0);
  pBelt.rotation.x = Math.PI / 2;
  pw.add(pBelt);
  const pNeck = createCapsulePart(0.038, 0.05, 'isSkin', [1, 1, 1]);
  pNeck.position.y = 1.31;
  pw.add(pNeck);
  addFace(pw, 1.5, S * 0.14, 0.01);
  const pHelm = createHelmet(0.88, 'open');
  pHelm.position.set(0, 1.57, 0);
  pw.add(pHelm);
  const pSword = createSword(0.62, 0.82);
  pSword.position.set(0.25, 0.62, 0.13);
  pSword.rotation.z = -0.18;
  pw.add(pSword);
  const pShield = createShield('kite', 0.85);
  pShield.position.set(-0.28, 0.93, 0.13);
  pShield.rotation.y = 0.24;
  pw.add(pShield);
  addHand(pw, 0.22, 0.84, 0.12, undefined, 'weapon');
  addHand(pw, -0.2, 0.93, 0.14, undefined, 'shield');
  addMoss(pw, [[-0.3, 0.15, 0.2, 0.06], [0.25, 0.2, -0.2, 0.05]]);
  pw.userData.pieceKind = 'P';
  pieceGeometries['P'] = pw;

  // ──── ROOK: heavy sentinel ────
  const rk = new THREE.Group();
  rk.add(createPedestal(1.1));
  for (const side of [-1, 1]) {
    const leg = createCapsulePart(0.08, 0.42, 'isArmor', [1.1, 1.08, 1]);
    leg.position.set(side * 0.13, 0.6, 0);
    rk.add(leg);
  }
  const rFauld = createFauld(1.2, 'isChain');
  rFauld.position.y = 0.32;
  rk.add(rFauld);
  const rTorso = createCapsulePart(0.2, 0.45, 'isArmor', [1.35, 1.12, 1.1]);
  rTorso.position.y = 1.08;
  rk.add(rTorso);
  const rPlate = createBreastplate(1.25);
  rPlate.position.y = 1.08;
  rk.add(rPlate);
  for (const side of [-1, 1]) {
    const pauldron = createPauldron(1.3);
    pauldron.position.set(side * 0.3, 1.35, 0.02);
    pauldron.rotation.z = -side * 0.15;
    rk.add(pauldron);

    const arm = createCapsulePart(0.06, 0.34, 'isArmor', [1.1, 1.08, 1.05]);
    arm.position.set(side * 0.34, 1.07, 0.04);
    arm.rotation.z = -side * 0.18;
    rk.add(arm);
  }
  const rNeck = createCapsulePart(0.05, 0.06, 'isSkin');
  rNeck.position.y = 1.41;
  rk.add(rNeck);
  addFace(rk, 1.63, S * 0.145, 0.01);
  const rHelm = createHelmet(1.05, 'great');
  rHelm.position.set(0, 1.71, 0);
  rk.add(rHelm);
  for (let i = 0; i < 5; i++) {
    const battlement = markPart(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.06)), 'isArmor');
    const angle = (i / 5) * Math.PI * 2;
    battlement.position.set(Math.cos(angle) * 0.17, 1.88, Math.sin(angle) * 0.17);
    rk.add(battlement);
  }
  const rShield = createShield('tower', 1.25);
  rShield.position.set(-0.35, 1.02, 0.16);
  rShield.rotation.y = 0.2;
  rk.add(rShield);
  
  const rWeapon = createMace(1.1);
  rWeapon.position.set(0.35, 0.64, 0.1);
  rWeapon.rotation.z = -0.12;
  rk.add(rWeapon);
  
  addHand(rk, -0.26, 1.05, 0.16, undefined, 'shield');
  addHand(rk, 0.28, 0.98, 0.1, undefined, 'weapon');
  addMoss(rk, [[-0.35, 0.15, 0.2, 0.09], [0.2, 1.1, -0.3, 0.07], [0.0, 0.2, -0.4, 0.07]]);
  rk.userData.pieceKind = 'R';
  pieceGeometries['R'] = rk;

  // ──── KNIGHT: agile champion ────
  const kn = new THREE.Group();
  kn.add(createPedestal(0.95));
  const nLegL = createCapsulePart(0.05, 0.42, 'isArmor', [0.85, 1, 0.85]);
  nLegL.position.set(-0.1, 0.58, -0.03);
  nLegL.rotation.x = 0.08;
  kn.add(nLegL);
  const nLegR = createCapsulePart(0.05, 0.42, 'isArmor', [0.85, 1, 0.85]);
  nLegR.position.set(0.11, 0.56, 0.07);
  nLegR.rotation.x = -0.18;
  kn.add(nLegR);
  const nSkirt = createFauld(0.85, 'isChain');
  nSkirt.position.y = 0.31;
  kn.add(nSkirt);
  const nTorso = createCapsulePart(0.12, 0.4, 'isArmor', [1.05, 1.08, 0.85]);
  nTorso.position.y = 1.02;
  kn.add(nTorso);
  const nPlate = createBreastplate(0.88);
  nPlate.position.y = 1.05;
  kn.add(nPlate);
  for (const side of [-1, 1]) {
    const pauldron = createPauldron(0.85);
    pauldron.position.set(side * 0.19, 1.24, 0.02);
    pauldron.rotation.z = -side * 0.22;
    kn.add(pauldron);
  }
  const nArmL = createCapsulePart(0.038, 0.34, 'isArmor', [0.9, 1, 0.9]);
  nArmL.position.set(-0.22, 1.02, 0.07);
  nArmL.rotation.z = 0.28;
  kn.add(nArmL);
  const nArmR = createCapsulePart(0.038, 0.36, 'isArmor', [0.9, 1, 0.9]);
  nArmR.position.set(0.22, 0.98, 0.05);
  nArmR.rotation.z = -0.55;
  nArmR.rotation.x = -0.4;
  kn.add(nArmR);
  const nNeck = createCapsulePart(0.035, 0.06, 'isSkin');
  nNeck.position.y = 1.33;
  kn.add(nNeck);
  addFace(kn, 1.55, S * 0.145, 0.01);
  const nHelm = createHelmet(0.9, 'plume');
  nHelm.position.set(0, 1.63, 0);
  kn.add(nHelm);
  
  const nWeapon = createLance(0.8);
  nWeapon.position.set(0.28, 0.4, 0.25);
  nWeapon.rotation.x = 0.5;
  nWeapon.rotation.z = -0.1;
  kn.add(nWeapon);
  
  const nShield = createShield('kite', 0.65);
  nShield.position.set(-0.25, 0.98, 0.18);
  nShield.rotation.y = 0.32;
  kn.add(nShield);
  
  addHand(kn, -0.2, 1.0, 0.16, undefined, 'shield');
  addHand(kn, 0.25, 0.9, 0.2, undefined, 'weapon');
  addMoss(kn, [[-0.3, 0.15, 0.3, 0.07], [0.3, 0.2, -0.2, 0.05]]);
  kn.userData.pieceKind = 'N';
  pieceGeometries['N'] = kn;

  // ──── BISHOP: armored cleric ────
  const bi = new THREE.Group();
  bi.add(createPedestal(0.96));
  const bRobe = createRobe(0.9);
  bRobe.position.y = 0.26;
  bi.add(bRobe);
  const bCloak = createCloak(0.84);
  bCloak.position.set(0, 0.95, -0.12);
  bi.add(bCloak);
  const bTorso = createCapsulePart(0.13, 0.28, 'isArmor', [1.02, 1.04, 0.82]);
  bTorso.position.y = 1.36;
  bi.add(bTorso);
  for (const side of [-1, 1]) {
    const pauldron = createPauldron(0.78);
    pauldron.position.set(side * 0.18, 1.48, 0.02);
    pauldron.rotation.z = -side * 0.16;
    bi.add(pauldron);
  }
  const bNeck = createCapsulePart(0.036, 0.05, 'isSkin');
  bNeck.position.y = 1.53;
  bi.add(bNeck);
  addFace(bi, 1.68, S * 0.13, 0.01);
  const bHood = markPart(
    new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    'isCloth'
  );
  bHood.position.set(0, 1.77, -0.01);
  bHood.scale.set(1, 1.2, 1.1);
  bi.add(bHood);
  const bStaff = createStaff(1.75, 0.9);
  bStaff.position.set(0.25, 0.7, 0.12);
  bi.add(bStaff);
  const bBook = createBook(0.88);
  bBook.position.set(-0.22, 1.18, 0.16);
  bBook.rotation.z = -0.3;
  bi.add(bBook);
  addHand(bi, 0.22, 1.18, 0.1, undefined, 'staff');
  addHand(bi, -0.18, 1.24, 0.15, undefined, 'book');
  addMoss(bi, [[-0.3, 0.15, 0.2, 0.07], [0.0, 0.3, 0.35, 0.05]]);
  bi.userData.pieceKind = 'B';
  pieceGeometries['B'] = bi;

  // ──── QUEEN: regal armored ruler ────
  const qn = new THREE.Group();
  qn.add(createPedestal(1.0));
  const qRobe = createRobe(1.02);
  qRobe.position.y = 0.26;
  qn.add(qRobe);
  const qCloak = createCloak(0.98);
  qCloak.position.set(0, 1.02, -0.12);
  qn.add(qCloak);
  const qTorso = createCapsulePart(0.145, 0.38, 'isArmor', [1.06, 1.1, 0.84]);
  qTorso.position.y = 1.58;
  qn.add(qTorso);
  const qPlate = createBreastplate(0.92);
  qPlate.position.y = 1.6;
  qn.add(qPlate);
  for (const side of [-1, 1]) {
    const arm = createCapsulePart(0.04, 0.3, 'isArmor', [0.85, 1, 0.85]);
    arm.position.set(side * 0.2, 1.46, 0.12);
    arm.rotation.z = -side * 0.5;
    qn.add(arm);
  }
  const qNeck = createCapsulePart(0.038, 0.05, 'isSkin');
  qNeck.position.y = 1.87;
  qn.add(qNeck);
  addFace(qn, 2.03, S * 0.14, 0.01);
  const qCrown = createCrown(0.98);
  qCrown.position.set(0, 2.18, 0);
  qn.add(qCrown);
  addHand(qn, 0.18, 1.48, 0.16, undefined, 'gesture');
  addHand(qn, -0.18, 1.48, 0.16, undefined, 'gesture');
  addMoss(qn, [[-0.35, 0.15, 0.2, 0.08], [0.2, 0.35, 0.35, 0.05]]);
  qn.userData.pieceKind = 'Q';
  pieceGeometries['Q'] = qn;

  // ──── KING: broad plate-armored monarch ────
  const kg = new THREE.Group();
  kg.add(createPedestal(1.02));
  for (const side of [-1, 1]) {
    const leg = createCapsulePart(0.06, 0.46, 'isArmor', [1.02, 1.1, 0.98]);
    leg.position.set(side * 0.11, 0.62, 0.01);
    kg.add(leg);
  }
  const kFauld = createFauld(1.06, 'isChain');
  kFauld.position.y = 0.34;
  kg.add(kFauld);
  const kTorso = createCapsulePart(0.18, 0.44, 'isArmor', [1.2, 1.1, 0.94]);
  kTorso.position.y = 1.1;
  kg.add(kTorso);
  const kPlate = createBreastplate(1.14);
  kPlate.position.y = 1.13;
  kg.add(kPlate);
  const kCape = createCloak(1.02);
  kCape.position.set(0, 1.1, -0.14);
  kg.add(kCape);
  for (const side of [-1, 1]) {
    const pauldron = createPauldron(1.08);
    pauldron.position.set(side * 0.26, 1.34, 0.03);
    pauldron.rotation.z = -side * 0.18;
    kg.add(pauldron);

    const arm = createCapsulePart(0.05, 0.38, 'isArmor', [0.96, 1.1, 0.96]);
    arm.position.set(side * 0.29, 1.06, 0.04);
    arm.rotation.z = -side * 0.18;
    kg.add(arm);
  }
  const kNeck = createCapsulePart(0.044, 0.06, 'isSkin');
  kNeck.position.y = 1.43;
  kg.add(kNeck);
  addFace(kg, 1.64, S * 0.155, 0.01);
  const kCrown = createCrown(1.12);
  kCrown.position.set(0, 1.82, 0);
  kg.add(kCrown);
  const kShield = createShield('kite', 0.96);
  kShield.position.set(-0.33, 1.02, 0.16);
  kShield.rotation.y = 0.2;
  kg.add(kShield);
  const kSword = createSword(1.02, 1.0);
  kSword.position.set(0.31, 0.65, 0.1);
  kSword.rotation.z = -0.08;
  kg.add(kSword);
  addHand(kg, -0.25, 1.08, 0.16, undefined, 'shield');
  addHand(kg, 0.26, 1.06, 0.1, undefined, 'weapon');
  addMoss(kg, [[-0.4, 0.15, 0.3, 0.09], [0.3, 0.3, 0.35, 0.06]]);
  kg.userData.pieceKind = 'K';
  pieceGeometries['K'] = kg;
}
initPieceGeometries();

const whiteMat = armorMatW;
const blackMat = armorMatB;

let piecesGroup = new THREE.Group();
scene.add(piecesGroup);

function sync3DPieces() {
  scene.remove(piecesGroup);
  piecesGroup = new THREE.Group();
  scene.add(piecesGroup);
  const theme = getTheme();

  const armorMatWhite = new THREE.MeshPhysicalMaterial({
    map: armorTex, bumpMap: armorTex, bumpScale: 0.08,
    color: theme.pieceW.color,
    roughness: theme.pieceW.roughness,
    metalness: theme.pieceW.metalness,
    clearcoat: theme.pieceW.clearcoat ?? 0.08,
    clearcoatRoughness: 0.6,
  });
  const armorMatBlack = armorMatWhite.clone();
  armorMatBlack.color = theme.pieceB.color.clone();
  armorMatBlack.roughness = theme.pieceB.roughness;
  armorMatBlack.metalness = theme.pieceB.metalness;
  armorMatBlack.clearcoat = theme.pieceB.clearcoat ?? 0.08;

  const chainMatWhite = new THREE.MeshStandardMaterial({
    map: chainTex, bumpMap: chainTex, bumpScale: 0.05,
    color: theme.pieceW.color.clone().multiplyScalar(0.9),
    roughness: Math.min(1, theme.pieceW.roughness + 0.2),
    metalness: Math.min(1, theme.pieceW.metalness * 0.6 + 0.2),
  });
  const chainMatBlack = chainMatWhite.clone();
  chainMatBlack.color = theme.pieceB.color.clone().multiplyScalar(0.8);
  chainMatBlack.roughness = Math.min(1, theme.pieceB.roughness + 0.2);
  chainMatBlack.metalness = Math.min(1, theme.pieceB.metalness * 0.6 + 0.2);

  const clothMatWhite = clothMatW.clone();
  clothMatWhite.color = new THREE.Color(0xf2f2f2);
  const clothMatBlack = clothMatB.clone();
  clothMatBlack.color = new THREE.Color(0x0f0f0f);

  const leatherMatWhite = leatherMatW.clone();
  leatherMatWhite.color = theme.pieceW.color.clone().multiplyScalar(0.65);
  const leatherMatBlack = leatherMatB.clone();
  leatherMatBlack.color = theme.pieceB.color.clone().multiplyScalar(0.55);

  const stoneMatThemeW = stoneMatW.clone();
  stoneMatThemeW.color = theme.pieceW.color.clone();
  const stoneMatThemeB = stoneMatB.clone();
  stoneMatThemeB.color = theme.pieceB.color.clone();

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = game.board[r][c];
      if (p) {
        const color = p[0];
        const kind = p[1];
        
        const mesh = clonePieceTemplate(kind);
        if (!mesh) continue;
        const isExternal = !!mesh.userData.isExternalTemplate;
        const aMat = color === 'w' ? armorMatWhite : armorMatBlack;
        const cMat = color === 'w' ? chainMatWhite : chainMatBlack;
        const sMat = color === 'w' ? stoneMatThemeW : stoneMatThemeB;
        const clMat = color === 'w' ? clothMatWhite : clothMatBlack;
        const lMat = color === 'w' ? leatherMatWhite : leatherMatBlack;
        mesh.traverse((child) => {
          if (child.isMesh) {
            if (child.userData.isExternalBase) { child.material = sMat; }
            else if (child.userData.isMoss) { /* keep moss */ }
            else if (child.userData.isSkin) { child.material = skinMat; }
            else if (child.userData.isChain) { child.material = cMat; }
            else if (child.userData.isCloth) { child.material = clMat; }
            else if (child.userData.isLeather) { child.material = lMat; }
            else if (child.userData.isGold) { child.material = goldMat; }
            else if (child.userData.isHead || child.userData.isPupil || child.userData.isEyeWhite || child.userData.isBrow || child.userData.isHair || child.userData.isNail || child.userData.isMouth) { /* keep dedicated face/hand mats */ }
            else { child.material = aMat; }
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        
        const baseFacingY = color === 'w' ? Math.PI : 0;
        mesh.rotation.y = baseFacingY;

        const pos = boardToWorld(r, c);
        mesh.position.set(pos.x, 0, pos.z);
        const baseIdle = isExternal ? 0.62 : 0.8;
        mesh.userData = { 
          r, c, piece: p, kind, type: 'piece',
          isExternal,
          footprintRadius: mesh.userData.footprintRadius || PIECE_MAX_FOOTPRINT,
          separationProfile: mesh.userData.separationProfile || 0.8,
          baseFacingY,
          idleOffset: Math.random() * Math.PI * 2,
          idleSpeed: baseIdle + Math.random() * 0.28,
        };
        piecesGroup.add(mesh);
      }
    }
  }
}

function updateHighlights() {
  const theme = getTheme();
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const square = squares3D[r][c];
      square.material.emissive.setHex(0x000000);
      square.position.y = -0.2;
    }
  }

  if (ui.lastMove) {
    const fromSq = squares3D[ui.lastMove.from.r][ui.lastMove.from.c];
    const toSq = squares3D[ui.lastMove.to.r][ui.lastMove.to.c];
    fromSq.material.emissive.setHex(theme.highlightMove); 
    fromSq.position.y = -0.1;
    toSq.material.emissive.setHex(theme.highlightMove);
    toSq.position.y = -0.1;
  }

  if (ui.selected) {
    const selSq = squares3D[ui.selected.r][ui.selected.c];
    selSq.material.emissive.setHex(theme.highlightSelected);
    selSq.position.y = -0.05;
  }

  for (const move of ui.legalMoves) {
    const toSq = squares3D[move.to.r][move.to.c];
    toSq.material.emissive.setHex(move.captured ? theme.highlightCapture : theme.highlightMove);
    toSq.position.y = -0.15;
  }

  const kingInCheck = findKing(game.board, game.turn);
  if (kingInCheck && isSquareAttacked(game, kingInCheck.r, kingInCheck.c, opponent(game.turn))) {
    const kSq = squares3D[kingInCheck.r][kingInCheck.c];
    kSq.material.emissive.setHex(0x880000);
    kSq.position.y = -0.05;
  }
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function attachInput() {
  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "r") resetGame();
  });

  canvas.addEventListener("click", (e) => {
    if (ui.winner || ui.botThinking || game.turn !== HUMAN) return;

    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(boardGroup.children);

    for (const hit of intersects) {
      if (hit.object.userData && hit.object.userData.r !== undefined) {
        handleSquareClick(hit.object.userData.r, hit.object.userData.c);
        break;
      }
    }
  });

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height || w * (2/3); // fallback if height is 0
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  setTimeout(resize, 0); 
}

function handleSquareClick(r, c) {
  const clickedPiece = game.board[r][c];
  const isOwn = clickedPiece && clickedPiece[0] === HUMAN;

  if (ui.selected) {
    const move = ui.legalMoves.find((m) => m.to.r === r && m.to.c === c);
    if (move) {
      // Find the actual 3D mesh associated with the selected square
      const animatedMesh = piecesGroup.children.find(m => m.userData.r === ui.selected.r && m.userData.c === ui.selected.c);
      
      applyMove(game, move);
      ui.lastMove = move;
      ui.selected = null;
      ui.legalMoves = [];
      updateHighlights();
      
      if (animatedMesh) {
        animateMove(animatedMesh, move, () => {
          sync3DPieces();
          postMoveFlow();
        });
      } else {
        sync3DPieces();
        postMoveFlow();
      }
      return;
    }
  }

  if (isOwn) {
    ui.selected = { r, c };
    ui.legalMoves = getLegalMoves(game, HUMAN).filter((m) => m.from.r === r && m.from.c === c);
  } else {
    ui.selected = null;
    ui.legalMoves = [];
  }
  updateHighlights();
}

function animateMove(mesh, move, onComplete) {
  const startPos = { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z };
  const targetWorld = boardToWorld(move.to.r, move.to.c);
  const targetPos = { x: targetWorld.x, y: mesh.position.y, z: targetWorld.z };
  
  // Quick lift
  const lift = new TWEEN.Tween(mesh.position)
    .to({ y: startPos.y + 1.5 }, 150)
    .easing(TWEEN.Easing.Quadratic.Out);
    
  // Slide across board
  const slide = new TWEEN.Tween(mesh.position)
    .to({ x: targetPos.x, z: targetPos.z }, 350)
    .easing(TWEEN.Easing.Quadratic.InOut);
    
  // Drop
  const drop = new TWEEN.Tween(mesh.position)
    .to({ y: targetPos.y }, 150)
    .easing(TWEEN.Easing.Bounce.Out)
    .onComplete(onComplete);

  lift.chain(slide);
  slide.chain(drop);
  lift.start();
}

// ─── Idle Animation System ───
function updateIdleAnimations(time) {
  const t = time * 0.001; // seconds
  if (!piecesGroup) return;
  
  for (const piece of piecesGroup.children) {
    if (!piece.userData || piece.userData.type !== 'piece') continue;
    const off = piece.userData.idleOffset || 0;
    const spd = piece.userData.idleSpeed || 1;
    const kind = piece.userData.kind || 'P';
    const baseFacingY = piece.userData.baseFacingY || 0;
    const isExternal = !!piece.userData.isExternal;
    const moveScale = isExternal ? 0.55 : 1.0;
    
    // Base body motion
    const breathe = 1 + Math.sin(t * spd * 1.5 + off) * (0.012 * moveScale);
    piece.scale.y = breathe;
    piece.rotation.z = Math.sin(t * spd * 0.7 + off) * (0.02 * moveScale);
    piece.rotation.x = Math.sin(t * spd * 0.5 + off + 1) * (0.012 * moveScale);
    piece.rotation.y = baseFacingY;

    if (kind === 'R') {
      piece.rotation.y = baseFacingY + Math.sin(t * 0.25 + off) * 0.03;
    } else if (kind === 'Q') {
      piece.rotation.z += Math.sin(t * 1.4 + off) * 0.01;
    } else if (kind === 'K') {
      piece.rotation.x += Math.sin(t * 1.1 + off) * 0.01;
    }

    const blink = Math.max(0.08, Math.abs(Math.sin(t * spd * 1.55 + off * 1.3)));
    const eyeTrackX = Math.sin(t * 0.8 + off) * 0.012;
    const eyeTrackY = Math.sin(t * 0.55 + off * 0.8) * 0.007;

    piece.traverse((child) => {
      if (child.userData && child.userData.isHead) {
        child.rotation.y = Math.sin(t * spd * 0.42 + off + 2) * 0.2;
        child.rotation.x = Math.sin(t * spd * 0.34 + off + 3) * 0.07;
      }
      if (child.userData && child.userData.isEyeWhite) {
        child.scale.y = blink * 0.7;
      }
      if (child.userData && child.userData.isPupil) {
        if (child.userData.baseX === undefined) {
          child.userData.baseX = child.position.x;
          child.userData.baseY = child.position.y;
        }
        child.position.x = child.userData.baseX + eyeTrackX;
        child.position.y = child.userData.baseY + eyeTrackY;
      }
      if (child.userData && child.userData.isHand) {
        if (child.userData.baseRotX === undefined) {
          child.userData.baseRotX = child.rotation.x;
          child.userData.baseRotY = child.rotation.y;
          child.userData.baseRotZ = child.rotation.z;
          child.userData.baseY = child.position.y;
        }
        const role = child.userData.handRole || 'neutral';
        const wave = Math.sin(t * (1.5 + spd) + off);
        child.position.y = child.userData.baseY + wave * (0.015 * moveScale);

        if (role === 'weapon') {
          child.rotation.x = child.userData.baseRotX + wave * (0.18 * moveScale);
          child.rotation.z = child.userData.baseRotZ + Math.cos(t * 1.8 + off) * (0.12 * moveScale);
        } else if (role === 'shield') {
          child.rotation.y = child.userData.baseRotY + Math.sin(t * 0.8 + off) * (0.08 * moveScale);
          child.rotation.z = child.userData.baseRotZ + Math.sin(t * 1.2 + off) * (0.05 * moveScale);
        } else if (role === 'staff' || role === 'book') {
          child.rotation.x = child.userData.baseRotX + Math.sin(t * 1.1 + off) * (0.12 * moveScale);
        } else if (role === 'gesture') {
          child.rotation.z = child.userData.baseRotZ + Math.sin(t * 2.2 + off) * (0.16 * moveScale);
        }
      }
      if (child.userData && child.userData.isFinger) {
        if (child.userData.baseRotX === undefined) child.userData.baseRotX = child.rotation.x;
        child.rotation.x = child.userData.baseRotX + Math.sin(t * 2.1 + off) * 0.05;
      }
      if (child.userData && child.userData.isWeapon) {
        if (child.userData.baseRotZ === undefined) child.userData.baseRotZ = child.rotation.z;
        child.rotation.z = child.userData.baseRotZ + Math.sin(t * 1.35 + off) * (0.05 * moveScale);
      }
      if (child.userData && child.userData.isStaff) {
        if (child.userData.baseRotX === undefined) child.userData.baseRotX = child.rotation.x;
        child.rotation.x = child.userData.baseRotX + Math.sin(t * 0.95 + off) * (0.09 * moveScale);
      }
      if (child.userData && child.userData.isShield) {
        if (child.userData.baseRotY === undefined) child.userData.baseRotY = child.rotation.y;
        child.rotation.y = child.userData.baseRotY + Math.sin(t * 0.7 + off) * (0.07 * moveScale);
      }
    });
  }
}

function animate(time) {
  requestAnimationFrame(animate);
  TWEEN.update(time);
  controls.update();
  updateIdleAnimations(time);
  renderer.render(scene, camera);
}

function postMoveFlow() {
  const legalNext = getLegalMoves(game, game.turn);
  if (legalNext.length === 0) {
    settleResult();
    return;
  }

  if (game.turn === BOT) {
    ui.botThinking = true;
    updateLabels("Dark Magic is calculating...");
    setTimeout(() => {
      const move = chooseBestMove(game, 3, 650);
      if (move) {
        const animatedMesh = piecesGroup.children.find(m => m.userData.r === move.from.r && m.userData.c === move.from.c);
        
        applyMove(game, move);
        ui.lastMove = move;
        updateHighlights();
        
        if (animatedMesh) {
          if (move.captured) {
              const capturedMesh = piecesGroup.children.find(m => m.userData.r === move.to.r && m.userData.c === move.to.c);
              if (capturedMesh) shatterPiece(capturedMesh);
          }
          animateMove(animatedMesh, move, () => {
             sync3DPieces();
             finishBotMove();
          });
        } else {
          sync3DPieces();
          finishBotMove();
        }
      }
    }, 160);
  } else {
    updateLabels("Command your pieces");
  }
}

function finishBotMove() {
  ui.botThinking = false;
  const followUp = getLegalMoves(game, game.turn);
  if (followUp.length === 0) {
    settleResult();
  } else {
    updateLabels("Command your pieces");
  }
}

function shatterPiece(mesh) {
  // Hide the original mesh
  mesh.visible = false;
  
  // Create 10-15 random small chunks
  const numChunks = 12;
  let sourceMat = null;
  mesh.traverse((child) => {
    if (!sourceMat && child.isMesh && child.material) {
      sourceMat = child.material;
    }
  });
  const mat = (sourceMat || armorMatB).clone();
  const chunkGeom = new THREE.DodecahedronGeometry(SQUARE_SIZE * 0.15);
  
  for (let i = 0; i < numChunks; i++) {
     const chunk = new THREE.Mesh(chunkGeom, mat);
     chunk.position.copy(mesh.position);
     chunk.position.y += Math.random() * 1.5;
     
     // add to scene temporarily
     scene.add(chunk);
     
     const targetX = chunk.position.x + (Math.random() - 0.5) * 4;
     const targetZ = chunk.position.z + (Math.random() - 0.5) * 4;
     
     new TWEEN.Tween(chunk.position)
       .to({ x: targetX, y: -0.5, z: targetZ }, 600 + Math.random() * 400)
       .easing(TWEEN.Easing.Quadratic.Out)
       .start();
       
     new TWEEN.Tween(chunk.scale)
       .to({ x: 0, y: 0, z: 0 }, 500 + Math.random() * 500)
       .delay(200)
       .onComplete(() => {
         scene.remove(chunk);
       })
       .start();
  }
}

function settleResult() {
  const inCheck = isInCheck(game, game.turn);
  if (inCheck) {
    const winner = opponent(game.turn);
    ui.winner = winner;
    updateLabels(winner === HUMAN ? "Checkmate. You win." : "Checkmate. Bot wins.");
  } else {
    ui.winner = "draw";
    updateLabels("Stalemate");
  }
}

function updateLabels(stateText) {
  statusEl.textContent = stateText;
  const evalScore = evaluateBoard(game.board);
  const evalView = (evalScore / 100).toFixed(2);
  const turnText = game.turn === "w" ? "White" : "Black";
  const thinkingText = ui.botThinking ? "searching" : "idle";
  metaEl.textContent = `Turn: ${turnText} | Eval: ${evalView} | Bot: ${thinkingText}`;
}

function chooseBestMove(state, depth, msBudget) {
  const start = performance.now();
  const moves = getLegalMoves(state, BOT);
  if (!moves.length) {
    return null;
  }

  moves.sort((a, b) => moveHeuristic(b) - moveHeuristic(a));
  let best = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    if (performance.now() - start > msBudget) {
      break;
    }
    const next = cloneState(state);
    applyMove(next, move);
    const score = minimax(next, depth - 1, -Infinity, Infinity, false, start, msBudget);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  return best;
}

function minimax(state, depth, alpha, beta, maximize, start, msBudget) {
  if (performance.now() - start > msBudget) {
    return evaluateState(state);
  }

  const side = maximize ? BOT : HUMAN;
  const legal = getLegalMoves(state, side);
  if (depth === 0 || legal.length === 0) {
    if (legal.length === 0) {
      if (isInCheck(state, side)) {
        return side === BOT ? -100000 : 100000;
      }
      return 0;
    }
    return evaluateState(state);
  }

  legal.sort((a, b) => moveHeuristic(b) - moveHeuristic(a));

  if (maximize) {
    let best = -Infinity;
    for (const move of legal) {
      const next = cloneState(state);
      applyMove(next, move);
      best = Math.max(best, minimax(next, depth - 1, alpha, beta, false, start, msBudget));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) {
        break;
      }
    }
    return best;
  }

  let best = Infinity;
  for (const move of legal) {
    const next = cloneState(state);
    applyMove(next, move);
    best = Math.min(best, minimax(next, depth - 1, alpha, beta, true, start, msBudget));
    beta = Math.min(beta, best);
    if (beta <= alpha) {
      break;
    }
  }
  return best;
}

function moveHeuristic(move) {
  let score = 0;
  if (move.captured) {
    score += PIECE_VALUES[move.captured[1]] - PIECE_VALUES[move.piece[1]] * 0.12;
  }
  if (move.promotion) {
    score += 800;
  }
  if (move.castle) {
    score += 30;
  }
  return score;
}

function evaluateState(state) {
  const base = evaluateBoard(state.board);
  const mobility = getLegalMoves(state, BOT).length - getLegalMoves(state, HUMAN).length;
  return base + mobility * 2.5;
}

function evaluateBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        continue;
      }
      const val = PIECE_VALUES[p[1]];
      const sign = p[0] === "b" ? 1 : -1;
      const centerBonus = (3.5 - Math.abs(c - 3.5) + (3.5 - Math.abs(r - 3.5))) * 3;
      score += sign * (val + centerBonus);
    }
  }
  return score;
}

function getLegalMoves(state, color) {
  const pseudo = getPseudoMoves(state, color);
  const legal = [];
  for (const move of pseudo) {
    const next = cloneState(state);
    applyMove(next, move);
    if (!isInCheck(next, color)) {
      legal.push(move);
    }
  }
  return legal;
}

function getPseudoMoves(state, color) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = state.board[r][c];
      if (!piece || piece[0] !== color) {
        continue;
      }
      const kind = piece[1];
      if (kind === "P") {
        generatePawnMoves(state, r, c, moves);
      } else if (kind === "N") {
        generateKnightMoves(state, r, c, moves);
      } else if (kind === "B") {
        generateSlidingMoves(state, r, c, moves, [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ]);
      } else if (kind === "R") {
        generateSlidingMoves(state, r, c, moves, [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]);
      } else if (kind === "Q") {
        generateSlidingMoves(state, r, c, moves, [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]);
      } else if (kind === "K") {
        generateKingMoves(state, r, c, moves);
      }
    }
  }
  return moves;
}

function generatePawnMoves(state, r, c, out) {
  const piece = state.board[r][c];
  const color = piece[0];
  const dir = color === "w" ? -1 : 1;
  const startRow = color === "w" ? 6 : 1;
  const promoRow = color === "w" ? 0 : 7;
  const oneStep = r + dir;

  if (inBounds(oneStep, c) && !state.board[oneStep][c]) {
    out.push(makeMove(state, r, c, oneStep, c, oneStep === promoRow ? "Q" : null));
    const twoStep = r + dir * 2;
    if (r === startRow && !state.board[twoStep][c]) {
      out.push(makeMove(state, r, c, twoStep, c, null));
    }
  }

  for (const dc of [-1, 1]) {
    const nr = r + dir;
    const nc = c + dc;
    if (!inBounds(nr, nc)) {
      continue;
    }
    const target = state.board[nr][nc];
    if (target && target[0] !== color) {
      out.push(makeMove(state, r, c, nr, nc, nr === promoRow ? "Q" : null));
    }
    if (state.enPassant && state.enPassant.r === nr && state.enPassant.c === nc) {
      const mv = makeMove(state, r, c, nr, nc, null);
      mv.enPassant = true;
      mv.captured = `${opponent(color)}P`;
      out.push(mv);
    }
  }
}

function generateKnightMoves(state, r, c, out) {
  const jumps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of jumps) {
    const nr = r + dr;
    const nc = c + dc;
    if (!inBounds(nr, nc)) {
      continue;
    }
    const target = state.board[nr][nc];
    if (!target || target[0] !== state.board[r][c][0]) {
      out.push(makeMove(state, r, c, nr, nc, null));
    }
  }
}

function generateSlidingMoves(state, r, c, out, dirs) {
  const color = state.board[r][c][0];
  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const target = state.board[nr][nc];
      if (!target) {
        out.push(makeMove(state, r, c, nr, nc, null));
      } else {
        if (target[0] !== color) {
          out.push(makeMove(state, r, c, nr, nc, null));
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
}

function generateKingMoves(state, r, c, out) {
  const color = state.board[r][c][0];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) {
        continue;
      }
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) {
        continue;
      }
      const target = state.board[nr][nc];
      if (!target || target[0] !== color) {
        out.push(makeMove(state, r, c, nr, nc, null));
      }
    }
  }

  const row = color === "w" ? 7 : 0;
  if (r !== row || c !== 4 || isInCheck(state, color)) {
    return;
  }
  const rights = state.castling;
  if ((color === "w" ? rights.wK : rights.bK) &&
      !state.board[row][5] &&
      !state.board[row][6] &&
      !isSquareAttacked(state, row, 5, opponent(color)) &&
      !isSquareAttacked(state, row, 6, opponent(color))) {
    const mv = makeMove(state, r, c, row, 6, null);
    mv.castle = "K";
    out.push(mv);
  }
  if ((color === "w" ? rights.wQ : rights.bQ) &&
      !state.board[row][3] &&
      !state.board[row][2] &&
      !state.board[row][1] &&
      !isSquareAttacked(state, row, 3, opponent(color)) &&
      !isSquareAttacked(state, row, 2, opponent(color))) {
    const mv = makeMove(state, r, c, row, 2, null);
    mv.castle = "Q";
    out.push(mv);
  }
}

function makeMove(state, fr, fc, tr, tc, promotion) {
  const piece = state.board[fr][fc];
  return {
    from: { r: fr, c: fc },
    to: { r: tr, c: tc },
    piece,
    captured: state.board[tr][tc] || null,
    promotion,
    castle: null,
    enPassant: false,
  };
}

function applyMove(state, move) {
  const board = state.board;
  const { from, to } = move;
  const piece = board[from.r][from.c];
  board[from.r][from.c] = "";

  if (move.enPassant) {
    const capR = from.r;
    board[capR][to.c] = "";
  }

  board[to.r][to.c] = move.promotion ? `${piece[0]}${move.promotion}` : piece;

  if (move.castle) {
    const row = piece[0] === "w" ? 7 : 0;
    if (move.castle === "K") {
      board[row][5] = board[row][7];
      board[row][7] = "";
    } else {
      board[row][3] = board[row][0];
      board[row][0] = "";
    }
  }

  updateCastlingRights(state, piece, from, to, move.captured);
  state.enPassant = null;

  if (piece[1] === "P" && Math.abs(to.r - from.r) === 2) {
    state.enPassant = { r: (from.r + to.r) / 2, c: from.c };
  }

  state.turn = opponent(state.turn);
  if (state.turn === "w") {
    state.fullmove += 1;
  }

  state.halfmove = piece[1] === "P" || move.captured ? 0 : state.halfmove + 1;
}

function updateCastlingRights(state, piece, from, to, captured) {
  if (piece === "wK") {
    state.castling.wK = false;
    state.castling.wQ = false;
  }
  if (piece === "bK") {
    state.castling.bK = false;
    state.castling.bQ = false;
  }
  if (piece === "wR") {
    if (from.r === 7 && from.c === 0) state.castling.wQ = false;
    if (from.r === 7 && from.c === 7) state.castling.wK = false;
  }
  if (piece === "bR") {
    if (from.r === 0 && from.c === 0) state.castling.bQ = false;
    if (from.r === 0 && from.c === 7) state.castling.bK = false;
  }
  if (captured === "wR") {
    if (to.r === 7 && to.c === 0) state.castling.wQ = false;
    if (to.r === 7 && to.c === 7) state.castling.wK = false;
  }
  if (captured === "bR") {
    if (to.r === 0 && to.c === 0) state.castling.bQ = false;
    if (to.r === 0 && to.c === 7) state.castling.bK = false;
  }
}

function isInCheck(state, color) {
  const king = findKing(state.board, color);
  if (!king) {
    return false;
  }
  return isSquareAttacked(state, king.r, king.c, opponent(color));
}

function isSquareAttacked(state, tr, tc, byColor) {
  const board = state.board;

  const pawnDir = byColor === "w" ? -1 : 1;
  for (const dc of [-1, 1]) {
    const r = tr - pawnDir;
    const c = tc + dc;
    if (inBounds(r, c) && board[r][c] === `${byColor}P`) {
      return true;
    }
  }

  const knightJumps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightJumps) {
    const r = tr + dr;
    const c = tc + dc;
    if (inBounds(r, c) && board[r][c] === `${byColor}N`) {
      return true;
    }
  }

  const kingDirs = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1], [0, 1],
    [1, -1], [1, 0], [1, 1],
  ];
  for (const [dr, dc] of kingDirs) {
    const r = tr + dr;
    const c = tc + dc;
    if (inBounds(r, c) && board[r][c] === `${byColor}K`) {
      return true;
    }
  }

  if (rayAttack(board, tr, tc, byColor, [[1, 0], [-1, 0], [0, 1], [0, -1]], ["R", "Q"])) {
    return true;
  }
  if (rayAttack(board, tr, tc, byColor, [[1, 1], [1, -1], [-1, 1], [-1, -1]], ["B", "Q"])) {
    return true;
  }

  return false;
}

function rayAttack(board, r, c, color, dirs, kinds) {
  for (const [dr, dc] of dirs) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const piece = board[nr][nc];
      if (piece) {
        if (piece[0] === color && kinds.includes(piece[1])) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === `${color}K`) {
        return { r, c };
      }
    }
  }
  return null;
}

function inBounds(r, c) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

function opponent(color) {
  return color === "w" ? "b" : "w";
}

function cloneState(state) {
  return {
    board: state.board.map((row) => row.slice()),
    turn: state.turn,
    castling: { ...state.castling },
    enPassant: state.enPassant ? { ...state.enPassant } : null,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
  };
}
function resetGame() {
  game.board = createInitialBoard();
  game.turn = "w";
  game.castling = { wK: true, wQ: true, bK: true, bQ: true };
  game.enPassant = null;
  game.halfmove = 0;
  game.fullmove = 1;

  ui.selected = null;
  ui.legalMoves = [];
  ui.lastMove = null;
  ui.botThinking = false;
  ui.winner = null;

  sync3DPieces();
  updateHighlights();

  updateLabels("Your move");
}

create3DBoard();
sync3DPieces();
attachInput();
updateLabels("Your move");
animate();

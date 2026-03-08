import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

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
  w: "rgba(122,230,255,0.82)",
  b: "rgba(255,160,125,0.82)",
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

// --- 3D Setup ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x040d19, 0.012);

const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight || 1.5, 0.1, 1000);
camera.position.set(0, 10, 15);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.minDistance = 5;
controls.maxDistance = 25;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfffff0, 1.2);
dirLight.position.set(5, 15, 8);
scene.add(dirLight);

const neonCyan = new THREE.PointLight(0x5cf6ff, 150, 40);
neonCyan.position.set(-6, 3, 6);
scene.add(neonCyan);

const neonOrange = new THREE.PointLight(0xff8f6b, 150, 40);
neonOrange.position.set(6, 3, -6);
scene.add(neonOrange);

// Board & Pieces 3D State
const boardGroup = new THREE.Group();
scene.add(boardGroup);
const squares3D = [];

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
  const geom = new THREE.BoxGeometry(SQUARE_SIZE * 0.95, 0.4, SQUARE_SIZE * 0.95);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0a1424, roughness: 0.2, metalness: 0.4 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x183458, roughness: 0.2, metalness: 0.4 });

  for (let r = 0; r < BOARD_SIZE; r++) {
    squares3D[r] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const isLight = (r + c) % 2 === 0;
      const mesh = new THREE.Mesh(geom, isLight ? lightMat.clone() : darkMat.clone());
      const pos = boardToWorld(r, c);
      mesh.position.set(pos.x, -0.2, pos.z);
      mesh.userData = { r, c };
      boardGroup.add(mesh);
      squares3D[r][c] = mesh;
    }
  }
}

function createPieceSprite(char, color) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color === 'w' ? '#ebf6ff' : '#101926';
  ctx.font = '96px "Times New Roman", "Segoe UI Symbol", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  ctx.shadowBlur = 12;
  ctx.shadowColor = MATERIAL_GLINT[color];
  ctx.fillText(char, 64, 64);
  
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = color === 'w' ? 'rgba(24,59,95,0.85)' : 'rgba(255,194,167,0.72)';
  ctx.strokeText(char, 64, 64);

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  return new THREE.Sprite(material);
}

const pieceGeom = new THREE.CylinderGeometry(SQUARE_SIZE*0.35, SQUARE_SIZE*0.4, 0.3, 32);
const whiteBaseMat = new THREE.MeshStandardMaterial({ color: 0x6688aa, metalness: 0.8, roughness: 0.2 });
const blackBaseMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.2, emissive: 0x050e18 });

let piecesGroup = new THREE.Group();
scene.add(piecesGroup);

function sync3DPieces() {
  scene.remove(piecesGroup);
  piecesGroup = new THREE.Group();
  scene.add(piecesGroup);

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = game.board[r][c];
      if (p) {
        const color = p[0];
        const icon = PIECE_ICONS[p];
        
        const base = new THREE.Mesh(pieceGeom, color === 'w' ? whiteBaseMat : blackBaseMat);
        const pos = boardToWorld(r, c);
        base.position.set(pos.x, 0.15, pos.z);

        const sprite = createPieceSprite(icon, color);
        sprite.position.y = 0.8;
        sprite.scale.set(1.4, 1.4, 1);
        base.add(sprite);

        base.userData = { offset: Math.random() * Math.PI * 2 };
        piecesGroup.add(base);
      }
    }
  }
}

function updateHighlights() {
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
    fromSq.material.emissive.setHex(0x884400); 
    fromSq.position.y = -0.1;
    toSq.material.emissive.setHex(0x884400);
    toSq.position.y = -0.1;
  }

  if (ui.selected) {
    const selSq = squares3D[ui.selected.r][ui.selected.c];
    selSq.material.emissive.setHex(0x004455);
    selSq.position.y = -0.05;
  }

  for (const move of ui.legalMoves) {
    const toSq = squares3D[move.to.r][move.to.c];
    toSq.material.emissive.setHex(move.captured ? 0x660000 : 0x004411);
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

    if (intersects.length > 0) {
      const { r, c } = intersects[0].object.userData;
      handleSquareClick(r, c);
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
      applyMove(game, move);
      ui.lastMove = move;
      ui.selected = null;
      ui.legalMoves = [];
      sync3DPieces();
      updateHighlights();
      postMoveFlow();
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

function animate() {
  requestAnimationFrame(animate);
  controls.update();

  const time = performance.now() * 0.002;
  piecesGroup.children.forEach(piece => {
    piece.children[0].position.y = 0.8 + Math.sin(time + piece.userData.offset) * 0.05;
  });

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
    updateLabels("Bot is calculating...");
    setTimeout(() => {
      const move = chooseBestMove(game, 3, 650);
      if (move) {
        applyMove(game, move);
        ui.lastMove = move;
        sync3DPieces();
        updateHighlights();
      }
      ui.botThinking = false;
      const followUp = getLegalMoves(game, game.turn);
      if (followUp.length === 0) {
        settleResult();
      } else {
        updateLabels("Your move");
      }
    }, 160);
  } else {
    updateLabels("Your move");
  }
}

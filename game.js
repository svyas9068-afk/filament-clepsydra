const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const coresElement = document.getElementById("coresCount");
const bestScoreElement = document.getElementById("bestScore");
const healthElement = document.getElementById("healthDisplay");
const clepsydraFillElement = document.getElementById("clepsydraFill");
const clepsydraPercentElement = document.getElementById("clepsydraPercent");
const clepsydraStatusElement = document.getElementById("clepsydraStatus");
const uiPlayerStatusElement = document.getElementById("uiPlayerStatus");
const uiLevelElement = document.getElementById("uiLevel");
const uiWaterPctElement = document.getElementById("uiWaterPct");
const uiTargetLevelElement = document.getElementById("uiTargetLevel");
const uiBarrierPhaseElement = document.getElementById("uiBarrierPhase");
const uiBarrierDotElement = document.getElementById("uiBarrierDot");
const uiTimerElement = document.getElementById("uiTimer");
const chamberStatusElement = document.getElementById("chamberStatus");
const lampIndicator = document.querySelector(".lamp-indicator");
const overlay = document.getElementById("overlay");
const overlayLabel = document.getElementById("overlayLabel");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const soundButton = document.getElementById("soundButton");
const soundIcon = document.getElementById("soundIcon");

const WIDTH = 960;
const HEIGHT = 540;
const DECK_Y = 476;
const ARENA_LEFT = 82;
const ARENA_RIGHT = WIDTH - 82;

const keys = new Set();
let animationId = 0;
let state = "ready";
let score = 0;
let ampoulesCollected = 0;
let bestScore = Number(
  localStorage.getItem("filament-lab-best") ||
    localStorage.getItem("neon-dodger-best") ||
    0
);
let elapsed = 0;
let ambientTime = 0;
let spawnTimer = 0;
let coreTimer = 0.8;
let soundEnabled = true;
let lastTime = 0;
let surgeBoost = 0;
let faultFlash = 0;
let shakeTime = 0;
let shakeIntensity = 0;
let arcTimer = 1.6;
let activeArc = null;

let motes = [];
let obstacles = [];
let cores = [];
let particles = [];
let embers = [];
let platforms = [];
let gates = [];
let barriers = [];
let barrierClock = 0;
const BARRIER_PHASE_DURATION = 1.35; // faster 6-step complex cycle (8.1s total)

function createBarriers() {
  return [
    {
      x: 344,
      y: 392,
      w: 14,
      h: 84,
      phase: 0,
      label: "RED",
      color: "#ff4733",
      glow: "rgba(255, 71, 51, 0.55)",
      active: true,
      warning: false,
      progress: 0,
    },
    {
      x: 473,
      y: 224,
      w: 14,
      h: 84,
      phase: 1,
      label: "AMBER",
      color: "#ffae33",
      glow: "rgba(255, 174, 51, 0.55)",
      active: false,
      warning: false,
      progress: 0,
    },
    {
      x: 602,
      y: 392,
      w: 14,
      h: 84,
      phase: 2,
      label: "CYAN",
      color: "#5ce1d6",
      glow: "rgba(92, 225, 214, 0.55)",
      active: false,
      warning: false,
      progress: 0,
    },
  ];
}

barriers = createBarriers();

function createGates() {
  return [
    {
      x: 228,
      y: 318,
      w: 18,
      h: 74,
      targetPct: 50,
      tolerance: 8,
      openDuration: 2.4,
      state: "closed",
      timer: 0,
      openAmount: 0,
    },
    {
      x: 714,
      y: 318,
      w: 18,
      h: 74,
      targetPct: 75,
      tolerance: 8,
      openDuration: 2.4,
      state: "closed",
      timer: 0,
      openAmount: 0,
    },
  ];
}

gates = createGates();

const clepsydra = {
  id: "ALPHA",
  x: 118,
  y: 74,
  level: 72,
  displayLevel: 72,
  flowDir: -1,
  slosh: 0.2,
  targetFlash: 0,
  lastZone: "optimal",
  dropletTimer: 0,
  droplets: [],
  bubbles: Array.from({ length: 12 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 1.6,
    speed: 0.16 + Math.random() * 0.22,
  })),
};

const clepsydraBeta = {
  id: "BETA",
  x: 842,
  y: 74,
  level: 34,
  displayLevel: 34,
  flowDir: 1,
  slosh: 0.2,
  targetFlash: 0,
  lastZone: "nominal",
  dropletTimer: 0.2,
  droplets: [],
  bubbles: Array.from({ length: 12 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 1.6,
    speed: 0.16 + Math.random() * 0.22,
  })),
};

let targets = [];
let calibrationRounds = 0;

function createTargets() {
  return [
    { x: 205, y: 214, r: 14, label: "A", vessel: "alpha", active: true, pulse: 0 },
    { x: 480, y: 162, r: 15, label: "C", vessel: "both", active: true, pulse: 1.5 },
    { x: 755, y: 214, r: 14, label: "B", vessel: "beta", active: true, pulse: 3.1 },
  ];
}

targets = createTargets();

function createPlatforms() {
  return [
    // Solid metallic platforms (comfortably reachable from DECK_Y = 476)
    { x: 165, y: 392, w: 145, h: 14, type: "solid" },
    { x: 650, y: 392, w: 145, h: 14, type: "solid" },
    { x: 390, y: 308, w: 180, h: 14, type: "solid" },

    // Moving motorized platforms patrolling along steel guide rails
    { x: 390, y: 432, w: 112, h: 13, type: "moving", minX: 318, maxX: 530, speed: 74, dir: -1, dx: 0 },
    { x: 360, y: 206, w: 120, h: 14, type: "moving", minX: 290, maxX: 550, speed: 88, dir: 1, dx: 0 },

    // Temporary condenser platforms (shake when stepped on, collapse, then respawn)
    { x: 325, y: 356, w: 105, h: 12, type: "temp", state: "solid", timer: 0, respawnTimer: 0, shakeX: 0 },
    { x: 530, y: 356, w: 105, h: 12, type: "temp", state: "solid", timer: 0, respawnTimer: 0, shakeX: 0 },
    { x: 210, y: 242, w: 110, h: 12, type: "temp", state: "solid", timer: 0, respawnTimer: 0, shakeX: 0 },
    { x: 640, y: 242, w: 110, h: 12, type: "temp", state: "solid", timer: 0, respawnTimer: 0, shakeX: 0 },
  ];
}

platforms = createPlatforms();

const player = {
  x: WIDTH / 2,
  y: DECK_Y - 26,
  width: 34,
  height: 52,
  feetOffset: 26,
  speed: 320,
  vx: 0,
  vy: 0,
  gravity: 1380,
  jumpVelocity: -560,
  grounded: true,
  facing: 1,
  animState: "idle",
  animTime: 0,
  squashX: 1,
  squashY: 1,
  hp: 3,
  maxHp: 3,
  invulnTimer: 0,
};

// Offscreen static backdrop cache (wall panels, heavy beams, ceiling vault)
const backdropCanvas = document.createElement("canvas");
backdropCanvas.width = WIDTH;
backdropCanvas.height = HEIGHT;
const bctx = backdropCanvas.getContext("2d");

// Offscreen mid-ground metallic mezzanine cache (drawn IN FRONT of recessed vacuum tubes for depth)
const mezzanineCanvas = document.createElement("canvas");
mezzanineCanvas.width = WIDTH;
mezzanineCanvas.height = HEIGHT;
const mctx = mezzanineCanvas.getContext("2d");

// Background bank of recessed borosilicate vacuum tubes
const backVessels = [
  { x: 158, top: 82, bottom: 398, w: 38, coils: 7, phase: 0.4, intensity: 0.72, depth: "far" },
  { x: 318, top: 68, bottom: 422, w: 56, coils: 9, phase: 1.7, intensity: 0.88, depth: "mid" },
  { x: 480, top: 48, bottom: 444, w: 86, coils: 11, phase: 2.9, intensity: 1.0, depth: "hero" },
  { x: 642, top: 68, bottom: 422, w: 56, coils: 9, phase: 4.1, intensity: 0.88, depth: "mid" },
  { x: 802, top: 82, bottom: 398, w: 38, coils: 7, phase: 5.3, intensity: 0.72, depth: "far" },
];

// Foreground flanking power-bank vacuum vessels acting as arena walls
const sideVessels = [
  { x: 44, top: 58, bottom: 478, w: 54, coils: 12, phase: 0.9, side: -1 },
  { x: WIDTH - 44, top: 58, bottom: 478, w: 54, coils: 12, phase: 3.6, side: 1 },
];

// Small mounted status bulbs on elevated side platforms
const sideBulbs = [
  { x: 118, y: 342, phase: 0.2 },
  { x: 146, y: 342, phase: 2.1 },
  { x: WIDTH - 146, y: 342, phase: 1.3 },
  { x: WIDTH - 118, y: 342, phase: 3.8 },
];

bestScoreElement.textContent = bestScore;
coresElement.textContent = "0";

function setChamberStatus(mode, text) {
  chamberStatusElement.textContent = text;
  lampIndicator.classList.remove("live", "fault");
  if (mode === "live") lampIndicator.classList.add("live");
  else if (mode === "fault") lampIndicator.classList.add("fault");
}

function drawRoundedRect(target, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  target.beginPath();
  target.moveTo(x + radius, y);
  target.lineTo(x + w - radius, y);
  target.quadraticCurveTo(x + w, y, x + w, y + radius);
  target.lineTo(x + w, y + h - radius);
  target.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  target.lineTo(x + radius, y + h);
  target.quadraticCurveTo(x, y + h, x, y + h - radius);
  target.lineTo(x, y + radius);
  target.quadraticCurveTo(x, y, x + radius, y);
  target.closePath();
}

function drawRivets(target, x1, y, x2, count, radius = 1.6, color = "#5f5242") {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const rx = x1 + (x2 - x1) * t;
    target.fillStyle = "rgba(0, 0, 0, 0.55)";
    target.beginPath();
    target.arc(rx + 0.6, y + 0.7, radius, 0, Math.PI * 2);
    target.fill();
    target.fillStyle = color;
    target.beginPath();
    target.arc(rx, y, radius, 0, Math.PI * 2);
    target.fill();
    target.fillStyle = "rgba(255, 224, 178, 0.35)";
    target.beginPath();
    target.arc(rx - radius * 0.35, y - radius * 0.35, radius * 0.42, 0, Math.PI * 2);
    target.fill();
  }
}

function drawCable(target, x1, y1, cx, cy, x2, y2, thickness = 3) {
  target.save();
  target.strokeStyle = "#060709";
  target.lineWidth = thickness + 2;
  target.lineCap = "round";
  target.beginPath();
  target.moveTo(x1, y1);
  target.quadraticCurveTo(cx, cy, x2, y2);
  target.stroke();

  target.strokeStyle = "#1c1f25";
  target.lineWidth = thickness;
  target.stroke();

  target.strokeStyle = "rgba(255, 175, 92, 0.16)";
  target.lineWidth = 1;
  target.beginPath();
  target.moveTo(x1, y1 - thickness * 0.3);
  target.quadraticCurveTo(cx, cy - thickness * 0.3, x2, y2 - thickness * 0.3);
  target.stroke();
  target.restore();
}

function drawIBeamColumn(target, x, w, top, bottom) {
  const grad = target.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  grad.addColorStop(0, "#121418");
  grad.addColorStop(0.22, "#242830");
  grad.addColorStop(0.5, "#15181e");
  grad.addColorStop(0.78, "#2a2826");
  grad.addColorStop(1, "#0d0f12");
  target.fillStyle = grad;
  target.fillRect(x - w / 2, top, w, bottom - top);

  // Inner recessed channel
  target.fillStyle = "rgba(0, 0, 0, 0.36)";
  target.fillRect(x - w * 0.24, top, w * 0.48, bottom - top);

  // Edge highlights catching warm ambient light
  target.fillStyle = "rgba(255, 178, 92, 0.12)";
  target.fillRect(x - w / 2, top, 1.5, bottom - top);
  target.fillRect(x + w / 2 - 1.5, top, 1.5, bottom - top);

  // Horizontal gusset rings + rivets
  for (let y = top + 36; y < bottom - 20; y += 78) {
    target.fillStyle = "#1a1d23";
    target.fillRect(x - w / 2 - 3, y, w + 6, 10);
    target.fillStyle = "rgba(255, 198, 125, 0.15)";
    target.fillRect(x - w / 2 - 3, y, w + 6, 1.2);
    target.fillStyle = "rgba(0, 0, 0, 0.5)";
    target.fillRect(x - w / 2 - 3, y + 9, w + 6, 1.5);
    drawRivets(target, x - w / 2 + 2, y + 5, x + w / 2 - 2, 2, 1.3, "#6d5b46");
  }
}

function drawMezzanine(target, x, y, w, h, hasRailing = true, railHeight = 24) {
  // Cast shadow beneath platform
  const shadow = target.createLinearGradient(0, y + h, 0, y + h + 26);
  shadow.addColorStop(0, "rgba(0, 0, 0, 0.55)");
  shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  target.fillStyle = shadow;
  target.fillRect(x, y + h, w, 26);

  // Support diagonal trusses underneath
  target.strokeStyle = "#1a1c22";
  target.lineWidth = 3;
  for (let tx = x + 16; tx < x + w - 24; tx += 44) {
    target.beginPath();
    target.moveTo(tx, y + h);
    target.lineTo(tx + 22, y + h + 18);
    target.lineTo(tx + 44, y + h);
    target.stroke();
  }

  // Main deck slab
  const deckGrad = target.createLinearGradient(0, y, 0, y + h);
  deckGrad.addColorStop(0, "#312c27");
  deckGrad.addColorStop(0.28, "#22252c");
  deckGrad.addColorStop(0.75, "#15171c");
  deckGrad.addColorStop(1, "#0d0e11");
  target.fillStyle = deckGrad;
  target.fillRect(x, y, w, h);

  // Warm metallic top rim reflection
  target.fillStyle = "rgba(255, 198, 128, 0.34)";
  target.fillRect(x, y, w, 1.6);

  // Recessed side grate slots
  target.fillStyle = "rgba(0, 0, 0, 0.45)";
  for (let sx = x + 10; sx < x + w - 16; sx += 26) {
    target.fillRect(sx, y + 5, 18, h - 10);
  }

  // Riveted plate strips
  drawRivets(target, x + 8, y + h * 0.5, x + w - 8, Math.max(3, Math.floor(w / 42)), 1.3, "#736049");

  // Guardrail
  if (hasRailing) {
    target.strokeStyle = "#262830";
    target.lineWidth = 2;
    target.beginPath();
    target.moveTo(x + 2, y - railHeight);
    target.lineTo(x + w - 2, y - railHeight);
    target.moveTo(x + 2, y - railHeight * 0.52);
    target.lineTo(x + w - 2, y - railHeight * 0.52);
    target.stroke();

    // Subtle amber top-rail specular
    target.strokeStyle = "rgba(255, 188, 108, 0.22)";
    target.lineWidth = 1;
    target.beginPath();
    target.moveTo(x + 2, y - railHeight - 0.5);
    target.lineTo(x + w - 2, y - railHeight - 0.5);
    target.stroke();

    for (let px = x + 6; px <= x + w - 4; px += 38) {
      target.fillStyle = "#20232a";
      target.fillRect(px - 1.5, y - railHeight - 2, 3, railHeight + 3);
      target.fillStyle = "rgba(255, 200, 128, 0.2)";
      target.fillRect(px - 1.5, y - railHeight - 2, 1, railHeight + 2);
    }
  }
}

function drawAnalogGauge(target, x, y, r, needleAngle) {
  target.save();
  target.translate(x, y);
  // Brass bezel
  const bezel = target.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  bezel.addColorStop(0, "#cfa060");
  bezel.addColorStop(0.7, "#6e512e");
  bezel.addColorStop(1, "#2a1e12");
  target.fillStyle = bezel;
  target.beginPath();
  target.arc(0, 0, r, 0, Math.PI * 2);
  target.fill();

  // Dial face
  target.fillStyle = "#1c1814";
  target.beginPath();
  target.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  target.fill();

  // Warm backlit dial glow
  const glow = target.createRadialGradient(0, 0, 1, 0, 0, r * 0.78);
  glow.addColorStop(0, "rgba(255, 190, 96, 0.32)");
  glow.addColorStop(1, "rgba(255, 120, 32, 0.04)");
  target.fillStyle = glow;
  target.fill();

  // Tick marks
  target.strokeStyle = "rgba(255, 214, 152, 0.55)";
  target.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.78 + (i / 6) * Math.PI * 1.44;
    target.beginPath();
    target.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    target.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
    target.stroke();
  }

  // Needle
  target.strokeStyle = "#ff6a3d";
  target.lineWidth = 1.5;
  target.beginPath();
  target.moveTo(0, 0);
  target.lineTo(Math.cos(needleAngle) * r * 0.58, Math.sin(needleAngle) * r * 0.58);
  target.stroke();

  target.fillStyle = "#e0b06e";
  target.beginPath();
  target.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  target.fill();
  target.restore();
}

function buildStaticBackdrop() {
  // Deep cold obsidian-gunmetal steel chamber wall
  const wallGrad = bctx.createLinearGradient(0, 0, 0, HEIGHT);
  wallGrad.addColorStop(0, "#050608");
  wallGrad.addColorStop(0.32, "#0c0e13");
  wallGrad.addColorStop(0.68, "#101216");
  wallGrad.addColorStop(1, "#07080a");
  bctx.fillStyle = wallGrad;
  bctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle recessed architectural bay panels
  for (let x = 0; x < WIDTH; x += 80) {
    const panelGrad = bctx.createLinearGradient(x, 0, x + 80, 0);
    panelGrad.addColorStop(0, "rgba(0, 0, 0, 0.34)");
    panelGrad.addColorStop(0.08, "rgba(255, 224, 184, 0.028)");
    panelGrad.addColorStop(0.5, "rgba(20, 24, 34, 0.06)");
    panelGrad.addColorStop(0.92, "rgba(0, 0, 0, 0.18)");
    panelGrad.addColorStop(1, "rgba(0, 0, 0, 0.4)");
    bctx.fillStyle = panelGrad;
    bctx.fillRect(x, 0, 80, DECK_Y);

    bctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x + 0.5, 0);
    bctx.lineTo(x + 0.5, DECK_Y);
    bctx.stroke();
  }

  // Horizontal steel ribbing on far bulkhead
  for (let y = 70; y < DECK_Y; y += 64) {
    bctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    bctx.fillRect(0, y, WIDTH, 4);
    bctx.fillStyle = "rgba(255, 200, 130, 0.035)";
    bctx.fillRect(0, y + 4, WIDTH, 1);
  }

  // Subtle brushed metal micro-stripes across far wall
  for (let i = 0; i < 240; i++) {
    const sy = Math.random() * DECK_Y;
    bctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.012)" : "rgba(0,0,0,0.04)";
    bctx.fillRect(0, sy, WIDTH, 1);
  }

  // Massive vaulted ceiling arch girder
  const archGrad = bctx.createLinearGradient(0, 0, 0, 62);
  archGrad.addColorStop(0, "#0b0c0f");
  archGrad.addColorStop(0.7, "#1a1c22");
  archGrad.addColorStop(1, "#0a0b0e");
  bctx.fillStyle = archGrad;
  bctx.beginPath();
  bctx.moveTo(0, 0);
  bctx.lineTo(WIDTH, 0);
  bctx.lineTo(WIDTH, 56);
  bctx.quadraticCurveTo(WIDTH / 2, 16, 0, 56);
  bctx.closePath();
  bctx.fill();

  bctx.strokeStyle = "rgba(255, 186, 98, 0.16)";
  bctx.lineWidth = 1.5;
  bctx.beginPath();
  bctx.moveTo(0, 56);
  bctx.quadraticCurveTo(WIDTH / 2, 16, WIDTH, 56);
  bctx.stroke();

  // Overhead steel crane truss across upper chamber
  bctx.fillStyle = "#14161b";
  bctx.fillRect(0, 34, WIDTH, 10);
  bctx.strokeStyle = "#20232a";
  bctx.lineWidth = 2;
  for (let x = 0; x < WIDTH; x += 48) {
    bctx.beginPath();
    bctx.moveTo(x, 34);
    bctx.lineTo(x + 24, 14);
    bctx.lineTo(x + 48, 34);
    bctx.stroke();
  }

  // Recessed steel structural columns behind vacuum bays
  drawIBeamColumn(bctx, 238, 28, 32, DECK_Y);
  drawIBeamColumn(bctx, 400, 24, 24, DECK_Y);
  drawIBeamColumn(bctx, 560, 24, 24, DECK_Y);
  drawIBeamColumn(bctx, 722, 28, 32, DECK_Y);

  // Heavy draped umbilical cables across ceiling & columns
  drawCable(bctx, 64, 58, 150, 128, 238, 88, 3.2);
  drawCable(bctx, 238, 92, 320, 142, 400, 74, 2.8);
  drawCable(bctx, 560, 74, 640, 142, 722, 92, 2.8);
  drawCable(bctx, 722, 88, 810, 128, 896, 58, 3.2);
  drawCable(bctx, 76, 174, 134, 224, 238, 196, 2.4);
  drawCable(bctx, 884, 174, 826, 224, 722, 196, 2.4);

  // Side copper busbar pipes descending toward the lower gantry
  const pipePositions = [108, 122, WIDTH - 122, WIDTH - 108];
  for (const px of pipePositions) {
    const copper = bctx.createLinearGradient(px - 3, 0, px + 3, 0);
    copper.addColorStop(0, "#321f11");
    copper.addColorStop(0.35, "#9c6835");
    copper.addColorStop(0.65, "#5c3b1e");
    copper.addColorStop(1, "#1e120a");
    bctx.fillStyle = copper;
    bctx.fillRect(px - 3, 208, 6, DECK_Y - 208);
  }

  // Mid-ground metallic mezzanine platforms rendered in front of recessed vacuum vessels
  // Distant central mezzanine bridge (glowing hero tungsten coils shine right through the railing)
  drawMezzanine(mctx, 228, 288, 504, 15, true, 22);

  // Left & Right upper metallic mezzanine decks
  drawMezzanine(mctx, 0, 192, 248, 16, true, 24);
  drawMezzanine(mctx, WIDTH - 248, 192, 248, 16, true, 24);

  // Analog pressure gauges mounted under side mezzanine decks
  drawAnalogGauge(mctx, 212, 234, 12, -2.1);
  drawAnalogGauge(mctx, WIDTH - 212, 234, 12, -0.7);
}

buildStaticBackdrop();

function createMotes() {
  motes = Array.from({ length: 68 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * (DECK_Y - 20),
    size: Math.random() * 2.1 + 0.6,
    speedY: Math.random() * 18 + 6,
    driftPhase: Math.random() * Math.PI * 2,
    driftAmp: Math.random() * 14 + 4,
    alpha: Math.random() * 0.45 + 0.15,
  }));
}

function resetGame() {
  score = 0;
  ampoulesCollected = 0;
  elapsed = 0;
  spawnTimer = 0.35;
  coreTimer = 0.7;
  surgeBoost = 0;
  faultFlash = 0;
  shakeTime = 0;
  shakeIntensity = 0;
  obstacles = [];
  cores = [];
  particles = [];
  embers = [];
  platforms = createPlatforms();
  gates = createGates();
  barriers = createBarriers();
  barrierClock = 0;

  let anodesInit;
  anodes = createAnodes();
  clepsydra.level = 72;
  clepsydra.displayLevel = 72;
  clepsydra.flowDir = -1;
  clepsydra.slosh = 0.25;
  clepsydra.droplets = [];
  clepsydraBeta.level = 34;
  clepsydraBeta.displayLevel = 34;
  clepsydraBeta.flowDir = 1;
  clepsydraBeta.slosh = 0.25;
  clepsydraBeta.droplets = [];
  targets = createTargets();
  calibrationRounds = 0;
  player.x = WIDTH / 2;
  player.y = DECK_Y - player.feetOffset;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.facing = 1;
  player.animState = "idle";
  player.animTime = 0;
  player.squashX = 1;
  player.squashY = 1;
  player.hp = player.maxHp;
  player.invulnTimer = 0;
  if (healthElement) healthElement.textContent = `${player.hp} / ${player.maxHp}`;
  scoreElement.textContent = "0";
  coresElement.textContent = "0";
  createMotes();
}

function startGame() {
  resetGame();
  state = "playing";
  setChamberStatus("live", "ENERGIZED");
  overlay.classList.add("hidden");
  pauseButton.textContent = "Ⅱ";
  lastTime = performance.now();
  playPowerHum();
  startAmbience();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(loop);
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    setChamberStatus("standby", "PAUSED");
    overlayLabel.textContent = "CHAMBER PAUSED";
    overlayTitle.textContent = "Hold Current";
    overlayText.textContent = "Filaments remain at standby temperature. Resume whenever ready.";
    startButton.textContent = "Resume Chamber";
    overlay.classList.remove("hidden");
    stopAmbience();
  } else if (state === "paused") {
    state = "playing";
    setChamberStatus("live", "ENERGIZED");
    overlay.classList.add("hidden");
    startAmbience();
    lastTime = performance.now();
  }
}

function endGame() {
  state = "gameover";
  setChamberStatus("fault", "ARC FAULT");
  faultFlash = 1;
  shakeTime = 0.38;
  shakeIntensity = 9;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("filament-lab-best", String(bestScore));
    bestScoreElement.textContent = bestScore;
  }

  overlayLabel.textContent = "CONTAINMENT BREACH";
  overlayTitle.textContent = "Circuit Tripped";
  overlayText.textContent = `Output ${score}  ·  Ampoules ${ampoulesCollected}  ·  Peak ${bestScore}`;
  startButton.textContent = "Re-Energize";
  overlay.classList.remove("hidden");
  stopAmbience();
  playFaultSound();
}

function winGame() {
  state = "victory";
  setChamberStatus("live", "CALIBRATED");
  surgeBoost = 1.0;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("filament-lab-best", String(bestScore));
    bestScoreElement.textContent = bestScore;
  }
  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  overlayLabel.textContent = "CHAMBER CALIBRATED";
  overlayTitle.textContent = "Victory";
  overlayText.textContent = `Output ${score}  ·  Ampoules ${ampoulesCollected}  ·  Time ${timeStr}  ·  Peak ${bestScore}`;
  startButton.textContent = "Play Again";
  overlay.classList.remove("hidden");
  stopAmbience();
  playPowerHum();
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!getAudioContext.ctx) getAudioContext.ctx = new AudioCtx();
  if (getAudioContext.ctx.state === "suspended") getAudioContext.ctx.resume().catch(() => {});
  return getAudioContext.ctx;
}

function playTone(frequency, duration, type = "sine", volume = 0.032, slideTo = null) {
  if (!soundEnabled) return;
  const audio = getAudioContext();
  if (!audio) return;

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  if (slideTo !== null) {
    oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
  }
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0008, audio.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

function playPowerHum() {
  playTone(110, 0.28, "triangle", 0.03, 220);
  playTone(220, 0.32, "sine", 0.02, 330);
}

// Continuous procedural laboratory transformer ambience
let ambienceNodes = null;
let dripSoundCooldown = 0;
let alarmSoundCooldown = 0;

function startAmbience() {
  if (!soundEnabled || ambienceNodes) return;
  const audio = getAudioContext();
  if (!audio) return;

  const masterGain = audio.createGain();
  masterGain.gain.setValueAtTime(0.001, audio.currentTime);
  masterGain.gain.linearRampToValueAtTime(0.016, audio.currentTime + 0.6);

  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 190;

  const humLow = audio.createOscillator();
  humLow.type = "sine";
  humLow.frequency.value = 55;

  const humHarmonic = audio.createOscillator();
  humHarmonic.type = "triangle";
  humHarmonic.frequency.value = 110;

  humLow.connect(filter);
  humHarmonic.connect(filter);
  filter.connect(masterGain);
  masterGain.connect(audio.destination);

  humLow.start();
  humHarmonic.start();
  ambienceNodes = { masterGain, humLow, humHarmonic };
}

function stopAmbience() {
  if (!ambienceNodes) return;
  const audio = getAudioContext();
  const nodes = ambienceNodes;
  ambienceNodes = null;
  if (audio) {
    nodes.masterGain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.12);
    setTimeout(() => {
      try {
        nodes.humLow.stop();
        nodes.humHarmonic.stop();
      } catch {}
    }, 350);
  }
}

function playWaterDripSound() {
  if (!soundEnabled || dripSoundCooldown > 0 || state !== "playing") return;
  dripSoundCooldown = 0.9 + Math.random() * 1.1;
  const base = 760 + Math.random() * 240;
  playTone(base, 0.085, "sine", 0.016, base * 1.48);
}

function playGateOpenSound() {
  playTone(165, 0.2, "triangle", 0.026, 360);
  playTone(480, 0.08, "sine", 0.018, 620);
}

function playGateCloseSound() {
  playTone(240, 0.18, "sawtooth", 0.02, 92);
  playTone(95, 0.12, "square", 0.014, 62);
}

function playAlarmBeep(high = false) {
  if (!soundEnabled || alarmSoundCooldown > 0 || state !== "playing") return;
  alarmSoundCooldown = 0.95;
  const f = high ? 740 : 520;
  playTone(f, 0.11, "square", 0.014, f * 0.88);
}

function playCollectSound() {
  const pitch = 540 + Math.min(score, 500) * 0.6;
  playTone(pitch, 0.14, "sine", 0.034, pitch * 1.25);
  playTone(pitch * 1.5, 0.1, "triangle", 0.018);
}

function playFaultSound() {
  playTone(105, 0.26, "sawtooth", 0.04, 42);
  playTone(62, 0.32, "square", 0.022, 34);
}

function spawnObstacle() {
  const size = 30 + Math.random() * 34;
  const x = ARENA_LEFT + Math.random() * (ARENA_RIGHT - ARENA_LEFT - size);
  obstacles.push({
    x,
    y: -size - 8,
    width: size,
    height: size,
    speed: 175 + Math.random() * 145 + elapsed * 2.2,
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.2,
    arcPhase: Math.random() * Math.PI * 2,
  });
}

function spawnCore() {
  const radius = 12;
  const x = ARENA_LEFT + radius + Math.random() * (ARENA_RIGHT - ARENA_LEFT - radius * 2);
  cores.push({
    x,
    y: -26,
    size: radius * 2,
    speed: 118 + Math.random() * 72,
    phase: Math.random() * Math.PI * 2,
    sway: (Math.random() - 0.5) * 14,
  });
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function coreIntersects(core) {
  const dx = core.x - player.x;
  const dy = core.y - player.y;
  return dx * dx + dy * dy < (core.size * 0.65 + player.width * 0.52) ** 2;
}

function createBurst(x, y, color, count = 14, speedScale = 1) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (Math.random() * 170 + 45) * speedScale;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color,
      size: Math.random() * 3 + 1.2,
    });
  }
}

function triggerAmbientArc() {
  const presets = [
    { x1: 71, y1: 122, x2: 140, y2: 148 },
    { x1: WIDTH - 71, y1: 122, x2: WIDTH - 140, y2: 148 },
    { x1: 238, y1: 66, x2: 290, y2: 112 },
    { x1: 722, y1: 66, x2: 670, y2: 112 },
    { x1: 400, y1: 54, x2: 438, y2: 96 },
    { x1: 560, y1: 54, x2: 522, y2: 96 },
  ];
  const pick = presets[Math.floor(Math.random() * presets.length)];
  activeArc = {
    ...pick,
    life: 0.14 + Math.random() * 0.12,
    maxLife: 0.24,
    seed: Math.random() * 100,
    color: Math.random() > 0.25 ? "#ffd490" : "#80f3ea",
  };
}

function updateAmbient(delta) {
  ambientTime += delta;
  surgeBoost = Math.max(0, surgeBoost - delta * 1.4);
  faultFlash = Math.max(0, faultFlash - delta * 2.1);

  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - delta);
  }

  for (const mote of motes) {
    mote.y -= mote.speedY * delta;
    mote.driftPhase += delta * 0.9;
    if (mote.y < -6) {
      mote.y = DECK_Y - 4;
      mote.x = Math.random() * WIDTH;
    }
  }

  arcTimer -= delta;
  if (arcTimer <= 0) {
    triggerAmbientArc();
    arcTimer = state === "playing" ? 1.1 + Math.random() * 1.9 : 1.8 + Math.random() * 2.8;
  }

  if (activeArc) {
    activeArc.life -= delta;
    if (activeArc.life <= 0) activeArc = null;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * delta;
    p.y += p.vy * delta;
    p.vy += 200 * delta;
    p.life -= delta;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.x += e.vx * delta;
    e.y += e.vy * delta;
    e.life -= delta;
    if (e.life <= 0) embers.splice(i, 1);
  }

  updateClepsydra(delta);
  updateSingleClepsydra(clepsydraBeta, delta, 1.8, Math.PI * 0.85, 9.2, 16.5);
  updateGates(delta);
  updateBarriers(delta);
  updateAnodes(delta);
  dripSoundCooldown = Math.max(0, dripSoundCooldown - delta);
  alarmSoundCooldown = Math.max(0, alarmSoundCooldown - delta);
}

function updateSingleClepsydra(vessel, delta, oscSpeed, phaseOffset, drainRate, fillRate) {
  const prevLevel = vessel.level;
  if (state === "playing") {
    const rate = vessel.flowDir < 0 ? drainRate : fillRate;
    vessel.level += vessel.flowDir * rate * delta;
    if (vessel.level <= 8) {
      vessel.level = 8;
      vessel.flowDir = 1;
      vessel.slosh = 1.0;
    } else if (vessel.level >= 96 && vessel.flowDir > 0) {
      vessel.level = 96;
      vessel.flowDir = -1;
      vessel.slosh = 0.7;
    }
  } else {
    vessel.level = 54 + Math.sin(ambientTime * oscSpeed + phaseOffset) * 36;
    vessel.flowDir = vessel.level >= prevLevel ? 1 : -1;
  }

  vessel.displayLevel += (vessel.level - vessel.displayLevel) * Math.min(1, delta * 5.5);
  vessel.slosh = Math.max(0.18, vessel.slosh - delta * 0.85);

  vessel.dropletTimer -= delta;
  if (vessel.dropletTimer <= 0) {
    vessel.droplets.push({ y: 0, vy: 55 });
    vessel.dropletTimer = vessel.flowDir > 0 ? 0.24 : 0.62;
  }
  for (let i = vessel.droplets.length - 1; i >= 0; i--) {
    const d = vessel.droplets[i];
    d.vy += 260 * delta;
    d.y += d.vy * delta;
    const fillFrac = Math.max(0, Math.min(1, vessel.displayLevel / 100));
    if (d.y >= (1 - fillFrac) * 102) {
      vessel.droplets.splice(i, 1);
      vessel.slosh = Math.min(1, vessel.slosh + 0.12);
      playWaterDripSound();
    }
  }

  for (const b of vessel.bubbles) {
    b.y += b.speed * delta;
    if (b.y > 1) {
      b.y = 0;
      b.x = Math.random();
    }
  }

  const pct = Math.round(Math.max(0, Math.min(100, vessel.displayLevel)));
  const zone = pct < 25 ? "low" : pct >= 70 && pct <= 85 ? "optimal" : pct > 85 ? "surge" : "nominal";
  if (zone !== vessel.lastZone) {
    if (zone === "optimal" || zone === "surge") vessel.targetFlash = 1.0;
    vessel.lastZone = zone;
  }
  vessel.targetFlash = Math.max(0, vessel.targetFlash - delta * 1.8);
}

let anodes = [];
const ANODE_COOL_TIME = 3.2;
const ANODE_WARN_TIME = 1.6;
const ANODE_OVERHEAT_TIME = 1.8;

function createAnodes() {
  return [
    { x: 136, y: 410, w: 24, h: 66, state: "cool", timer: 0.4, pulse: 0, shakeX: 0 },
    { x: 468, y: 424, w: 24, h: 52, state: "cool", timer: 2.8, pulse: 0, shakeX: 0 },
    { x: 800, y: 410, w: 24, h: 66, state: "cool", timer: 1.6, pulse: 0, shakeX: 0 },
  ];
}

anodes = createAnodes();

function updateAnodes(delta) {
  for (const a of anodes) {
    a.timer -= delta;
    a.pulse += delta * (a.state === "warning" ? 18 : a.state === "overheat" ? 24 : 3);
    a.shakeX = a.state === "warning" ? Math.sin(a.pulse * 2) * 1.8 : a.state === "overheat" ? Math.sin(a.pulse * 2.6) * 2.6 : 0;

    if (a.state === "warning" && Math.random() < delta * 12) {
      embers.push({
        x: a.x + Math.random() * a.w,
        y: a.y + Math.random() * a.h * 0.6,
        vx: (Math.random() - 0.5) * 32,
        vy: -24 - Math.random() * 34,
        life: 0.3,
        maxLife: 0.3,
        size: 1.9,
        color: "#ff9d3b",
      });
    } else if (a.state === "overheat" && Math.random() < delta * 22) {
      embers.push({
        x: a.x + Math.random() * a.w,
        y: a.y + Math.random() * a.h * 0.8,
        vx: (Math.random() - 0.5) * 58,
        vy: -34 - Math.random() * 52,
        life: 0.34,
        maxLife: 0.34,
        size: 2.3,
        color: "#ff4733",
      });
    }

    if (a.timer <= 0) {
      if (a.state === "cool") {
        a.state = "warning";
        a.timer = ANODE_WARN_TIME;
        playAlarmBeep(false);
      } else if (a.state === "warning") {
        a.state = "overheat";
        a.timer = ANODE_OVERHEAT_TIME;
        if (state === "playing") {
          playAlarmBeep(true);
        }
      } else {
        a.state = "cool";
        a.timer = ANODE_COOL_TIME;
      }
    }
  }
}

function damagePlayer(sourceX, amount = 1) {
  if (player.invulnTimer > 0 || state !== "playing") return;
  player.hp = Math.max(0, player.hp - amount);
  player.invulnTimer = 1.2;
  faultFlash = 0.7;
  shakeTime = 0.25;
  shakeIntensity = 6.5;
  if (healthElement) healthElement.textContent = `${player.hp} / ${player.maxHp}`;

  createBurst(player.x, player.y, "#ff4733", 14, 0.9);
  playFaultSound();

  // Knockback hop away from overheating anode
  const knockDir = player.x < sourceX ? -1 : 1;
  player.vx = knockDir * 280;
  player.vy = -260;
  player.grounded = false;

  if (player.hp <= 0) {
    endGame();
  }
}

function updateBarriers(delta) {
  // Complex 6-step synchronized pattern: single, dual-combo, and brief surge phases
  const pattern = [
    [0],       // Red
    [1],       // Amber
    [2],       // Cyan
    [0, 2],    // Red + Cyan flanking lock
    [1, 2],    // Amber + Cyan cross lock
    [0, 1],    // Red + Amber upper-left lock
  ];
  const cycleLength = BARRIER_PHASE_DURATION * pattern.length;
  barrierClock = (barrierClock + delta) % cycleLength;
  const activeStep = Math.floor(barrierClock / BARRIER_PHASE_DURATION);
  const phaseElapsed = barrierClock % BARRIER_PHASE_DURATION;
  const nextStep = (activeStep + 1) % pattern.length;
  const timeLeft = BARRIER_PHASE_DURATION - phaseElapsed;
  const activeSet = pattern[activeStep];
  const nextSet = pattern[nextStep];

  for (const b of barriers) {
    b.active = activeSet.includes(b.phase);
    b.warning = !b.active && nextSet.includes(b.phase) && timeLeft <= 0.45;
    b.progress = b.active ? timeLeft / BARRIER_PHASE_DURATION : 0;
  }
}

function updateGates(delta) {
  for (const g of gates) {
    const currentPct = g.targetPct === 75 ? clepsydraBeta.displayLevel : clepsydra.displayLevel;
    const matches = Math.abs(currentPct - g.targetPct) <= g.tolerance;

    if (matches) {
      if (g.state === "closed" && state === "playing") {
        playGateOpenSound();
        createBurst(g.x + g.w / 2, g.y + g.h / 2, "#6ff2e7", 8, 0.55);
      }
      g.state = "open";
      g.timer = g.openDuration;
    } else if (g.state === "open") {
      g.timer -= delta;
      if (g.timer <= 0) {
        g.timer = 0;
        g.state = "closed";
        if (state === "playing") {
          playGateCloseSound();
        }
      }
    }

    const targetOpen = g.state === "open" ? 1 : 0;
    g.openAmount += (targetOpen - g.openAmount) * Math.min(1, delta * 9);
  }
}

function updateClepsydra(delta) {
  const prevLevel = clepsydra.level;

  if (state === "playing") {
    // Continuously drains over time like a water clock, with faster intake/drain cycles
    const rate = clepsydra.flowDir < 0 ? 8.4 : 17.5;
    clepsydra.level += clepsydra.flowDir * rate * delta;
    if (clepsydra.level <= 8) {
      clepsydra.level = 8;
      clepsydra.flowDir = 1;
      clepsydra.slosh = 1.0;
    } else if (clepsydra.level >= 96 && clepsydra.flowDir > 0) {
      clepsydra.level = 96;
      clepsydra.flowDir = -1;
      clepsydra.slosh = 0.7;
    }
  } else {
    // Standby / gameover: smooth visible rise-and-fall oscillation over time
    clepsydra.level = 54 + Math.sin(ambientTime * 1.15) * 36;
    clepsydra.flowDir = clepsydra.level >= prevLevel ? 1 : -1;
  }

  // Smooth liquid inertia & slosh ripple decay
  clepsydra.displayLevel += (clepsydra.level - clepsydra.displayLevel) * Math.min(1, delta * 5.5);
  clepsydra.slosh = Math.max(0.18, clepsydra.slosh - delta * 0.85);

  // Spawn dripping droplets from the upper brass orifice
  clepsydra.dropletTimer -= delta;
  if (clepsydra.dropletTimer <= 0) {
    clepsydra.droplets.push({ y: 0, vy: 55 });
    clepsydra.dropletTimer = clepsydra.flowDir > 0 ? 0.24 : 0.62;
  }
  for (let i = clepsydra.droplets.length - 1; i >= 0; i--) {
    const d = clepsydra.droplets[i];
    d.vy += 260 * delta;
    d.y += d.vy * delta;
    const fillFrac = Math.max(0, Math.min(1, clepsydra.displayLevel / 100));
    if (d.y >= (1 - fillFrac) * 102) {
      clepsydra.droplets.splice(i, 1);
      clepsydra.slosh = Math.min(1, clepsydra.slosh + 0.12);
      playWaterDripSound();
    }
  }

  // Rising micro-bubbles inside the tungsten liquid column
  for (const b of clepsydra.bubbles) {
    b.y += b.speed * delta;
    if (b.y > 1) {
      b.y = 0;
      b.x = Math.random();
    }
  }

  // Sync HTML HUD meter with zone feedback
  const pct = Math.round(Math.max(0, Math.min(100, clepsydra.displayLevel)));
  const zone = pct < 25 ? "low" : pct >= 70 && pct <= 85 ? "optimal" : pct > 85 ? "surge" : "nominal";
  if (zone !== clepsydra.lastZone) {
    if (zone === "optimal" || zone === "surge") {
      clepsydra.targetFlash = 1.0;
    }
    clepsydra.lastZone = zone;
  }
  clepsydra.targetFlash = Math.max(0, clepsydra.targetFlash - delta * 1.8);

  if (clepsydraFillElement && clepsydraPercentElement) {
    clepsydraFillElement.style.width = `${pct}%`;
    clepsydraFillElement.classList.remove("low", "optimal", "surge");
    if (zone !== "nominal") clepsydraFillElement.classList.add(zone);
    clepsydraPercentElement.textContent = `${pct}%`;
  }
  if (clepsydraStatusElement) {
    const labels = { low: "CRITICAL", nominal: "NOMINAL", optimal: "OPTIMAL", surge: "SURGE" };
    clepsydraStatusElement.textContent = labels[zone];
    clepsydraStatusElement.classList.remove("low", "optimal", "surge");
    if (zone !== "nominal") clepsydraStatusElement.classList.add(zone);
  }
}

function playJumpSound() {
  playTone(185, 0.14, "triangle", 0.03, 410);
  playTone(320, 0.06, "sine", 0.014, 520);
}

function playLandSound() {
  playTone(115, 0.09, "sine", 0.025, 62);
}

function tryJump() {
  if (state !== "playing" || !player.grounded) return;
  player.vy = player.jumpVelocity;
  player.grounded = false;
  player.animState = "jumping";
  player.animTime = 0;
  player.squashX = 0.84;
  player.squashY = 1.18;
  createBurst(player.x, DECK_Y - 2, "#6ff2e7", 7, 0.55);
  playJumpSound();
}

function updatePlatforms(delta) {
  for (const p of platforms) {
    if (p.type === "moving") {
      const prevX = p.x;
      p.x += p.speed * p.dir * delta;
      if (p.x <= p.minX) {
        p.x = p.minX;
        p.dir = 1;
      } else if (p.x >= p.maxX) {
        p.x = p.maxX;
        p.dir = -1;
      }
      p.dx = p.x - prevX;
      continue;
    }

    if (p.type !== "temp") continue;
    if (p.state === "shaking") {
      p.timer -= delta;
      p.shakeX = Math.sin(ambientTime * 68) * 3.2;
      if (Math.random() < delta * 18) {
        embers.push({
          x: p.x + Math.random() * p.w,
          y: p.y + p.h,
          vx: (Math.random() - 0.5) * 36,
          vy: 20 + Math.random() * 40,
          life: 0.28,
          maxLife: 0.28,
          size: 2,
          color: "#ff9d3b",
        });
      }
      if (p.timer <= 0) {
        p.state = "broken";
        p.respawnTimer = 2.8;
        p.shakeX = 0;
        createBurst(p.x + p.w / 2, p.y + p.h / 2, "#ff7b3b", 14, 0.85);
        playTone(140, 0.14, "sawtooth", 0.022, 65);
      }
    } else if (p.state === "broken") {
      p.respawnTimer -= delta;
      if (p.respawnTimer <= 0) {
        p.state = "solid";
        p.timer = 0;
        p.respawnTimer = 0;
        createBurst(p.x + p.w / 2, p.y + p.h / 2, "#5ce1d6", 8, 0.5);
      }
    }
  }
}

function updateGameplay(delta) {
  elapsed += delta;
  spawnTimer -= delta;
  coreTimer -= delta;

  updatePlatforms(delta);

  let dir = 0;
  if (keys.has("ArrowLeft") || keys.has("a")) dir -= 1;
  if (keys.has("ArrowRight") || keys.has("d")) dir += 1;

  if (dir !== 0) {
    player.facing = dir;
  }

  const targetVx = dir * player.speed;
  const accel = player.grounded ? 18 : 11;
  player.vx += (targetVx - player.vx) * Math.min(1, delta * accel);
  player.x += player.vx * delta;
  player.x = Math.max(
    ARENA_LEFT + player.width / 2,
    Math.min(ARENA_RIGHT - player.width / 2, player.x)
  );

  // Horizontal collision against closed timed gates
  const pHalfW = player.width * 0.4;
  const pTop = player.y - player.height * 0.42;
  const pBottom = player.y + player.feetOffset - 4;
  for (const g of gates) {
    if (g.openAmount > 0.72) continue;
    const gateBottom = g.y + g.h * (1 - g.openAmount);
    if (pBottom > g.y && pTop < gateBottom) {
      if (player.x + pHalfW > g.x && player.x - pHalfW < g.x + g.w) {
        if (player.x < g.x + g.w / 2) {
          player.x = g.x - pHalfW;
        } else {
          player.x = g.x + g.w + pHalfW;
        }
        player.vx = 0;
      }
    }
  }

  if (player.invulnTimer > 0) {
    player.invulnTimer = Math.max(0, player.invulnTimer - delta);
  }

  // Horizontal collision against active synchronized energy barriers
  for (const b of barriers) {
    if (!b.active) continue;
    if (pBottom > b.y && pTop < b.y + b.h) {
      if (player.x + pHalfW > b.x && player.x - pHalfW < b.x + b.w) {
        if (player.x < b.x + b.w / 2) {
          player.x = b.x - pHalfW;
        } else {
          player.x = b.x + b.w + pHalfW;
        }
        player.vx = 0;
      }
    }
  }

  // Jump, gravity & one-way platform collision detection
  const wasGrounded = player.grounded;
  const prevBottom = player.y + player.feetOffset;

  player.vy += player.gravity * delta;
  player.y += player.vy * delta;
  const newBottom = player.y + player.feetOffset;

  let landedOn = null;
  if (player.vy >= 0) {
    const footLeft = player.x - player.width * 0.36;
    const footRight = player.x + player.width * 0.36;

    for (const p of platforms) {
      if (p.type === "temp" && p.state === "broken") continue;
      if (footRight > p.x && footLeft < p.x + p.w && prevBottom <= p.y + 8 && newBottom >= p.y) {
        player.y = p.y - player.feetOffset;
        player.vy = 0;
        landedOn = p;
        break;
      }
    }
  }

  if (landedOn) {
    player.grounded = true;
    if (landedOn.type === "moving" && landedOn.dx) {
      player.x = Math.max(
        ARENA_LEFT + player.width / 2,
        Math.min(ARENA_RIGHT - player.width / 2, player.x + landedOn.dx)
      );
    }
    if (!wasGrounded) {
      player.squashX = 1.18;
      player.squashY = 0.84;
      createBurst(player.x, landedOn.y - 2, landedOn.type === "temp" ? "#ffd38a" : landedOn.type === "moving" ? "#5ce1d6" : "#b5c4d1", 6, 0.4);
      playLandSound();
    }
    if (landedOn.type === "temp" && landedOn.state === "solid") {
      landedOn.state = "shaking";
      landedOn.timer = 0.85;
    }
  } else if (newBottom >= DECK_Y) {
    player.y = DECK_Y - player.feetOffset;
    player.vy = 0;
    player.grounded = true;
    if (!wasGrounded) {
      player.squashX = 1.18;
      player.squashY = 0.84;
      createBurst(player.x, DECK_Y - 2, "#b5c4d1", 6, 0.4);
      playLandSound();
    }
  } else {
    player.grounded = false;
  }

  // Smooth squash & stretch recovery
  player.squashX += (1 - player.squashX) * Math.min(1, delta * 14);
  player.squashY += (1 - player.squashY) * Math.min(1, delta * 14);

  // Determine character animation state
  let nextAnim = "idle";
  if (!player.grounded) {
    nextAnim = player.vy < 0 ? "jumping" : "falling";
  } else if (Math.abs(player.vx) > 25) {
    nextAnim = "walking";
  }

  if (nextAnim !== player.animState) {
    player.animState = nextAnim;
    player.animTime = 0;
  } else {
    player.animTime += delta;
  }

  // Subtle footstep sparks while walking briskly on the metallic gantry
  if (player.animState === "walking" && Math.random() < delta * 14) {
    embers.push({
      x: player.x - player.facing * 8 + (Math.random() - 0.5) * 6,
      y: DECK_Y - 2,
      vx: -player.vx * 0.14 + (Math.random() - 0.5) * 20,
      vy: -14 - Math.random() * 24,
      life: 0.22,
      maxLife: 0.22,
      size: 1.8,
      color: "#6ff2e7",
    });
  }

  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = Math.max(0.28, 0.82 - elapsed * 0.006) * (0.75 + Math.random() * 0.55);
  }

  if (coreTimer <= 0) {
    spawnCore();
    coreTimer = 2.0 + Math.random() * 2.1;
  }

  for (const obs of obstacles) {
    obs.y += obs.speed * delta;
    obs.rotation += obs.spin * delta;
    obs.arcPhase += delta * 9;
    if (Math.random() < delta * 10) {
      embers.push({
        x: obs.x + obs.width / 2 + (Math.random() - 0.5) * obs.width * 0.6,
        y: obs.y + obs.height * 0.2,
        vx: (Math.random() - 0.5) * 24,
        vy: -18 - Math.random() * 24,
        life: 0.28,
        maxLife: 0.28,
        size: 1.8,
        color: "#ff663d",
      });
    }
  }

  for (const core of cores) {
    core.y += core.speed * delta;
    core.phase += delta * 4.2;
  }

  const playerBox = {
    x: player.x - player.width * 0.4,
    y: player.y - player.height * 0.36,
    width: player.width * 0.8,
    height: player.height * 0.72,
  };

  // Check collision with overheating glass anodes (damage player)
  if (player.invulnTimer <= 0) {
    const aPlayerBox = {
      x: player.x - player.width * 0.36,
      y: player.y - player.height * 0.36,
      width: player.width * 0.72,
      height: player.height * 0.72,
    };
    for (const a of anodes) {
      if (a.state !== "overheat") continue;
      const heatBox = { x: a.x - 6, y: a.y - 4, width: a.w + 12, height: a.h + 4 };
      if (intersects(aPlayerBox, heatBox)) {
        damagePlayer(a.x + a.w / 2, 1);
        if (state !== "playing") return;
        break;
      }
    }
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    const box = {
      x: obs.x + 3,
      y: obs.y + 3,
      width: obs.width - 6,
      height: obs.height - 6,
    };

    if (intersects(playerBox, box)) {
      createBurst(player.x, player.y, "#ff5c38", 22, 1.15);
      createBurst(player.x, player.y, "#ffd28a", 12, 0.9);
      endGame();
      return;
    }
    if (obs.y > DECK_Y + obs.height) {
      obstacles.splice(i, 1);
    }
  }

  // Check calibration target nodes across split lanes
  for (const t of targets) {
    t.pulse += delta * 4.5;
    if (!t.active) continue;
    const dx = player.x - t.x;
    const dy = player.y - t.y;
    if (dx * dx + dy * dy < (t.r + 22) ** 2) {
      t.active = false;
      score += 100;
      scoreElement.textContent = score;
      if (t.vessel === "alpha" || t.vessel === "both") {
        clepsydra.level = Math.min(100, clepsydra.level + 18);
        clepsydra.slosh = 1.0;
      }
      if (t.vessel === "beta" || t.vessel === "both") {
        clepsydraBeta.level = Math.min(100, clepsydraBeta.level + 18);
        clepsydraBeta.slosh = 1.0;
      }
      createBurst(t.x, t.y, "#6ff2e7", 18, 1.05);
      playCollectSound();

      if (targets.every((item) => !item.active)) {
        calibrationRounds += 1;
        score += 250;
        scoreElement.textContent = score;
        surgeBoost = 1.0;
        if (calibrationRounds >= 3) {
          winGame();
          return;
        }
        targets = createTargets();
        playPowerHum();
      }
    }
  }

  for (let i = cores.length - 1; i >= 0; i--) {
    const core = cores[i];
    if (coreIntersects(core)) {
      score += 25;
      ampoulesCollected += 1;
      surgeBoost = Math.min(1, surgeBoost + 0.75);
      clepsydra.level = Math.min(100, clepsydra.level + 22);
      clepsydra.slosh = 1.0;
      scoreElement.textContent = score;
      coresElement.textContent = ampoulesCollected;
      createBurst(core.x, core.y, "#ffd788", 16, 0.95);
      createBurst(core.x, core.y, "#fff8e1", 6, 0.7);
      playCollectSound();
      cores.splice(i, 1);
    } else if (core.y > DECK_Y + core.size) {
      cores.splice(i, 1);
    }
  }

  score = Math.max(score, Math.floor(elapsed * 10) + ampoulesCollected * 25);
  scoreElement.textContent = score;
}

// ---------- Vacuum-Tube & Tungsten Filament Rendering ----------

function drawTungstenVessel(vessel, isForeground = false) {
  const { x, top, bottom, w, coils, phase } = vessel;
  const h = bottom - top;
  const half = w / 2;
  const capH = isForeground ? 26 : Math.max(14, w * 0.34);
  const glassTop = top + capH;
  const glassBottom = bottom - capH;
  const glassH = glassBottom - glassTop;

  // Realistic subtle AC tungsten filament flicker + collectible surge boost
  const flicker =
    0.92 +
    0.05 * Math.sin(ambientTime * 5.2 + phase) +
    0.03 * Math.sin(ambientTime * 17.5 + phase * 2.3);
  const intensity = (vessel.intensity ?? 0.95) * flicker + surgeBoost * 0.32;
  const heatShift = Math.min(1, elapsed * 0.008 + surgeBoost * 0.45);
  const faultDim = faultFlash > 0 ? Math.max(0.38, 1 - faultFlash * 0.55) : 1;
  const glowPower = Math.min(1.35, intensity * faultDim);

  ctx.save();

  // 1. Volumetric warm amber ambient halo behind glass vessel
  const haloR = isForeground ? w * 3.1 : w * 2.8;
  const halo = ctx.createRadialGradient(x, glassTop + glassH * 0.5, w * 0.15, x, glassTop + glassH * 0.5, haloR);
  halo.addColorStop(0, `rgba(255, 178, 72, ${0.26 * glowPower})`);
  halo.addColorStop(0.35, `rgba(255, 118, 28, ${0.12 * glowPower})`);
  halo.addColorStop(0.7, `rgba(220, 78, 16, ${0.04 * glowPower})`);
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - haloR, glassTop - haloR * 0.5, haloR * 2, glassH + haloR);

  // 2. Glass cylinder dark smoky backing
  const bodyGrad = ctx.createLinearGradient(x - half, 0, x + half, 0);
  bodyGrad.addColorStop(0, "rgba(18, 14, 12, 0.88)");
  bodyGrad.addColorStop(0.18, `rgba(${Math.round(52 + 24 * glowPower)}, ${Math.round(32 + 12 * glowPower)}, 18, 0.68)`);
  bodyGrad.addColorStop(0.5, `rgba(${Math.round(84 + 34 * glowPower)}, ${Math.round(44 + 18 * glowPower)}, 16, 0.52)`);
  bodyGrad.addColorStop(0.82, `rgba(${Math.round(52 + 24 * glowPower)}, ${Math.round(32 + 12 * glowPower)}, 18, 0.68)`);
  bodyGrad.addColorStop(1, "rgba(14, 12, 12, 0.92)");
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(x - half, glassTop, w, glassH);

  // 3. Faint inner anode mesh cage & mica spacer disks
  ctx.strokeStyle = "rgba(180, 140, 100, 0.14)";
  ctx.lineWidth = 1;
  const rodOffset = half * 0.48;
  ctx.beginPath();
  ctx.moveTo(x - rodOffset, glassTop);
  ctx.lineTo(x - rodOffset, glassBottom);
  ctx.moveTo(x + rodOffset, glassTop);
  ctx.lineTo(x + rodOffset, glassBottom);
  ctx.stroke();

  // Horizontal mica/ceramic spacer rings inside glass
  const spacerCount = isForeground ? 3 : 2;
  for (let i = 1; i <= spacerCount; i++) {
    const sy = glassTop + (glassH * i) / (spacerCount + 1);
    ctx.fillStyle = "rgba(38, 32, 26, 0.62)";
    ctx.fillRect(x - half + 4, sy - 2, w - 8, 4);
    ctx.fillStyle = `rgba(255, 194, 104, ${0.28 * glowPower})`;
    ctx.fillRect(x - half + 5, sy - 2, w - 10, 1);
  }

  // 4. Inner soft orange filament chamber wash
  const innerWash = ctx.createRadialGradient(x, glassTop + glassH * 0.5, 2, x, glassTop + glassH * 0.5, glassH * 0.56);
  innerWash.addColorStop(0, `rgba(255, 224, 152, ${0.38 * glowPower})`);
  innerWash.addColorStop(0.45, `rgba(255, 136, 36, ${0.22 * glowPower})`);
  innerWash.addColorStop(1, "rgba(255, 80, 10, 0)");
  ctx.fillStyle = innerWash;
  ctx.fillRect(x - half, glassTop, w, glassH);

  // 5. Glowing coiled helical tungsten filament (3 layered passes: aura -> amber -> incandescent core)
  const coilSpanTop = glassTop + glassH * 0.08;
  const coilSpanH = glassH * 0.84;
  const amp = half * (isForeground ? 0.36 : 0.33);

  const traceHelix = (phaseOffset = 0, ampScale = 1) => {
    ctx.beginPath();
    const steps = coils * 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const py = coilSpanTop + t * coilSpanH;
      const px = x + Math.sin(t * coils * Math.PI * 2 + phaseOffset) * amp * ampScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  };

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Center vertical heater support stem
  ctx.strokeStyle = `rgba(255, 164, 62, ${0.35 * glowPower})`;
  ctx.lineWidth = isForeground ? 3.5 : 2.2;
  ctx.beginPath();
  ctx.moveTo(x, glassTop);
  ctx.lineTo(x, glassBottom);
  ctx.stroke();

  // Pass A: wide orange bloom
  ctx.strokeStyle = `rgba(255, ${Math.round(122 + 30 * heatShift)}, 24, ${0.36 * glowPower})`;
  ctx.lineWidth = isForeground ? 11 : 7;
  traceHelix(0, 1);
  ctx.stroke();
  if (isForeground) {
    traceHelix(Math.PI, 0.72);
    ctx.stroke();
  }

  // Pass B: bright incandescent tungsten amber
  ctx.strokeStyle = `rgba(255, ${Math.round(190 + 25 * heatShift)}, 88, ${0.88 * glowPower})`;
  ctx.lineWidth = isForeground ? 4.4 : 3.0;
  traceHelix(0, 1);
  ctx.stroke();
  if (isForeground) {
    traceHelix(Math.PI, 0.72);
    ctx.stroke();
  }

  // Pass C: white-hot filament core
  ctx.strokeStyle = `rgba(255, 249, 224, ${0.95 * glowPower})`;
  ctx.lineWidth = isForeground ? 1.8 : 1.3;
  traceHelix(0, 1);
  ctx.stroke();

  // Hot filament node glints at coil peaks
  for (let i = 0; i < coils; i++) {
    const t = (i + 0.25) / coils;
    const gy = coilSpanTop + t * coilSpanH;
    const gx = x + amp;
    ctx.fillStyle = `rgba(255, 248, 220, ${0.55 * glowPower})`;
    ctx.beginPath();
    ctx.arc(gx, gy, isForeground ? 2.2 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Subtle rising ionization sparks inside glass vessel
  const sparkCount = isForeground ? 6 : 3;
  for (let i = 0; i < sparkCount; i++) {
    const p = ((ambientTime * (0.28 + i * 0.06) + phase + i * 0.37) % 1);
    const sy = glassBottom - p * glassH;
    const sx = x + Math.sin(p * 12 + i + phase) * half * 0.42;
    ctx.fillStyle = `rgba(255, 228, 160, ${(1 - p) * 0.55 * glowPower})`;
    ctx.beginPath();
    ctx.arc(sx, sy, isForeground ? 1.6 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Borosilicate glass specular highlights & rim reflections
  // Left sharp window reflection
  const leftSpec = ctx.createLinearGradient(x - half + 4, 0, x - half + 11, 0);
  leftSpec.addColorStop(0, "rgba(255, 246, 232, 0.04)");
  leftSpec.addColorStop(0.45, "rgba(255, 246, 232, 0.28)");
  leftSpec.addColorStop(1, "rgba(255, 246, 232, 0.0)");
  ctx.fillStyle = leftSpec;
  ctx.fillRect(x - half + 4, glassTop + 2, isForeground ? 8 : 5, glassH - 4);

  // Faint secondary right cool-steel reflection
  ctx.fillStyle = "rgba(180, 210, 225, 0.1)";
  ctx.fillRect(x + half - (isForeground ? 9 : 6), glassTop + 4, isForeground ? 3.5 : 2.2, glassH - 8);

  // Vertical glass wall borders
  ctx.strokeStyle = "rgba(255, 228, 188, 0.24)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - half + 0.6, glassTop);
  ctx.lineTo(x - half + 0.6, glassBottom);
  ctx.moveTo(x + half - 0.6, glassTop);
  ctx.lineTo(x + half - 0.6, glassBottom);
  ctx.stroke();

  // Horizontal curved meniscus rings near caps
  ctx.strokeStyle = `rgba(255, 210, 148, ${0.32 * glowPower})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - half + 2, glassTop + 6);
  ctx.quadraticCurveTo(x, glassTop + 11, x + half - 2, glassTop + 6);
  ctx.moveTo(x - half + 2, glassBottom - 6);
  ctx.quadraticCurveTo(x, glassBottom - 11, x + half - 2, glassBottom - 6);
  ctx.stroke();

  // 8. Machined gunmetal & brass socket caps (top & bottom)
  drawVesselCap(x, top, w + 12, capH, true, isForeground);
  drawVesselCap(x, glassBottom, w + 12, capH, false, isForeground);

  // External brass clamping bands on foreground hero tubes
  if (isForeground) {
    const bandYs = [glassTop + glassH * 0.28, glassTop + glassH * 0.72];
    for (const by of bandYs) {
      const bandGrad = ctx.createLinearGradient(x - half - 7, 0, x + half + 7, 0);
      bandGrad.addColorStop(0, "#1c1712");
      bandGrad.addColorStop(0.28, "#8c6638");
      bandGrad.addColorStop(0.55, "#d8a862");
      bandGrad.addColorStop(0.82, "#6c4c26");
      bandGrad.addColorStop(1, "#18130f");
      ctx.fillStyle = bandGrad;
      ctx.fillRect(x - half - 7, by - 6, w + 14, 12);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x - half - 7, by + 5, w + 14, 2);
      drawRivets(ctx, x - half - 2, by, x + half + 2, 4, 1.4, "#e6be7d");
    }

    // Wall bracket arms linking side vessels into the chamber frame
    const bracketX = vessel.side < 0 ? 0 : WIDTH - 18;
    ctx.fillStyle = "#181a20";
    ctx.fillRect(bracketX, glassTop + glassH * 0.28 - 9, 18, 18);
    ctx.fillRect(bracketX, glassTop + glassH * 0.72 - 9, 18, 18);
  }

  ctx.restore();
}

function drawVesselCap(x, y, w, h, isTop, isForeground) {
  const half = w / 2;
  const grad = ctx.createLinearGradient(x - half, 0, x + half, 0);
  grad.addColorStop(0, "#0f1014");
  grad.addColorStop(0.2, "#2e2822");
  grad.addColorStop(0.45, "#463727");
  grad.addColorStop(0.7, "#282624");
  grad.addColorStop(1, "#0b0c0e");
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, x - half, y, w, h, isForeground ? 4 : 3);
  ctx.fill();

  // Brass lip ring facing the glowing glass
  const lipY = isTop ? y + h - 5 : y;
  const brass = ctx.createLinearGradient(x - half, 0, x + half, 0);
  brass.addColorStop(0, "#3b2916");
  brass.addColorStop(0.32, "#c8954c");
  brass.addColorStop(0.55, "#f0c780");
  brass.addColorStop(0.8, "#8c622c");
  brass.addColorStop(1, "#2a1c0e");
  ctx.fillStyle = brass;
  ctx.fillRect(x - half - 2, lipY, w + 4, 5);

  // Cooling fin grooves
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  const finY = isTop ? y + 5 : y + 9;
  ctx.fillRect(x - half + 4, finY, w - 8, 2);
  if (isForeground) {
    ctx.fillRect(x - half + 4, finY + 6, w - 8, 2);
  }

  drawRivets(ctx, x - half + 8, isTop ? y + h - 10 : y + 10, x + half - 8, isForeground ? 4 : 3, 1.3, "#cfa060");
}

function drawVolumetricLightShafts() {
  const glow = 0.065 + surgeBoost * 0.04;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const sources = [318, 480, 642];
  for (const sx of sources) {
    const spreadTop = sx === 480 ? 52 : 34;
    const spreadBottom = sx === 480 ? 185 : 130;
    const grad = ctx.createLinearGradient(0, 48, 0, DECK_Y);
    grad.addColorStop(0, `rgba(255, 190, 96, ${glow * 1.15})`);
    grad.addColorStop(0.55, `rgba(255, 132, 42, ${glow * 0.45})`);
    grad.addColorStop(1, "rgba(255, 100, 20, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - spreadTop, 48);
    ctx.lineTo(sx + spreadTop, 48);
    ctx.lineTo(sx + spreadBottom, DECK_Y);
    ctx.lineTo(sx - spreadBottom, DECK_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawElectricArc(arc) {
  if (!arc) return;
  const alpha = Math.max(0, arc.life / arc.maxLife);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = arc.color;
  ctx.globalAlpha = alpha * 0.85;
  ctx.shadowColor = arc.color;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 1.6;

  ctx.beginPath();
  const segments = 7;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let px = arc.x1 + (arc.x2 - arc.x1) * t;
    let py = arc.y1 + (arc.y2 - arc.y1) * t;
    if (i > 0 && i < segments) {
      px += (Math.sin(ambientTime * 60 + i * 3.7 + arc.seed) * 9);
      py += (Math.cos(ambientTime * 54 + i * 2.9 + arc.seed) * 9);
    }
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = "#ffffff";
  ctx.globalAlpha = alpha * 0.7;
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();
}

// ---------- Metallic Lower Platform & Service Decks ----------

function drawSideServicePlatforms() {
  // Left & Right low decorative metallic service platforms flanking the lower arena
  drawMezzanine(ctx, 72, 356, 98, 12, true, 16);
  drawMezzanine(ctx, WIDTH - 170, 356, 98, 12, true, 16);

  // Small glowing indicator vacuum bulbs perched on the service platforms
  for (const bulb of sideBulbs) {
    const pulse = 0.8 + 0.2 * Math.sin(ambientTime * 3.6 + bulb.phase);
    ctx.save();
    ctx.fillStyle = "#2b2520";
    ctx.fillRect(bulb.x - 4, bulb.y + 8, 8, 6);
    const glow = ctx.createRadialGradient(bulb.x, bulb.y + 2, 1, bulb.x, bulb.y + 2, 18);
    glow.addColorStop(0, `rgba(255, 212, 124, ${0.48 * pulse})`);
    glow.addColorStop(1, "rgba(255, 130, 30, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bulb.x, bulb.y + 2, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 232, 174, ${0.9 * pulse})`;
    drawRoundedRect(ctx, bulb.x - 3.5, bulb.y - 5, 7, 13, 3.5);
    ctx.fill();
    ctx.restore();
  }
}

function drawLowerMetallicDeck() {
  const deckH = HEIGHT - DECK_Y;

  // Heavy steel deck base
  const slab = ctx.createLinearGradient(0, DECK_Y, 0, HEIGHT);
  slab.addColorStop(0, "#3a352f");
  slab.addColorStop(0.14, "#24272e");
  slab.addColorStop(0.32, "#191c22");
  slab.addColorStop(0.7, "#111318");
  slab.addColorStop(1, "#090a0d");
  ctx.fillStyle = slab;
  ctx.fillRect(0, DECK_Y, WIDTH, deckH);

  // Subtle floor reflections under each background vacuum tube
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const v of backVessels) {
    const rGrad = ctx.createRadialGradient(v.x, DECK_Y + 4, 4, v.x, DECK_Y + 6, v.w * 2.1);
    rGrad.addColorStop(0, `rgba(255, 178, 76, ${0.22 + surgeBoost * 0.12})`);
    rGrad.addColorStop(1, "rgba(255, 110, 20, 0)");
    ctx.fillStyle = rGrad;
    ctx.fillRect(v.x - v.w * 2.2, DECK_Y, v.w * 4.4, 24);
  }
  // Reflection directly beneath flanking side vessels
  for (const sv of sideVessels) {
    const rGrad = ctx.createRadialGradient(sv.x, DECK_Y + 4, 4, sv.x, DECK_Y + 6, 90);
    rGrad.addColorStop(0, `rgba(255, 168, 62, ${0.32 + surgeBoost * 0.12})`);
    rGrad.addColorStop(1, "rgba(255, 110, 20, 0)");
    ctx.fillStyle = rGrad;
    ctx.fillRect(sv.x - 90, DECK_Y, 180, 28);
  }
  // Cool teal repulsor reflection pool beneath the player rig
  const pPool = ctx.createRadialGradient(player.x, DECK_Y + 3, 2, player.x, DECK_Y + 4, 62);
  pPool.addColorStop(0, "rgba(92, 225, 214, 0.36)");
  pPool.addColorStop(0.55, "rgba(92, 225, 214, 0.1)");
  pPool.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = pPool;
  ctx.fillRect(player.x - 64, DECK_Y, 128, 22);
  ctx.restore();

  // Sharp brushed steel top edge highlight
  ctx.fillStyle = "rgba(255, 212, 148, 0.38)";
  ctx.fillRect(0, DECK_Y, WIDTH, 1.8);

  // Recessed magnetic guide rail track for the player rig
  ctx.fillStyle = "#0b0d10";
  ctx.fillRect(ARENA_LEFT - 12, DECK_Y + 8, ARENA_RIGHT - ARENA_LEFT + 24, 7);
  ctx.fillStyle = "rgba(255, 157, 59, 0.25)";
  ctx.fillRect(ARENA_LEFT - 10, DECK_Y + 11, ARENA_RIGHT - ARENA_LEFT + 20, 1.5);

  // Moving rail pulse indicator ticks flanking player position
  const railGrad = ctx.createLinearGradient(player.x - 75, 0, player.x + 75, 0);
  railGrad.addColorStop(0, "rgba(92, 225, 214, 0)");
  railGrad.addColorStop(0.5, "rgba(92, 225, 214, 0.85)");
  railGrad.addColorStop(1, "rgba(92, 225, 214, 0)");
  ctx.fillStyle = railGrad;
  ctx.fillRect(player.x - 75, DECK_Y + 10, 150, 3);

  // Perforated diamond grate fascia strip
  const grateY = DECK_Y + 21;
  ctx.fillStyle = "#101216";
  ctx.fillRect(0, grateY, WIDTH, 20);
  ctx.fillStyle = "rgba(255, 198, 128, 0.08)";
  for (let gx = 6; gx < WIDTH; gx += 16) {
    ctx.fillRect(gx, grateY + 4, 9, 4);
    ctx.fillRect(gx + 4, grateY + 11, 9, 4);
  }

  // Subtle plate seams & brass rivets along lower girder
  ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
  ctx.lineWidth = 1.5;
  for (let sx = 96; sx < WIDTH; sx += 96) {
    ctx.beginPath();
    ctx.moveTo(sx, DECK_Y);
    ctx.lineTo(sx, HEIGHT);
    ctx.stroke();
  }
  drawRivets(ctx, 20, DECK_Y + 48, WIDTH - 20, 26, 1.6, "#756046");

  // Amber/dark industrial caution chevron plates at the arena ends
  const drawChevrons = (cx, cw) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, grateY + 1, cw, 18);
    ctx.clip();
    ctx.fillStyle = "#b57428";
    for (let x = cx - 20; x < cx + cw + 20; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, grateY + 19);
      ctx.lineTo(x + 8, grateY + 1);
      ctx.lineTo(x + 15, grateY + 1);
      ctx.lineTo(x + 7, grateY + 19);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawChevrons(14, 58);
  drawChevrons(WIDTH - 72, 58);

  // Lower girder diagonal bracing under the grate
  ctx.strokeStyle = "#1d2026";
  ctx.lineWidth = 4;
  for (let bx = 84; bx < WIDTH - 84; bx += 72) {
    ctx.beginPath();
    ctx.moveTo(bx, HEIGHT);
    ctx.lineTo(bx + 36, DECK_Y + 42);
    ctx.lineTo(bx + 72, HEIGHT);
    ctx.stroke();
  }
}

// ---------- Entities: Arc Collector Rig, Discharge Cells, Filament Ampoules ----------

function drawLimb(x1, y1, x2, y2, thickness, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawPlayer() {
  const t = state === "playing" ? player.animTime : ambientTime;
  const anim = state === "playing" ? player.animState : "idle";

  let bobY = 0;
  let torsoLean = 0;
  let leftLegAngle = 0;
  let rightLegAngle = 0;
  let leftKnee = 0;
  let rightKnee = 0;
  let leftArmAngle = 0;
  let rightArmAngle = 0;
  let leftElbow = -0.25;
  let rightElbow = -0.25;
  let headTilt = 0;

  if (anim === "idle") {
    const breath = Math.sin(t * 2.8);
    bobY = breath * 1.6;
    torsoLean = 0.03;
    leftLegAngle = -0.06;
    rightLegAngle = 0.08;
    leftKnee = 0.06;
    rightKnee = 0.06;
    leftArmAngle = 0.12 + breath * 0.05;
    rightArmAngle = -0.14 - breath * 0.05;
    leftElbow = -0.2;
    rightElbow = -0.25;
    headTilt = breath * 0.03;
  } else if (anim === "walking") {
    const phase = t * 11.5;
    const stride = Math.sin(phase);
    bobY = -Math.abs(Math.cos(phase)) * 3.8;
    torsoLean = 0.14;
    leftLegAngle = stride * 0.62;
    rightLegAngle = -stride * 0.62;
    leftKnee = Math.max(0.05, -Math.cos(phase) * 0.55);
    rightKnee = Math.max(0.05, Math.cos(phase) * 0.55);
    leftArmAngle = -stride * 0.58;
    rightArmAngle = stride * 0.58;
    leftElbow = -0.45 - Math.max(0, -stride) * 0.35;
    rightElbow = -0.45 - Math.max(0, stride) * 0.35;
    headTilt = 0.05;
  } else if (anim === "jumping") {
    bobY = -2;
    torsoLean = 0.18;
    leftLegAngle = 0.55;
    rightLegAngle = -0.42;
    leftKnee = 0.72;
    rightKnee = 0.25;
    leftArmAngle = -1.25;
    rightArmAngle = -0.65;
    leftElbow = -0.35;
    rightElbow = -0.5;
    headTilt = -0.18;
  } else if (anim === "falling") {
    const flutter = Math.sin(t * 14) * 0.1;
    bobY = 1;
    torsoLean = -0.12;
    leftLegAngle = 0.32 + flutter * 0.4;
    rightLegAngle = -0.38 - flutter * 0.4;
    leftKnee = 0.42;
    rightKnee = 0.52;
    leftArmAngle = -1.55 + flutter;
    rightArmAngle = 1.15 - flutter;
    leftElbow = -0.45;
    rightElbow = -0.35;
    headTilt = 0.16;
  }

  ctx.save();
  // Anchor transform at the character's feet so squash/stretch stays grounded
  ctx.translate(player.x, player.y + player.feetOffset);
  ctx.scale(player.facing * player.squashX, player.squashY);
  ctx.translate(0, -player.feetOffset + bobY);

  // Subtle boot thruster glow while airborne
  if (!player.grounded && state === "playing") {
    const jet = ctx.createRadialGradient(0, 26, 2, 0, 28, anim === "jumping" ? 20 : 12);
    jet.addColorStop(0, "rgba(111, 242, 231, 0.85)");
    jet.addColorStop(1, "rgba(92, 225, 214, 0)");
    ctx.fillStyle = jet;
    ctx.beginPath();
    ctx.ellipse(0, 28, anim === "jumping" ? 14 : 9, anim === "jumping" ? 10 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawLeg = (hipX, hipY, thighAngle, kneeBend, suitColor, bootColor) => {
    const thighLen = 12;
    const shinLen = 12;
    const kneeX = hipX + Math.sin(thighAngle) * thighLen;
    const kneeY = hipY + Math.cos(thighAngle) * thighLen;
    const shinAngle = thighAngle - kneeBend;
    const footX = kneeX + Math.sin(shinAngle) * shinLen;
    const footY = kneeY + Math.cos(shinAngle) * shinLen;

    drawLimb(hipX, hipY, kneeX, kneeY, 6.5, suitColor);
    drawLimb(kneeX, kneeY, footX, footY, 5.8, suitColor);

    // Armored metallic boot
    ctx.fillStyle = bootColor;
    drawRoundedRect(ctx, footX - 4, footY - 2, 10, 5.5, 2);
    ctx.fill();
    ctx.fillStyle = "#c9944c";
    ctx.fillRect(footX - 3, footY + 2, 8, 1.5);
  };

  const drawArm = (shX, shY, upperAngle, elbowBend, suitColor) => {
    const upperLen = 10;
    const foreLen = 9;
    const elX = shX + Math.sin(upperAngle) * upperLen;
    const elY = shY + Math.cos(upperAngle) * upperLen;
    const foreAngle = upperAngle - elbowBend;
    const handX = elX + Math.sin(foreAngle) * foreLen;
    const handY = elY + Math.cos(foreAngle) * foreLen;

    drawLimb(shX, shY, elX, elY, 5.4, suitColor);
    drawLimb(elX, elY, handX, handY, 4.8, suitColor);

    // Brass glove cuff
    ctx.fillStyle = "#c9944c";
    ctx.beginPath();
    ctx.arc(handX, handY, 3, 0, Math.PI * 2);
    ctx.fill();
  };

  // Back leg & back arm (slightly darker for 2D depth)
  drawLeg(-2, 4, rightLegAngle, rightKnee, "#1f242c", "#14181e");
  drawArm(-2, -11, rightArmAngle, rightElbow, "#222730");

  // Torso group (rotates slightly with lean)
  ctx.save();
  ctx.translate(0, 4);
  ctx.rotate(torsoLean);

  // Backpack vacuum-tube vial (warm glowing filament on back)
  ctx.fillStyle = "#26211c";
  drawRoundedRect(ctx, -12, -18, 7, 16, 2);
  ctx.fill();
  const packGlow = 0.78 + 0.22 * Math.sin(ambientTime * 5.2);
  ctx.fillStyle = `rgba(255, 198, 92, ${0.9 * packGlow})`;
  drawRoundedRect(ctx, -10.5, -16, 4, 12, 1.5);
  ctx.fill();
  ctx.fillStyle = "#c9944c";
  ctx.fillRect(-12, -18, 7, 2.5);
  ctx.fillRect(-12, -4, 7, 2.5);

  // Brushed gunmetal torso armor
  const torsoGrad = ctx.createLinearGradient(-7, -18, 8, 2);
  torsoGrad.addColorStop(0, "#414854");
  torsoGrad.addColorStop(0.55, "#282e37");
  torsoGrad.addColorStop(1, "#161a20");
  ctx.fillStyle = torsoGrad;
  drawRoundedRect(ctx, -7, -18, 14, 19, 4);
  ctx.fill();

  // Brass chest harness & glowing teal status core
  ctx.fillStyle = "#c9944c";
  ctx.fillRect(-7, -6, 14, 2.5);
  ctx.fillStyle = "#5ce1d6";
  ctx.beginPath();
  ctx.arc(2.5, -11, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Helmet & glowing cool-teal glass visor
  ctx.save();
  ctx.translate(1, -24);
  ctx.rotate(headTilt);

  // Small brass antenna on helmet
  ctx.strokeStyle = "#c9944c";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(-6, -12);
  ctx.stroke();
  ctx.fillStyle = "#6ff2e7";
  ctx.beginPath();
  ctx.arc(-6, -12.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Helmet dome
  const helmGrad = ctx.createRadialGradient(-2, -3, 1, 0, 0, 9);
  helmGrad.addColorStop(0, "#505866");
  helmGrad.addColorStop(1, "#1d222a");
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();

  // Visor glass
  ctx.save();
  ctx.shadowColor = "#5ce1d6";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#5ce1d6";
  drawRoundedRect(ctx, 0.5, -3.5, 7.5, 6.2, 2.5);
  ctx.fill();
  ctx.fillStyle = "#e2fffd";
  ctx.fillRect(2, -2.2, 3.8, 1.6);
  ctx.restore();

  ctx.restore();
  ctx.restore();

  // Front leg & front arm
  drawLeg(2, 4, leftLegAngle, leftKnee, "#323945", "#1c2129");
  drawArm(2, -11, leftArmAngle, leftElbow, "#39414f");

  ctx.restore();
}

function drawObstacles() {
  for (const obs of obstacles) {
    const cx = obs.x + obs.width / 2;
    const cy = obs.y + obs.height / 2;
    const half = obs.width / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(obs.rotation);

    // Menacing crimson-orange instability aura
    const aura = ctx.createRadialGradient(0, 0, half * 0.2, 0, 0, half * 1.45);
    aura.addColorStop(0, "rgba(255, 72, 42, 0.38)");
    aura.addColorStop(1, "rgba(255, 32, 18, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, half * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Heavy dark steel canister housing
    const body = ctx.createLinearGradient(-half, -half, half, half);
    body.addColorStop(0, "#3b2321");
    body.addColorStop(0.5, "#1f1516");
    body.addColorStop(1, "#120c0d");
    ctx.fillStyle = body;
    drawRoundedRect(ctx, -half, -half, obs.width, obs.height, 6);
    ctx.fill();

    ctx.strokeStyle = "#ff5b3b";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing ruptured inner filament core
    const pulse = 0.8 + 0.2 * Math.sin(obs.arcPhase);
    ctx.fillStyle = `rgba(255, 86, 48, ${0.9 * pulse})`;
    drawRoundedRect(ctx, -half * 0.56, -half * 0.56, obs.width * 0.56, obs.height * 0.56, 3);
    ctx.fill();

    ctx.strokeStyle = "#fff0d6";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-half * 0.4, -half * 0.2);
    ctx.lineTo(-half * 0.08, half * 0.14);
    ctx.lineTo(half * 0.12, -half * 0.22);
    ctx.lineTo(half * 0.38, half * 0.18);
    ctx.stroke();

    // Steel protective diagonal cage bars
    ctx.strokeStyle = "#2b1d1c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-half + 4, -half + 4);
    ctx.lineTo(half - 4, half - 4);
    ctx.moveTo(half - 4, -half + 4);
    ctx.lineTo(-half + 4, half - 4);
    ctx.stroke();

    // Corner rivets
    const rOff = half - 5;
    ctx.fillStyle = "#b87c4b";
    for (const rx of [-rOff, rOff]) {
      for (const ry of [-rOff, rOff]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

function drawCores() {
  for (const core of cores) {
    const pulse = 1 + Math.sin(core.phase) * 0.1;
    const sway = Math.sin(core.phase * 0.6) * 0.12;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.rotate(sway);
    ctx.scale(pulse, pulse);

    // Bright golden vacuum halo
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
    halo.addColorStop(0, "rgba(255, 240, 180, 0.85)");
    halo.addColorStop(0.4, "rgba(255, 178, 56, 0.34)");
    halo.addColorStop(1, "rgba(255, 120, 20, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    // Brass screw collar at base of ampoule
    ctx.fillStyle = "#c9944c";
    ctx.fillRect(-5, 7, 10, 6);
    ctx.fillStyle = "#f2cc85";
    ctx.fillRect(-5, 7, 10, 1.8);

    // Borosilicate miniature glass capsule
    const bulbGrad = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11);
    bulbGrad.addColorStop(0, "rgba(255, 250, 224, 0.92)");
    bulbGrad.addColorStop(0.55, "rgba(255, 198, 92, 0.62)");
    bulbGrad.addColorStop(1, "rgba(255, 140, 32, 0.25)");
    ctx.fillStyle = bulbGrad;
    ctx.beginPath();
    ctx.ellipse(0, -1, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 244, 210, 0.78)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Tiny glowing white-hot tungsten filament loop inside ampoule
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, 6);
    ctx.lineTo(-3, -3);
    ctx.lineTo(-1, -6);
    ctx.lineTo(1, -2);
    ctx.lineTo(3, -5);
    ctx.lineTo(3, 6);
    ctx.stroke();

    // Glass specular glint
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(-4, -5, 1.6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawMotes() {
  for (const mote of motes) {
    const mx = mote.x + Math.sin(mote.driftPhase) * mote.driftAmp;
    ctx.fillStyle = `rgba(255, 214, 148, ${mote.alpha * (0.75 + surgeBoost * 0.4)})`;
    ctx.beginPath();
    ctx.arc(mx, mote.y, mote.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles() {
  for (const e of embers) {
    ctx.globalAlpha = Math.max(0, e.life / e.maxLife);
    ctx.fillStyle = e.color;
    ctx.fillRect(e.x, e.y, e.size, e.size);
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawVignetteAndFlash() {
  const vig = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.46,
    WIDTH * 0.24,
    WIDTH / 2,
    HEIGHT * 0.5,
    WIDTH * 0.68
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(4, 4, 6, 0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (surgeBoost > 0.01) {
    ctx.fillStyle = `rgba(255, 196, 98, ${surgeBoost * 0.06})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  if (faultFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 58, 32, ${faultFlash * 0.24})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function drawPlatforms() {
  for (const p of platforms) {
    ctx.save();
    if (p.type === "solid") {
      // Drop shadow beneath solid steel platform
      const sh = ctx.createLinearGradient(0, p.y + p.h, 0, p.y + p.h + 18);
      sh.addColorStop(0, "rgba(0, 0, 0, 0.52)");
      sh.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = sh;
      ctx.fillRect(p.x, p.y + p.h, p.w, 18);

      // Brushed gunmetal slab
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, "#3b3833");
      grad.addColorStop(0.35, "#23272f");
      grad.addColorStop(1, "#12151a");
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 3);
      ctx.fill();

      // Warm metallic top rim highlight
      ctx.fillStyle = "rgba(255, 206, 138, 0.48)";
      ctx.fillRect(p.x + 2, p.y, p.w - 4, 2);

      // Brass end-caps & rivets
      ctx.fillStyle = "#b88644";
      ctx.fillRect(p.x, p.y, 6, p.h);
      ctx.fillRect(p.x + p.w - 6, p.y, 6, p.h);
      drawRivets(ctx, p.x + 16, p.y + p.h * 0.55, p.x + p.w - 16, Math.max(3, Math.floor(p.w / 36)), 1.4, "#c9944c");
    } else if (p.type === "moving") {
      // Horizontal steel guide rail spanning travel range
      const railY = p.y + p.h * 0.5;
      const railLeft = p.minX;
      const railRight = p.maxX + p.w;
      ctx.fillStyle = "rgba(18, 22, 28, 0.85)";
      ctx.fillRect(railLeft, railY - 2.5, railRight - railLeft, 5);
      ctx.fillStyle = "rgba(92, 225, 214, 0.28)";
      ctx.fillRect(railLeft + 4, railY - 0.75, railRight - railLeft - 8, 1.5);
      // Brass end-stops
      ctx.fillStyle = "#a8793b";
      ctx.fillRect(railLeft - 3, railY - 5, 4, 10);
      ctx.fillRect(railRight - 1, railY - 5, 4, 10);

      // Subtle teal repulsor glow underneath moving shuttle
      ctx.fillStyle = "rgba(92, 225, 214, 0.16)";
      ctx.fillRect(p.x + 4, p.y + p.h, p.w - 8, 10);

      // Motorized steel shuttle body
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, "#3a4550");
      grad.addColorStop(0.4, "#1f2730");
      grad.addColorStop(1, "#10141a");
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, p.x, p.y, p.w, p.h, 3);
      ctx.fill();

      // Cool teal top strip highlight
      ctx.fillStyle = "rgba(111, 242, 231, 0.72)";
      ctx.fillRect(p.x + 4, p.y, p.w - 8, 2);

      // Direction indicator chevrons
      ctx.fillStyle = "rgba(111, 242, 231, 0.65)";
      const midY = p.y + p.h * 0.55;
      const cx = p.x + p.w * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx + p.dir * 7, midY);
      ctx.lineTo(cx - p.dir * 3, midY - 3.2);
      ctx.lineTo(cx - p.dir * 3, midY + 3.2);
      ctx.closePath();
      ctx.fill();

      // Brass clamp caps
      ctx.fillStyle = "#c9944c";
      ctx.fillRect(p.x, p.y, 6, p.h);
      ctx.fillRect(p.x + p.w - 6, p.y, 6, p.h);
    } else if (p.state === "broken") {
      // Faint recharging wireframe ghost
      const progress = Math.max(0, Math.min(1, 1 - p.respawnTimer / 2.8));
      ctx.strokeStyle = `rgba(92, 225, 214, ${0.18 + progress * 0.32})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
      ctx.setLineDash([]);
    } else {
      const px = p.x + (p.shakeX || 0);
      const isShaking = p.state === "shaking";
      const warningPulse = isShaking ? 0.65 + 0.35 * Math.sin(ambientTime * 36) : 0;

      // Ambient glow under temporary condenser platform
      ctx.fillStyle = isShaking
        ? `rgba(255, 92, 52, ${0.24 * warningPulse})`
        : "rgba(255, 178, 72, 0.16)";
      ctx.fillRect(px - 4, p.y + p.h, p.w + 8, 12);

      // Glass/energy condenser bar
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      if (isShaking) {
        grad.addColorStop(0, `rgba(255, 180, 120, ${0.95 * warningPulse})`);
        grad.addColorStop(1, "rgba(180, 48, 28, 0.85)");
      } else {
        grad.addColorStop(0, "rgba(255, 216, 140, 0.88)");
        grad.addColorStop(0.5, "rgba(220, 134, 42, 0.72)");
        grad.addColorStop(1, "rgba(92, 52, 18, 0.82)");
      }
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, px, p.y, p.w, p.h, 3);
      ctx.fill();

      // Diagonal hazard lattice
      ctx.strokeStyle = isShaking ? "rgba(255, 240, 210, 0.65)" : "rgba(255, 242, 204, 0.32)";
      ctx.lineWidth = 1;
      for (let lx = px + 10; lx < px + p.w - 8; lx += 16) {
        ctx.beginPath();
        ctx.moveTo(lx, p.y + 1);
        ctx.lineTo(lx + 8, p.y + p.h - 1);
        ctx.stroke();
      }

      // Outer steel clamp brackets
      ctx.fillStyle = "#2b2520";
      ctx.fillRect(px, p.y - 1, 7, p.h + 2);
      ctx.fillRect(px + p.w - 7, p.y - 1, 7, p.h + 2);
    }
    ctx.restore();
  }
}

function drawClepsydra(vessel = clepsydra) {
  const cx = vessel.x;
  const top = vessel.y;
  const w = 30;
  const h = 112;
  const half = w / 2;
  const fillFrac = Math.max(0, Math.min(1, vessel.displayLevel / 100));
  const isLow = fillFrac < 0.25;
  const pulse = 0.82 + 0.18 * Math.sin(ambientTime * (isLow ? 9 : 3.4));
  const liquidTop = top + (1 - fillFrac) * h;

  ctx.save();

  // Soft outer tungsten aura radiating from the water clock
  const aura = ctx.createRadialGradient(cx, liquidTop + (top + h - liquidTop) * 0.5, 4, cx, top + h * 0.5, 58);
  aura.addColorStop(0, isLow ? `rgba(255, 79, 51, ${0.26 * pulse})` : `rgba(255, 178, 72, ${0.22 * pulse})`);
  aura.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aura;
  ctx.fillRect(cx - 60, top - 16, 120, h + 32);

  // Smoky borosilicate glass tube interior
  ctx.fillStyle = "rgba(12, 13, 16, 0.84)";
  drawRoundedRect(ctx, cx - half, top, w, h, 4);
  ctx.fill();

  // Clip animated tungsten liquid & bubbles inside the glass vessel
  ctx.save();
  drawRoundedRect(ctx, cx - half + 2, top + 2, w - 4, h - 4, 3);
  ctx.clip();

  // Falling droplets from top brass nozzle into the water surface
  ctx.fillStyle = isLow ? "#ff7d66" : "#ffd88a";
  for (const d of vessel.droplets) {
    ctx.beginPath();
    ctx.ellipse(cx, top + 6 + d.y, 2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sloshing glowing liquid body
  if (fillFrac > 0.01) {
    const waveAmp = 1.6 + vessel.slosh * 2.8;
    const liqGrad = ctx.createLinearGradient(0, liquidTop, 0, top + h);
    if (isLow) {
      liqGrad.addColorStop(0, "#ffb899");
      liqGrad.addColorStop(0.25, "#ff4f33");
      liqGrad.addColorStop(1, "#6b1710");
    } else {
      liqGrad.addColorStop(0, "#fff2c6");
      liqGrad.addColorStop(0.22, "#ffaa3b");
      liqGrad.addColorStop(1, "#9a3f0c");
    }
    ctx.fillStyle = liqGrad;
    ctx.beginPath();
    ctx.moveTo(cx - half, top + h);
    for (let lx = -half; lx <= half; lx += 3) {
      const wave = Math.sin(ambientTime * 6.5 + lx * 0.22) * waveAmp;
      ctx.lineTo(cx + lx, liquidTop + wave);
    }
    ctx.lineTo(cx + half, top + h);
    ctx.closePath();
    ctx.fill();

    // Rising micro-bubbles
    ctx.fillStyle = "rgba(255, 250, 228, 0.55)";
    for (const b of vessel.bubbles) {
      const by = top + h - b.y * (fillFrac * h);
      const bx = cx - half + 5 + b.x * (w - 10);
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Target marker lines with right-side labels (25%, 50%, 75% OPT, 90% MAX)
  const markers = [
    { pct: 0.25, label: "25", color: "rgba(255, 108, 78, 0.85)" },
    { pct: 0.5, label: "50", color: "rgba(255, 222, 168, 0.5)" },
    { pct: 0.75, label: "OPT", color: "#6ff2e7", isTarget: true },
    { pct: 0.9, label: "90", color: "rgba(255, 248, 220, 0.7)" },
  ];
  ctx.font = "700 8px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  for (const m of markers) {
    const ty = top + (1 - m.pct) * h;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = m.isTarget ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(cx - half + 2, ty);
    ctx.lineTo(cx + half + (m.isTarget ? 4 : -2), ty);
    ctx.stroke();

    ctx.fillStyle = m.color;
    ctx.fillText(m.label, cx + half + 6, ty + 2.8);
  }

  // Target-hit visual feedback pulse ring when entering OPTIMAL / SURGE
  if (vessel.targetFlash > 0.02) {
    const f = vessel.targetFlash;
    ctx.strokeStyle = vessel.lastZone === "optimal"
      ? `rgba(111, 242, 231, ${f * 0.85})`
      : `rgba(255, 238, 178, ${f * 0.85})`;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cx - half - 5 * (1 - f), top - 5 * (1 - f), w + 10 * (1 - f), h + 10 * (1 - f), 6);
    ctx.stroke();
  }

  // Left vertical glass specular highlight
  ctx.fillStyle = "rgba(255, 250, 240, 0.26)";
  ctx.fillRect(cx - half + 4, top + 4, 3, h - 8);

  // Outer glass edge rim
  ctx.strokeStyle = "rgba(255, 228, 188, 0.36)";
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, cx - half, top, w, h, 4);
  ctx.stroke();

  // Top & bottom brass collars + valve cap
  ctx.fillStyle = "#b88644";
  ctx.fillRect(cx - half - 3, top - 6, w + 6, 8);
  ctx.fillRect(cx - half - 3, top + h - 2, w + 6, 8);
  ctx.fillStyle = "#f0c780";
  ctx.fillRect(cx - half - 3, top + 1, w + 6, 1.5);
  ctx.fillRect(cx - half - 3, top + h - 2, w + 6, 1.5);

  // Live percentage, flow arrow & zone status beneath vessel
  ctx.font = "700 10px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  const zoneColor = vessel.lastZone === "low" ? "#ff826c" : vessel.lastZone === "optimal" ? "#6ff2e7" : vessel.lastZone === "surge" ? "#fff2c6" : "#ffe3b0";
  ctx.fillStyle = zoneColor;
  const arrow = vessel.flowDir > 0 ? "▲" : "▼";
  ctx.fillText(`${vessel.id} ${Math.round(vessel.displayLevel)}% ${arrow}`, cx, top + h + 20);
  ctx.font = "700 8px 'Segoe UI', sans-serif";
  ctx.fillText(vessel.lastZone.toUpperCase(), cx, top + h + 31);

  ctx.restore();
}

function drawTargets() {
  for (const t of targets) {
    ctx.save();
    ctx.translate(t.x, t.y);
    const s = t.active ? 1 + Math.sin(t.pulse) * 0.08 : 0.85;
    ctx.scale(s, s);

    // Outer glow halo
    if (t.active) {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, t.r * 2);
      glow.addColorStop(0, "rgba(111, 242, 231, 0.55)");
      glow.addColorStop(1, "rgba(111, 242, 231, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ring housing
    ctx.fillStyle = t.active ? "rgba(14, 30, 32, 0.88)" : "rgba(16, 18, 22, 0.55)";
    ctx.beginPath();
    ctx.arc(0, 0, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.active ? "#6ff2e7" : "rgba(160, 175, 185, 0.35)";
    ctx.lineWidth = t.active ? 2 : 1.2;
    ctx.stroke();

    // Label
    ctx.font = "800 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = t.active ? "#e2fffd" : "rgba(160, 175, 185, 0.45)";
    ctx.fillText(t.active ? t.label : "✓", 0, 0.5);

    ctx.restore();
  }
}

function drawGates() {
  for (const g of gates) {
    const isOpen = g.state === "open";
    const slideH = g.h * (1 - g.openAmount);
    const cx = g.x + g.w / 2;

    ctx.save();

    // Upper brass gate housing
    ctx.fillStyle = "#26211c";
    drawRoundedRect(ctx, g.x - 5, g.y - 18, g.w + 10, 20, 3);
    ctx.fill();
    ctx.fillStyle = "#c9944c";
    ctx.fillRect(g.x - 5, g.y - 2, g.w + 10, 3);

    // Required water-level target placard above gate
    ctx.font = "700 9px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = isOpen ? "#6ff2e7" : "#ffd38a";
    ctx.fillText(`${g.targetPct}%`, cx, g.y - 6);

    // Retractable vertical metallic blast gate leaf
    if (slideH > 2) {
      const grad = ctx.createLinearGradient(g.x, 0, g.x + g.w, 0);
      grad.addColorStop(0, "#14181e");
      grad.addColorStop(0.5, isOpen ? "#2a4444" : "#3a2520");
      grad.addColorStop(1, "#12151a");
      ctx.fillStyle = grad;
      ctx.fillRect(g.x, g.y, g.w, slideH);

      // Glowing lock / status strip down center of gate
      ctx.fillStyle = isOpen ? "#6ff2e7" : "#ff6a3d";
      ctx.fillRect(cx - 2, g.y + 4, 4, Math.max(0, slideH - 8));

      // Horizontal steel hazard ribs
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      for (let ry = g.y + 12; ry < g.y + slideH - 4; ry += 14) {
        ctx.fillRect(g.x + 1, ry, g.w - 2, 2);
      }
    }

    // Countdown timer bar above placard while gate is held open
    if (isOpen && g.timer > 0) {
      const frac = Math.max(0, Math.min(1, g.timer / g.openDuration));
      ctx.fillStyle = "rgba(10, 14, 18, 0.85)";
      ctx.fillRect(g.x - 6, g.y - 24, g.w + 12, 4);
      ctx.fillStyle = frac < 0.3 ? "#ff7b52" : "#6ff2e7";
      ctx.fillRect(g.x - 6, g.y - 24, (g.w + 12) * frac, 4);
    }

    ctx.restore();
  }
}

function drawBarriers() {
  for (const b of barriers) {
    const cx = b.x + b.w / 2;
    ctx.save();

    // Top & bottom brass emitter sockets
    ctx.fillStyle = "#26211c";
    ctx.fillRect(cx - 8, b.y - 4, 16, 6);
    ctx.fillRect(cx - 8, b.y + b.h - 2, 16, 6);
    ctx.fillStyle = b.active || b.warning ? b.color : "#5c5346";
    ctx.fillRect(cx - 5, b.y - 2, 10, 3);
    ctx.fillRect(cx - 5, b.y + b.h - 1, 10, 3);

    if (b.active) {
      const hum = 0.85 + 0.15 * Math.sin(ambientTime * 28 + b.phase);
      // Outer plasma glow
      ctx.fillStyle = b.glow;
      ctx.globalAlpha = 0.45 * hum;
      ctx.fillRect(b.x - 5, b.y + 2, b.w + 10, b.h - 4);
      ctx.globalAlpha = 1;

      // Solid colored energy curtain
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.8 * hum;
      ctx.fillRect(cx - 4, b.y + 2, 8, b.h - 4);
      ctx.globalAlpha = 1;

      // Bright white-hot core
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.72 * hum;
      ctx.fillRect(cx - 1.2, b.y + 2, 2.4, b.h - 4);
      ctx.globalAlpha = 1;

      // Synchronized phase countdown bar above emitter
      ctx.fillStyle = "rgba(10, 14, 18, 0.85)";
      ctx.fillRect(cx - 12, b.y - 11, 24, 3.5);
      ctx.fillStyle = b.color;
      ctx.fillRect(cx - 12, b.y - 11, 24 * b.progress, 3.5);
    } else if (b.warning) {
      // Flashing dashed telegraph line right before activation
      const blink = Math.sin(ambientTime * 32) > 0;
      if (blink) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, b.y + 2);
        ctx.lineTo(cx, b.y + b.h - 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.restore();
  }
}

function drawAnodes() {
  for (const a of anodes) {
    const ax = a.x + a.shakeX;
    const cx = ax + a.w / 2;
    const isWarn = a.state === "warning";
    const isHot = a.state === "overheat";
    const blink = 0.55 + 0.45 * Math.sin(a.pulse);

    ctx.save();

    // Heat radiation halo during warning / overheat
    if (isWarn || isHot) {
      const r = isHot ? 46 : 30;
      const halo = ctx.createRadialGradient(cx, a.y + a.h * 0.45, 4, cx, a.y + a.h * 0.45, r);
      halo.addColorStop(0, isHot ? `rgba(255, 72, 42, ${0.58 * blink})` : `rgba(255, 168, 48, ${0.32 * blink})`);
      halo.addColorStop(1, "rgba(255, 40, 16, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(cx - r, a.y - r * 0.5, r * 2, a.h + r);
    }

    // Glass anode cylinder
    const glassGrad = ctx.createLinearGradient(ax, 0, ax + a.w, 0);
    if (isHot) {
      glassGrad.addColorStop(0, "#701812");
      glassGrad.addColorStop(0.5, "#ff5c38");
      glassGrad.addColorStop(1, "#5c120d");
    } else if (isWarn) {
      glassGrad.addColorStop(0, "#4a2a12");
      glassGrad.addColorStop(0.5, `rgba(255, 164, 52, ${0.65 + 0.35 * blink})`);
      glassGrad.addColorStop(1, "#3b2010");
    } else {
      glassGrad.addColorStop(0, "#1c1816");
      glassGrad.addColorStop(0.5, "#3a3028");
      glassGrad.addColorStop(1, "#161311");
    }
    ctx.fillStyle = glassGrad;
    drawRoundedRect(ctx, ax, a.y, a.w, a.h, 6);
    ctx.fill();

    // Inner incandescent anode rod
    ctx.fillStyle = isHot ? "#fff2d1" : isWarn ? "#ffd085" : "rgba(255, 180, 96, 0.32)";
    ctx.fillRect(cx - 2.5, a.y + 8, 5, a.h - 16);

    // Specular highlight & glass rim
    ctx.fillStyle = "rgba(255, 250, 240, 0.25)";
    ctx.fillRect(ax + 4, a.y + 6, 3, a.h - 12);
    ctx.strokeStyle = isHot ? "#ff9275" : isWarn ? "#ffca7a" : "rgba(255, 218, 168, 0.28)";
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, ax, a.y, a.w, a.h, 6);
    ctx.stroke();

    // Brass base & crown cap
    ctx.fillStyle = "#b88644";
    ctx.fillRect(ax - 2, a.y, a.w + 4, 6);
    ctx.fillRect(ax - 3, a.y + a.h - 7, a.w + 6, 7);

    // Floating warning icon above anode during warning / overheat
    if (isWarn || isHot) {
      ctx.font = "900 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isHot ? "#ff684f" : "#ffd278";
      ctx.fillText(isHot ? "!" : "▲", cx, a.y - 8);
    }

    ctx.restore();
  }
}

function updateTelemetryUI() {
  if (uiPlayerStatusElement) {
    const label =
      state === "playing"
        ? player.invulnTimer > 0.6
          ? "DAMAGED"
          : player.animState.toUpperCase()
        : state === "paused"
          ? "PAUSED"
          : state === "victory"
            ? "VICTORY"
            : state === "gameover"
              ? "OFFLINE"
              : "STANDBY";
    uiPlayerStatusElement.textContent = label;
  }
  if (uiLevelElement) {
    uiLevelElement.textContent = `LVL ${String(calibrationRounds + 1).padStart(2, "0")}`;
  }
  if (uiWaterPctElement) {
    uiWaterPctElement.textContent = `α ${Math.round(clepsydra.displayLevel)}% · β ${Math.round(clepsydraBeta.displayLevel)}%`;
  }
  if (uiTargetLevelElement) {
    uiTargetLevelElement.textContent = "50% / 75%";
  }
  if (uiBarrierPhaseElement && uiBarrierDotElement) {
    const active = barriers.filter((b) => b.active);
    const label = active.length ? active.map((b) => b.label).join("+") : "IDLE";
    const color = active.length ? active[0].color : "#8b94b8";
    uiBarrierPhaseElement.lastChild.textContent = label;
    uiBarrierDotElement.style.background = color;
    uiBarrierDotElement.style.boxShadow = `0 0 8px ${color}`;
  }
  if (uiTimerElement) {
    const mins = Math.floor(elapsed / 60);
    const secs = Math.floor(elapsed % 60);
    uiTimerElement.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
}

function draw() {
  ctx.save();
  if (shakeTime > 0) {
    const power = shakeIntensity * (shakeTime / 0.38);
    ctx.translate((Math.random() - 0.5) * power * 2, (Math.random() - 0.5) * power * 2);
  }

  // 1. Static industrial chamber walls, ceiling truss & steel columns
  ctx.drawImage(backdropCanvas, 0, 0);

  // 2. Background bank of glowing tungsten filament glass vessels
  for (const vessel of backVessels) {
    drawTungstenVessel(vessel, false);
  }

  // 3. Mid-ground metallic mezzanine catwalks & railings spanning in front of recessed vessels
  ctx.drawImage(mezzanineCanvas, 0, 0);

  // 4. Soft volumetric tungsten light shafts sweeping downward
  drawVolumetricLightShafts();

  // 5. Elevated side service platforms & indicator bulbs
  drawSideServicePlatforms();

  // 6. Rising ionized dust motes
  drawMotes();

  // 7. Occasional laboratory electric arc wisp
  drawElectricArc(activeArc);

  // 8. Foreground flanking power-bank vacuum vessels
  for (const vessel of sideVessels) {
    drawTungstenVessel(vessel, true);
  }

  // 9. Lower metallic gantry platform with dynamic reflections & guide rail
  drawLowerMetallicDeck();

  // 9b. Elevated solid & temporary condenser platforms
  drawPlatforms();

  // 9c. Timed hydraulic gates keyed to clepsydra vessel level
  drawGates();

  // 9d. Synchronized red / amber / cyan phase barriers
  drawBarriers();

  // 9e. Overheating glass anodes
  drawAnodes();

  // 10. Gameplay entities & particles
  drawCores();
  drawObstacles();
  drawPlayer();
  drawParticles();

  // 10b. Dual tungsten-glow clepsydra water clock vessels & calibration targets
  drawClepsydra(clepsydra);
  drawClepsydra(clepsydraBeta);
  drawTargets();

  // 11. Cinematic dark laboratory vignette & surge/fault overlays
  drawVignetteAndFlash();

  ctx.restore();
}

function loop(time) {
  const delta = Math.min(Math.max((time - lastTime) / 1000, 0), 0.032);
  lastTime = time;

  if (state !== "paused") {
    updateAmbient(delta);
  }
  if (state === "playing") {
    updateGameplay(delta);
  }

  draw();
  updateTelemetryUI();
  animationId = requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "a", "d", "w", "p", " ", "Enter"].includes(key)) {
    event.preventDefault();
  }
  if (key === "p" && (state === "playing" || state === "paused")) {
    togglePause();
  } else if (key === "r") {
    startGame();
  } else if ((key === "Enter" || key === " ") && state !== "playing") {
    if (state === "paused") togglePause();
    else startGame();
  } else if (state === "playing" && (key === "w" || key === "ArrowUp" || key === " ")) {
    tryJump();
  } else {
    keys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
});

startButton.addEventListener("click", () => {
  if (state === "paused") togglePause();
  else startGame();
});

if (restartButton) {
  restartButton.addEventListener("click", startGame);
}

pauseButton.addEventListener("click", togglePause);

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.classList.toggle("muted", !soundEnabled);
  soundIcon.textContent = soundEnabled ? "♪" : "×";
  if (!soundEnabled) stopAmbience();
  else if (state === "playing") startAmbience();
});

document.querySelectorAll("[data-direction]").forEach((button) => {
  const direction = button.dataset.direction;
  const key = direction === "left" ? "ArrowLeft" : "ArrowRight";

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys.add(key);
  });
  button.addEventListener("pointerup", () => keys.delete(key));
  button.addEventListener("pointercancel", () => keys.delete(key));
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") togglePause();
});

createMotes();
lastTime = performance.now();
draw();
animationId = requestAnimationFrame(loop);

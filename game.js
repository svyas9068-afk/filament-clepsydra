const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("bestScore");
const overlay = document.getElementById("overlay");
const overlayLabel = document.getElementById("overlayLabel");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const soundButton = document.getElementById("soundButton");

const WIDTH = 960;
const HEIGHT = 540;
const VICTORY_SCORE = 500;
const keys = new Set();
let animationId = 0;
let state = "ready";
let score = 0;
let bestScore = Number(localStorage.getItem("neon-dodger-best") || 0);
let elapsed = 0;
let spawnTimer = 0;
let coreTimer = 0;
let soundEnabled = true;
let lastTime = 0;
let stars = [];
let obstacles = [];
let cores = [];
let particles = [];

const player = { x: WIDTH / 2, y: HEIGHT - 72, width: 46, height: 46, speed: 420 };
bestScoreElement.textContent = bestScore;

function createStars() {
  stars = Array.from({ length: 90 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    size: Math.random() * 1.8 + 0.3,
    speed: Math.random() * 38 + 18,
  }));
}

function resetGame() {
  score = 0;
  elapsed = 0;
  spawnTimer = 0;
  coreTimer = 0.8;
  obstacles = [];
  cores = [];
  particles = [];
  keys.clear();
  player.x = WIDTH / 2;
  scoreElement.textContent = "0";
  createStars();
}

function startGame() {
  resetGame();
  state = "playing";
  overlay.classList.add("hidden");
  pauseButton.textContent = "Ⅱ";
  lastTime = performance.now();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    overlayLabel.textContent = "GAME PAUSED";
    overlayTitle.textContent = "Paused";
    overlayText.textContent = "Take a breath. The arena can wait.";
    startButton.textContent = "Resume";
    overlay.classList.remove("hidden");
  } else if (state === "paused") {
    state = "playing";
    overlay.classList.add("hidden");
    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
  }
}

function endGame() {
  state = "gameover";
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("neon-dodger-best", String(bestScore));
    bestScoreElement.textContent = bestScore;
  }
  overlayLabel.textContent = "RUN ENDED";
  overlayTitle.textContent = "Game Over";
  overlayText.textContent = `Score ${score}  //  Best ${bestScore}`;
  startButton.textContent = "Try Again";
  overlay.classList.remove("hidden");
  playTone(90, 0.18, "sawtooth");
}

function winGame() {
  state = "victory";
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("neon-dodger-best", String(bestScore));
    bestScoreElement.textContent = bestScore;
  }
  overlayLabel.textContent = "MISSION COMPLETE";
  overlayTitle.textContent = "Victory";
  overlayText.textContent = `Target reached: ${score}  //  Best ${bestScore}`;
  startButton.textContent = "Play Again";
  overlay.classList.remove("hidden");
  createBurst(player.x, player.y, "#42e8e0", 36);
  playTone(720, 0.28, "triangle");
}

function playTone(frequency, duration, type = "sine") {
  if (!soundEnabled) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const audio = playTone.context || (playTone.context = new AudioContext());
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.035, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

function spawnObstacle() {
  const size = 28 + Math.random() * 42;
  obstacles.push({
    x: Math.random() * (WIDTH - size),
    y: -size,
    width: size,
    height: size,
    speed: 170 + Math.random() * 150 + elapsed * 2,
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 2,
  });
}

function spawnCore() {
  const size = 18;
  cores.push({
    x: Math.random() * (WIDTH - size * 2) + size,
    y: -size,
    size,
    speed: 120 + Math.random() * 80,
    phase: Math.random() * Math.PI * 2,
  });
}

function intersects(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function coreIntersects(core) {
  const dx = core.x - player.x;
  const dy = core.y - player.y;
  return dx * dx + dy * dy < (core.size + player.width * 0.55) ** 2;
}

function createBurst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 180 + 40;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.35,
      maxLife: 0.95,
      color,
      size: Math.random() * 3 + 1,
    });
  }
}

function update(delta) {
  elapsed += delta;
  spawnTimer -= delta;
  coreTimer -= delta;

  if (keys.has("ArrowLeft") || keys.has("a")) player.x -= player.speed * delta;
  if (keys.has("ArrowRight") || keys.has("d")) player.x += player.speed * delta;
  player.x = Math.max(player.width / 2 + 16, Math.min(WIDTH - player.width / 2 - 16, player.x));

  for (const star of stars) {
    star.y += star.speed * delta;
    if (star.y > HEIGHT) {
      star.y = -2;
      star.x = Math.random() * WIDTH;
    }
  }

  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = Math.max(0.24, 0.78 - elapsed * 0.006) * (0.75 + Math.random() * 0.55);
  }
  if (coreTimer <= 0) {
    spawnCore();
    coreTimer = 2.2 + Math.random() * 2.2;
  }

  for (const obstacle of obstacles) {
    obstacle.y += obstacle.speed * delta;
    obstacle.rotation += obstacle.spin * delta;
  }
  for (const core of cores) {
    core.y += core.speed * delta;
    core.phase += delta * 4;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 180 * delta;
    particle.life -= delta;
    if (particle.life <= 0) particles.splice(i, 1);
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obstacle = obstacles[i];
    const box = { x: obstacle.x, y: obstacle.y, width: obstacle.width, height: obstacle.height };
    const playerBox = { x: player.x - player.width / 2, y: player.y - player.height / 2, width: player.width, height: player.height };
    if (intersects(playerBox, box)) {
      createBurst(player.x, player.y, "#ff4fa3", 24);
      endGame();
      return;
    }
    if (obstacle.y > HEIGHT + obstacle.height) obstacles.splice(i, 1);
  }

  for (let i = cores.length - 1; i >= 0; i--) {
    const core = cores[i];
    if (coreIntersects(core)) {
      score += 25;
      scoreElement.textContent = score;
      createBurst(core.x, core.y, "#ffd166", 16);
      playTone(520 + Math.min(score, 400), 0.08, "triangle");
      cores.splice(i, 1);
    } else if (core.y > HEIGHT + core.size) {
      cores.splice(i, 1);
    }
  }

  score = Math.max(score, Math.floor(elapsed * 10));
  scoreElement.textContent = score;
  if (score >= VICTORY_SCORE) winGame();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#090d20");
  gradient.addColorStop(1, "#10152d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(191,202,255,.7)";
  for (const star of stars) {
    ctx.globalAlpha = 0.35 + star.size / 2;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(111,124,197,.09)";
  ctx.lineWidth = 1;
  const gridOffset = (elapsed * 28) % 54;
  for (let y = -54 + gridOffset; y < HEIGHT; y += 54) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
  }
  for (let x = 0; x < WIDTH; x += 54) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.shadowColor = "#42e8e0";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#42e8e0";
  ctx.beginPath();
  ctx.moveTo(0,-25); ctx.lineTo(24,20); ctx.lineTo(7,13);
  ctx.lineTo(0,24); ctx.lineTo(-7,13); ctx.lineTo(-24,20);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#091c32";
  ctx.beginPath();
  ctx.moveTo(0,-11); ctx.lineTo(8,10); ctx.lineTo(-8,10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawObstacles() {
  for (const obstacle of obstacles) {
    ctx.save();
    ctx.translate(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2);
    ctx.rotate(obstacle.rotation);
    ctx.shadowColor = "#ff4fa3";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ff4fa3";
    ctx.fillRect(-obstacle.width / 2, -obstacle.height / 2, obstacle.width, obstacle.height);
    ctx.strokeStyle = "rgba(255,255,255,.58)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-obstacle.width / 2 + 5, -obstacle.height / 2 + 5, obstacle.width - 10, obstacle.height - 10);
    ctx.restore();
  }
}

function drawCores() {
  for (const core of cores) {
    const pulse = 1 + Math.sin(core.phase) * 0.12;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(0,0,core.size/2,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = "#fff5b8";
    ctx.beginPath(); ctx.arc(-3,-3,core.size/5,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
}

function drawParticles() {
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  drawCores();
  drawObstacles();
  drawPlayer();
  drawParticles();
}

function gameLoop(time) {
  if (state !== "playing") return;
  const delta = Math.min((time - lastTime) / 1000, 0.032);
  lastTime = time;
  update(delta);
  draw();
  if (state === "playing") animationId = requestAnimationFrame(gameLoop);
}

window.addEventListener("keydown", event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowLeft","ArrowRight","a","d","p","r","Enter"].includes(key)) event.preventDefault();

  if (key === "p" && (state === "playing" || state === "paused")) {
    togglePause();
  } else if ((key === "r" || key === "Enter") && (state === "gameover" || state === "victory")) {
    startGame();
  } else if (key === "Enter" && state === "ready") {
    startGame();
  } else if (key === "Enter" && state === "paused") {
    togglePause();
  } else {
    keys.add(key);
  }
});

window.addEventListener("keyup", event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
});

startButton.addEventListener("click", () => {
  if (state === "paused") togglePause();
  else startGame();
});
pauseButton.addEventListener("click", togglePause);
soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.classList.toggle("muted", !soundEnabled);
  soundButton.textContent = soundEnabled ? "♪" : "×";
});

document.querySelectorAll("[data-direction]").forEach(button => {
  const key = button.dataset.direction === "left" ? "ArrowLeft" : "ArrowRight";
  button.addEventListener("pointerdown", event => {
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

createStars();
draw();

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("bestScore");
const levelElement = document.getElementById("level");
const targetElement = document.getElementById("target");
const overlay = document.getElementById("overlay");
const overlayLabel = document.getElementById("overlayLabel");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const soundButton = document.getElementById("soundButton");

const WIDTH = 960;
const HEIGHT = 540;
const LEVEL_TARGETS = [250, 500];
const keys = new Set();
let animationId = 0;
let state = "ready";
let score = 0;
let level = 1;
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
let sparks = [];
let waterParticles = [];
let playerVelocity = 0;
let mouseTargetX = null;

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

function createWaterParticles() {
  waterParticles = Array.from({ length: 64 }, () => ({
    x: Math.random() * WIDTH,
    y: HEIGHT - 24 - Math.random() * 48,
    radius: Math.random() * 2.2 + 0.6,
    speed: Math.random() * 12 + 5,
    phase: Math.random() * Math.PI * 2,
  }));
}

function resetGame() {
  score = 0;
  level = 1;
  elapsed = 0;
  spawnTimer = 0;
  coreTimer = 0.8;
  obstacles = [];
  cores = [];
  particles = [];
  sparks = [];
  playerVelocity = 0;
  mouseTargetX = null;
  keys.clear();
  player.x = WIDTH / 2;
  scoreElement.textContent = "0";
  createStars();
  createWaterParticles();
  levelElement.textContent = "1 / 2";
  targetElement.textContent = LEVEL_TARGETS[0];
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

function completeLevel() {
  state = "levelcomplete";
  mouseTargetX = null;
  overlayLabel.textContent = "LEVEL 1 COMPLETE";
  overlayTitle.textContent = "Sector Clear";
  overlayText.textContent = `Score ${score}  //  Best ${bestScore}`;
  startButton.textContent = "Start Level 2";
  overlay.classList.remove("hidden");
  playTone(660, 0.2, "triangle");
}

function startNextLevel() {
  level = 2;
  elapsed = 0;
  spawnTimer = 0;
  coreTimer = 0.8;
  obstacles = [];
  cores = [];
  particles = [];
  sparks = [];
  mouseTargetX = null;
  player.x = WIDTH / 2;
  playerVelocity = 0;
  keys.clear();
  levelElement.textContent = "2 / 2";
  targetElement.textContent = LEVEL_TARGETS[1];
  state = "playing";
  overlay.classList.add("hidden");
  pauseButton.textContent = "Ⅱ";
  lastTime = performance.now();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
  state = "gameover";
  mouseTargetX = null;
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
  mouseTargetX = null;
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
  if (obstacles.length >= 80) obstacles.shift();
  obstacles.push({
    x: Math.random() * (WIDTH - size),
    y: -size,
    previousY: -size,
    width: size,
    height: size,
    speed: 170 + Math.random() * 150 + elapsed * 2,
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 2,
  });
}

function spawnCore() {
  const size = 18;
  if (cores.length >= 16) cores.shift();
  cores.push({
    x: Math.random() * (WIDTH - size * 2) + size,
    y: -size,
    previousY: -size,
    size,
    speed: 120 + Math.random() * 80,
    phase: Math.random() * Math.PI * 2,
  });
}

function intersects(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function circleIntersectsRect(cx, cy, radius, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

function segmentIntersectsRect(x1, y1, x2, y2, radius, rect) {
  if (circleIntersectsRect(x1, y1, radius, rect) ||
      circleIntersectsRect(x2, y2, radius, rect)) return true;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const expanded = {
    x: rect.x - radius,
    y: rect.y - radius,
    width: rect.width + radius * 2,
    height: rect.height + radius * 2,
  };
  let near = 0;
  let far = 1;

  for (const [start, delta, min, max] of [
    [x1, dx, expanded.x, expanded.x + expanded.width],
    [y1, dy, expanded.y, expanded.y + expanded.height],
  ]) {
    if (delta === 0) {
      if (start < min || start > max) return false;
      continue;
    }
    const first = (min - start) / delta;
    const second = (max - start) / delta;
    const entry = Math.min(first, second);
    const exit = Math.max(first, second);
    near = Math.max(near, entry);
    far = Math.min(far, exit);
    if (near > far) return false;
  }
  return true;
}

function coreIntersects(core) {
  const radius = core.size * 0.5 + player.width * 0.34;
  return segmentIntersectsRect(
    player.x, player.y,
    player.x, player.y,
    radius,
    { x: core.x - core.size * 0.5, y: core.previousY - core.size * 0.5,
      width: core.size, height: core.y - core.previousY + core.size }
  );
}

function createBurst(x, y, color, count = 12) {
  if (particles.length + count > 240) particles.splice(0, particles.length + count - 240);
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

function createSparks(x, y, color, count = 8) {
  if (sparks.length + count > 160) sparks.splice(0, sparks.length + count - 160);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 260 + 100;
    sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.18 + Math.random() * 0.32,
      maxLife: 0.5,
      color,
      length: Math.random() * 8 + 4,
    });
  }
}

function update(delta) {
  elapsed += delta;
  spawnTimer -= delta;
  coreTimer -= delta;

  let direction = 0;
  if (keys.has("ArrowLeft") || keys.has("a")) direction -= 1;
  if (keys.has("ArrowRight") || keys.has("d")) direction += 1;
  let targetVelocity = direction * player.speed;
  if (direction === 0 && mouseTargetX !== null) {
    const distance = mouseTargetX - player.x;
    if (Math.abs(distance) > 8) {
      targetVelocity = Math.max(-player.speed, Math.min(player.speed, distance * 5));
    } else {
      targetVelocity = 0;
    }
  }
  playerVelocity += (targetVelocity - playerVelocity) * Math.min(1, delta * 12);
  const previousPlayerX = player.x;
  player.x += playerVelocity * delta;
  player.x = Math.max(player.width / 2 + 16, Math.min(WIDTH - player.width / 2 - 16, player.x));

  for (const water of waterParticles) {
    water.y += water.speed * delta * 0.12;
    water.phase += delta * 1.8;
    if (water.y > HEIGHT - 4) {
      water.y = HEIGHT - 24 - Math.random() * 46;
      water.x = Math.random() * WIDTH;
    }
  }

  for (const star of stars) {
    star.y += star.speed * delta;
    if (star.y > HEIGHT) {
      star.y = -2;
      star.x = Math.random() * WIDTH;
    }
  }

  if (spawnTimer <= 0) {
    spawnObstacle();
    const levelSpeed = level === 1 ? 1 : 0.72;
    spawnTimer = Math.max(0.18, 0.78 - elapsed * 0.008) * levelSpeed * (0.75 + Math.random() * 0.55);
  }
  if (coreTimer <= 0) {
    spawnCore();
    coreTimer = 2.2 + Math.random() * 2.2;
  }

  for (const obstacle of obstacles) {
    obstacle.previousY = obstacle.y;
    obstacle.y += obstacle.speed * (level === 2 ? 1.22 : 1) * delta;
    obstacle.rotation += obstacle.spin * delta;
  }
  for (const core of cores) {
    core.previousY = core.y;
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

  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.x += spark.vx * delta;
    spark.y += spark.vy * delta;
    spark.vx *= Math.pow(0.985, delta * 60);
    spark.vy += 320 * delta;
    spark.life -= delta;
    if (spark.life <= 0) sparks.splice(i, 1);
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obstacle = obstacles[i];
    const box = { x: obstacle.x + obstacle.width * 0.12,
                  y: obstacle.previousY + obstacle.height * 0.12,
                  width: obstacle.width * 0.76,
                  height: (obstacle.y - obstacle.previousY) + obstacle.height * 0.76 };
    if (segmentIntersectsRect(previousPlayerX, player.y, player.x, player.y,
                              player.width * 0.34, box)) {
      createBurst(player.x, player.y, "#ff4fa3", 24);
      createSparks(player.x, player.y, "#ff9d3b", 22);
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
      createSparks(core.x, core.y, "#ff9d3b", 10);
      playTone(520 + Math.min(score, 400), 0.08, "triangle");
      cores.splice(i, 1);
    } else if (core.y > HEIGHT + core.size) {
      cores.splice(i, 1);
    }
  }

  score = Math.max(score, Math.floor(elapsed * 10));
  scoreElement.textContent = score;
  if (level === 1 && score >= LEVEL_TARGETS[0]) completeLevel();
  if (level === 2 && score >= LEVEL_TARGETS[1]) winGame();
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

  for (const water of waterParticles) {
    const shimmer = 0.45 + Math.sin(water.phase) * 0.25;
    ctx.globalAlpha = shimmer;
    ctx.fillStyle = "#5ce1d6";
    ctx.beginPath();
    ctx.arc(water.x, water.y, water.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const causticY = HEIGHT - 54 + Math.sin(elapsed * 1.4) * 4;
  const caustic = ctx.createLinearGradient(0, causticY - 20, 0, HEIGHT);
  caustic.addColorStop(0, "rgba(92,225,214,0)");
  caustic.addColorStop(0.55, "rgba(92,225,214,.08)");
  caustic.addColorStop(1, "rgba(92,225,214,.16)");
  ctx.fillStyle = caustic;
  ctx.fillRect(0, causticY - 20, WIDTH, HEIGHT - causticY + 20);

  ctx.strokeStyle = "rgba(155,245,236,.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= WIDTH; x += 12) {
    const y = causticY + Math.sin(x * 0.026 + elapsed * 2.1) * 5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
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
  const filamentPulse = 0.72 + Math.sin(elapsed * 8) * 0.18;
  ctx.shadowColor = "#ff9d3b";
  ctx.shadowBlur = 24 * filamentPulse;
  ctx.fillStyle = "#ffb45e";
  ctx.beginPath();
  ctx.moveTo(-16, 17); ctx.lineTo(-7, -21); ctx.lineTo(7, -21); ctx.lineTo(16,17);
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = "#ffd38a";
  ctx.shadowBlur = 12;
  ctx.strokeStyle = "#ffd38a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9,-13); ctx.quadraticCurveTo(0,-25,9,-13);
  ctx.moveTo(-12,-6); ctx.quadraticCurveTo(0,-18,12,-6);
  ctx.stroke();

  ctx.shadowColor = "#42e8e0";
  ctx.shadowBlur = 14;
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
    ctx.shadowColor = "#ff9d3b";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#ffd38a";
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

function drawSparks() {
  ctx.lineCap = "round";
  for (const spark of sparks) {
    const alpha = Math.max(0, spark.life / spark.maxLife);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = spark.color;
    ctx.shadowColor = spark.color;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(spark.x, spark.y);
    ctx.lineTo(spark.x - spark.vx * 0.018, spark.y - spark.vy * 0.018);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  drawCores();
  drawObstacles();
  drawPlayer();
  drawParticles();
  drawSparks();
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
  if (["ArrowLeft","ArrowRight","a","d","p","r","Enter","Escape"].includes(key)) event.preventDefault();

  if ((key === "p" || key === "Escape") && (state === "playing" || state === "paused")) {
    togglePause();
  } else if ((key === "r" || key === "Enter") && (state === "gameover" || state === "victory")) {
    startGame();
  } else if (key === "Enter" && state === "levelcomplete") {
    startNextLevel();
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

function setMouseTarget(event) {
  if (state !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const clientX = event.clientX;
  mouseTargetX = ((clientX - rect.left) / rect.width) * WIDTH;
  mouseTargetX = Math.max(player.width / 2 + 16,
                          Math.min(WIDTH - player.width / 2 - 16, mouseTargetX));
}

canvas.addEventListener("pointermove", setMouseTarget);
canvas.addEventListener("pointerdown", event => {
  setMouseTarget(event);
  if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
});

startButton.addEventListener("click", () => {
  if (state === "paused") togglePause();
  else if (state === "levelcomplete") startNextLevel();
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
createWaterParticles();
levelElement.textContent = "1 / 2";
targetElement.textContent = LEVEL_TARGETS[0];
draw();

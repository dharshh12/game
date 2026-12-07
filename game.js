const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");

const gameState = {
  width: 0,
  height: 0,
  elapsedTime: 0,
  lastFrameTime: 0,
  running: true,
  keys: new Set(),
  player: {
    x: 0,
    y: 0,
    size: 32,
    speed: 240
  }
};

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  gameState.width = bounds.width;
  gameState.height = bounds.height;
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  gameState.player.x = Math.min(
    Math.max(gameState.player.x, 0),
    Math.max(0, gameState.width - gameState.player.size)
  );
  gameState.player.y = Math.min(
    Math.max(gameState.player.y, 0),
    Math.max(0, gameState.height - gameState.player.size)
  );
}

function update(deltaTime) {
  const horizontal =
    Number(gameState.keys.has("ArrowRight") || gameState.keys.has("d")) -
    Number(gameState.keys.has("ArrowLeft") || gameState.keys.has("a"));
  const vertical =
    Number(gameState.keys.has("ArrowDown") || gameState.keys.has("s")) -
    Number(gameState.keys.has("ArrowUp") || gameState.keys.has("w"));
  const magnitude = Math.hypot(horizontal, vertical) || 1;
  const movement = gameState.player.speed * deltaTime / magnitude;

  gameState.player.x += horizontal * movement;
  gameState.player.y += vertical * movement;
  gameState.player.x = Math.max(
    0,
    Math.min(gameState.player.x, gameState.width - gameState.player.size)
  );
  gameState.player.y = Math.max(
    0,
    Math.min(gameState.player.y, gameState.height - gameState.player.size)
  );
  gameState.elapsedTime += deltaTime;
}

function roundedRect(x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawPipe(x1, y1, x2, y2, lineWidth) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.lineCap = "round";
  context.strokeStyle = "#07131e";
  context.lineWidth = lineWidth + 8;
  context.stroke();

  context.strokeStyle = "#315b6d";
  context.lineWidth = lineWidth;
  context.stroke();

  context.strokeStyle = "rgba(112, 235, 255, 0.8)";
  context.lineWidth = Math.max(2, lineWidth * 0.16);
  context.stroke();
}

function drawPlatform(x, y, width, height) {
  const gradient = context.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, "#9bd5e2");
  gradient.addColorStop(0.12, "#426e83");
  gradient.addColorStop(0.5, "#203d52");
  gradient.addColorStop(1, "#0b1c2a");

  roundedRect(x, y, width, height, 5);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = "rgba(162, 242, 255, 0.7)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "rgba(117, 230, 250, 0.65)";
  context.fillRect(x + 10, y + 3, Math.max(0, width - 20), 2);
  context.fillStyle = "#0a1925";
  context.fillRect(x + 12, y + height, Math.max(0, width - 24), 7);
}

function drawIceShard(x, y, size, mirrored) {
  const direction = mirrored ? -1 : 1;
  context.beginPath();
  context.moveTo(x, y + size);
  context.lineTo(x + direction * size * 0.22, y + size * 0.58);
  context.lineTo(x + direction * size * 0.12, y + size * 0.2);
  context.lineTo(x + direction * size * 0.48, y);
  context.lineTo(x + direction * size * 0.58, y + size * 0.54);
  context.lineTo(x + direction * size, y + size * 0.3);
  context.lineTo(x + direction * size * 0.76, y + size);
  context.closePath();
  context.fillStyle = "rgba(91, 207, 231, 0.14)";
  context.fill();
  context.strokeStyle = "rgba(172, 245, 255, 0.42)";
  context.lineWidth = 1;
  context.stroke();

  context.beginPath();
  context.moveTo(x + direction * size * 0.48, y + size * 0.08);
  context.lineTo(x + direction * size * 0.5, y + size * 0.82);
  context.lineTo(x + direction * size * 0.8, y + size * 0.94);
  context.strokeStyle = "rgba(190, 250, 255, 0.25)";
  context.stroke();
}

function drawFrostConsole() {
  const x = Math.max(12, gameState.width - 132);
  const y = 104;
  const pulse = 0.7 + Math.sin(gameState.elapsedTime * 2) * 0.12;

  context.shadowColor = "#33dfff";
  context.shadowBlur = 18 * pulse;
  roundedRect(x, y, 116, 112, 8);
  context.fillStyle = "rgba(5, 23, 36, 0.94)";
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "rgba(71, 218, 245, 0.65)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#75dff0";
  context.font = "600 8px system-ui, sans-serif";
  context.letterSpacing = "1.3px";
  context.fillText("FROST VALUE", x + 10, y + 17);
  context.fillStyle = "#e3fbff";
  context.font = "700 21px system-ui, sans-serif";
  context.letterSpacing = "0px";
  context.fillText("9,842", x + 10, y + 44);
  context.fillStyle = "#82aebe";
  context.font = "9px system-ui, sans-serif";
  context.fillText("CRYO TEMP  -196°C", x + 10, y + 62);

  roundedRect(x + 10, y + 75, 96, 5, 3);
  context.fillStyle = "#183847";
  context.fill();
  roundedRect(x + 10, y + 75, 82, 5, 3);
  context.fillStyle = "#55e5ee";
  context.fill();
  context.fillStyle = "#71cbd9";
  context.font = "8px system-ui, sans-serif";
  context.fillText("STABILITY", x + 10, y + 98);
  context.fillStyle = "#b5faff";
  context.textAlign = "right";
  context.fillText("98.6%", x + 106, y + 98);
  context.textAlign = "left";
}

function drawPlayer() {
  const { x, y, size } = gameState.player;

  context.shadowColor = "#54f4ff";
  context.shadowBlur = 20;
  roundedRect(x, y, size, size, 8);
  const gradient = context.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, "#d8ffff");
  gradient.addColorStop(0.45, "#69e9f4");
  gradient.addColorStop(1, "#258bad");
  context.fillStyle = gradient;
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "#d5ffff";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "rgba(5, 31, 47, 0.8)";
  roundedRect(x + size * 0.25, y + size * 0.25, size * 0.5, size * 0.5, 4);
  context.fill();
  context.fillStyle = "#c8ffff";
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size * 0.1, 0, Math.PI * 2);
  context.fill();
}

function render() {
  const { width, height } = gameState;
  context.clearRect(0, 0, width, height);

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#17394c");
  background.addColorStop(0.38, "#102b3d");
  background.addColorStop(1, "#071522");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  const ambientGlow = context.createRadialGradient(
    width * 0.48,
    height * 0.43,
    8,
    width * 0.48,
    height * 0.43,
    Math.max(width, height) * 0.62
  );
  ambientGlow.addColorStop(0, "rgba(76, 195, 220, 0.16)");
  ambientGlow.addColorStop(1, "rgba(4, 17, 28, 0)");
  context.fillStyle = ambientGlow;
  context.fillRect(0, 0, width, height);

  const wallInset = Math.max(14, width * 0.055);
  const wallGradient = context.createLinearGradient(0, 0, width, 0);
  wallGradient.addColorStop(0, "rgba(5, 18, 29, 0.72)");
  wallGradient.addColorStop(0.12, "rgba(69, 125, 146, 0.2)");
  wallGradient.addColorStop(0.5, "rgba(132, 206, 218, 0.08)");
  wallGradient.addColorStop(0.88, "rgba(69, 125, 146, 0.2)");
  wallGradient.addColorStop(1, "rgba(5, 18, 29, 0.72)");
  context.fillStyle = wallGradient;
  context.fillRect(wallInset, 0, width - wallInset * 2, height);

  const panelCount = Math.max(3, Math.floor(width / 78));
  context.lineWidth = 1;
  for (let index = 0; index <= panelCount; index += 1) {
    const x = wallInset + (width - wallInset * 2) * index / panelCount;
    context.strokeStyle = index % 2 === 0
      ? "rgba(126, 223, 239, 0.18)"
      : "rgba(137, 196, 214, 0.08)";
    context.beginPath();
    context.moveTo(x, 24);
    context.lineTo(x, height * 0.83);
    context.stroke();
  }

  for (let index = 0; index < 4; index += 1) {
    const y = 122 + index * height * 0.145;
    const size = 27 + (index % 2) * 9;
    drawIceShard(wallInset + 7, y, size, false);
    drawIceShard(width - wallInset - 7, y + 34, size, true);
  }

  for (let index = 0; index < 9; index += 1) {
    const x = ((index * 67 + 29) % Math.max(1, width - 24)) + 12;
    const y = ((index * 113 + 41) % Math.max(1, height - 24)) + 12;
    const shimmer = 0.25 + (Math.sin(gameState.elapsedTime * 1.5 + index) + 1) * 0.2;
    context.fillStyle = `rgba(186, 248, 255, ${shimmer})`;
    context.fillRect(x, y, index % 3 === 0 ? 2 : 1, index % 3 === 0 ? 2 : 1);
  }

  const pipeY = 62;
  drawPipe(wallInset + 8, pipeY, width - wallInset - 8, pipeY, 12);
  drawPipe(wallInset + 8, pipeY, wallInset + 8, height * 0.77, 9);
  drawPipe(width - wallInset - 8, pipeY, width - wallInset - 8, height * 0.77, 9);

  for (let index = 0; index < 5; index += 1) {
    const x = wallInset + 24 + index * (width - wallInset * 2 - 48) / 4;
    context.beginPath();
    context.arc(x, pipeY, 7, 0, Math.PI * 2);
    context.fillStyle = "#244f62";
    context.fill();
    context.strokeStyle = "#79eaff";
    context.lineWidth = 2;
    context.stroke();
    context.beginPath();
    context.arc(x, pipeY, 2, 0, Math.PI * 2);
    context.fillStyle = "#c6ffff";
    context.fill();
  }

  const doorX = width * 0.42;
  const doorY = height * 0.43;
  const doorRadius = Math.min(width * 0.2, 72);
  context.beginPath();
  context.arc(doorX, doorY, doorRadius, 0, Math.PI * 2);
  context.fillStyle = "rgba(8, 24, 37, 0.55)";
  context.fill();
  context.strokeStyle = "rgba(109, 217, 239, 0.28)";
  context.lineWidth = 8;
  context.stroke();
  context.beginPath();
  context.arc(doorX, doorY, doorRadius - 12, 0, Math.PI * 2);
  context.strokeStyle = "rgba(170, 243, 250, 0.14)";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "rgba(180, 246, 255, 0.5)";
  context.font = "600 8px system-ui, sans-serif";
  context.textAlign = "center";
  context.letterSpacing = "1px";
  context.fillText("CRYO CHAMBER", doorX, doorY + 3);
  context.textAlign = "left";
  context.letterSpacing = "0px";

  drawFrostConsole();

  drawPlatform(width * 0.12, height * 0.58, width * 0.34, 15);
  drawPlatform(width * 0.57, height * 0.51, width * 0.31, 15);
  drawPlatform(width * 0.27, height * 0.72, width * 0.46, 18);

  const floorY = height * 0.82;
  const floorGradient = context.createLinearGradient(0, floorY, 0, height);
  floorGradient.addColorStop(0, "#31586a");
  floorGradient.addColorStop(0.12, "#142d3e");
  floorGradient.addColorStop(1, "#081622");
  context.fillStyle = floorGradient;
  context.fillRect(0, floorY, width, height - floorY);
  context.strokeStyle = "rgba(117, 226, 243, 0.2)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, floorY);
  context.lineTo(width, floorY);
  for (let index = 0; index <= 6; index += 1) {
    const x = width * index / 6;
    context.moveTo(x, floorY);
    context.lineTo(width / 2 + (x - width / 2) * 1.8, height);
  }
  context.stroke();

  drawPlayer();
}

function gameLoop(timestamp) {
  if (!gameState.running) {
    return;
  }

  const deltaTime = gameState.lastFrameTime
    ? Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.05)
    : 0;
  gameState.lastFrameTime = timestamp;

  update(deltaTime);
  render();
  window.requestAnimationFrame(gameLoop);
}

const movementKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "w",
  "a",
  "s",
  "d"
]);

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (movementKeys.has(key)) {
    event.preventDefault();
    gameState.keys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  gameState.keys.delete(key);
});

window.addEventListener("blur", () => {
  gameState.keys.clear();
});
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
gameState.player.x = (gameState.width - gameState.player.size) / 2;
gameState.player.y = (gameState.height - gameState.player.size) / 2;
window.requestAnimationFrame(gameLoop);
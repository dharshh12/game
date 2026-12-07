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

function render() {
  context.clearRect(0, 0, gameState.width, gameState.height);

  context.fillStyle = "#171f30";
  context.fillRect(0, 0, gameState.width, gameState.height);

  const gridSize = 40;
  context.beginPath();
  context.strokeStyle = "rgba(151, 169, 205, 0.08)";
  context.lineWidth = 1;
  for (let x = gridSize; x < gameState.width; x += gridSize) {
    context.moveTo(x, 0);
    context.lineTo(x, gameState.height);
  }
  for (let y = gridSize; y < gameState.height; y += gridSize) {
    context.moveTo(0, y);
    context.lineTo(gameState.width, y);
  }
  context.stroke();

  context.fillStyle = "#72e0c1";
  context.fillRect(
    gameState.player.x,
    gameState.player.y,
    gameState.player.size,
    gameState.player.size
  );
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
const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const hudElements = {
  playerState: document.querySelector("#hud-player-state"),
  playerDetail: document.querySelector("#hud-player-detail"),
  gearLeft: document.querySelector("#hud-gear-left"),
  gearRight: document.querySelector("#hud-gear-right"),
  shutterLeft: document.querySelector("#hud-shutter-left"),
  shutterRight: document.querySelector("#hud-shutter-right"),
  throughput: document.querySelector("#hud-throughput"),
  frostValue: document.querySelector("#hud-frost-value"),
  progress: document.querySelector("#hud-level-progress"),
  progressLabel: document.querySelector("#hud-progress-label"),
  gapsProgress: document.querySelector("#hud-gaps-progress"),
  arraysProgress: document.querySelector("#hud-arrays-progress"),
  chamberProgress: document.querySelector("#hud-chamber-progress")
};

const gameState = {
  width: 0,
  height: 0,
  elapsedTime: 0,
  lastFrameTime: 0,
  running: true,
  keys: new Set(),
  jumpQueued: false,
  interactQueued: false,
  launchQueued: false,
  boardQueued: false,
  chamberOpen: false,
  discs: [],
  gears: [],
  boardingGaps: [
    { arrayIndex: 0, safeUntil: 0, feedback: "", feedbackUntil: 0 },
    { arrayIndex: 1, safeUntil: 0, feedback: "", feedbackUntil: 0 }
  ],
  stroboscopes: [
    { side: "left", activeUntil: 0, aligned: false },
    { side: "right", activeUntil: 0, aligned: false }
  ],
  frostValue: 9842,
  supplyEvents: [],
  freezeCount: 0,
  progress: {
    boarding: [false, false],
    stroboscopes: [false, false],
    chamber: false
  },
  freezeEffect: {
    startedAt: 0,
    activeUntil: 0,
    x: 0,
    y: 0
  },
  statusMessage: "",
  statusUntil: 0,
  player: {
    x: 0,
    y: 0,
    width: 26,
    height: 40,
    velocityX: 0,
    velocityY: 0,
    grounded: false,
    facing: 1,
    walkTime: 0
  }
};

function getPlatforms() {
  return [
    { x: gameState.width * 0.12, y: gameState.height * 0.58, width: gameState.width * 0.34 },
    { x: gameState.width * 0.57, y: gameState.height * 0.51, width: gameState.width * 0.31 },
    { x: gameState.width * 0.27, y: gameState.height * 0.72, width: gameState.width * 0.46 }
  ];
}

function getFrostFractures() {
  const platforms = getPlatforms();
  const definitions = [
    { platformIndex: 0, position: 0.68, offset: 0 },
    { platformIndex: 1, position: 0.34, offset: 2 },
    { platformIndex: 2, position: 0.34, offset: 4 },
    { platformIndex: 2, position: 0.68, offset: 6 }
  ];

  return definitions.map((definition) => {
    const platform = platforms[definition.platformIndex];
    const width = Math.min(
      platform.width * 0.38,
      Math.max(34, gameState.width * 0.07)
    );
    const centerX = platform.x + platform.width * definition.position;
    const phase = (gameState.elapsedTime + definition.offset) % 8;
    const state = phase >= 6.1 && phase < 7.5
      ? "danger"
      : phase >= 4.5
        ? "warning"
        : "stable";

    return {
      ...definition,
      centerX,
      x: centerX - width / 2,
      width,
      y: platform.y,
      height: [15, 15, 18][definition.platformIndex],
      state,
      warningPulse: (Math.sin(gameState.elapsedTime * 16 + definition.offset) + 1) / 2
    };
  });
}

function getFloorY() {
  return gameState.height * 0.82;
}

function getBoardingGaps() {
  const width = Math.max(30, gameState.width * 0.1);
  const floorY = getFloorY();
  return gameState.boardingGaps.map((gap, index) => {
    const centerX = gameState.width * (index === 0 ? 0.3 : 0.75);
    return {
      ...gap,
      index,
      centerX,
      width,
      left: centerX - width / 2,
      right: centerX + width / 2,
      top: Math.max(0, floorY - 250),
      floorY
    };
  });
}

function isBoardingWindowOpen(index) {
  const period = 4.2;
  const phase = (gameState.elapsedTime + index * 2.1) % period;
  return phase >= 1.05 && phase < 1.9;
}

function getPlayerSurfaces(fractures) {
  const floorY = getFloorY();
  const gaps = getBoardingGaps();
  const surfaces = getPlatforms().map((platform, platformIndex) => ({
    ...platform,
    platformIndex
  }));
  let floorStart = 0;

  for (const gap of gaps) {
    if (gap.left > floorStart) {
      surfaces.push({ x: floorStart, y: floorY, width: gap.left - floorStart });
    }
    if (gap.safeUntil > gameState.elapsedTime) {
      surfaces.push({ x: gap.left, y: floorY, width: gap.width });
    }
    floorStart = gap.right;
  }
  if (floorStart < gameState.width) {
    surfaces.push({ x: floorStart, y: floorY, width: gameState.width - floorStart });
  }

  return surfaces.sort((first, second) => first.y - second.y);
}

function getStroboscopePositions() {
  const wallInset = Math.max(14, gameState.width * 0.055);
  const y = getFloorY() - 28;
  return [
    { x: wallInset + 34, y, radius: 17 },
    { x: gameState.width - wallInset - 34, y, radius: 17 }
  ];
}

function getStrobePattern() {
  const beatDuration = 0.48;
  const cycleTime = gameState.elapsedTime % (beatDuration * 4);
  const slot = Math.floor(cycleTime / beatDuration);
  const phase = (cycleTime % beatDuration) / beatDuration;
  return {
    slot,
    phase,
    flashOn: phase < 0.66 || (phase > 0.82 && phase < 0.94),
    syncWindow: slot === 3 && phase < 0.66
  };
}

function getGearPosition(gear) {
  const target = getStroboscopePositions()[gear.arrayIndex];
  const mirror = gear.arrayIndex === 0 ? 1 : -1;
  return {
    x: target.x + gear.offsetX * mirror,
    y: target.y + gear.offsetY
  };
}

function createGears() {
  const blueprints = [
    { offsetX: -14, offsetY: -38, radius: 14, teeth: 10, speed: 14 },
    { offsetX: 14, offsetY: -38, radius: 10, teeth: 8, speed: -19 },
    { offsetX: 0, offsetY: -62, radius: 12, teeth: 9, speed: 24 }
  ];
  const gears = [];

  for (let arrayIndex = 0; arrayIndex < gameState.stroboscopes.length; arrayIndex += 1) {
    for (const blueprint of blueprints) {
      gears.push({
        ...blueprint,
        arrayIndex,
        angle: arrayIndex * Math.PI / 3 + blueprints.indexOf(blueprint) * Math.PI / 5,
        state: "spinning",
        frozenUntil: 0,
        synchronizedUntil: 0
      });
    }
  }

  return gears;
}

function activateGearBank(arrayIndex) {
  const array = gameState.stroboscopes[arrayIndex];
  for (const gear of gameState.gears) {
    if (gear.arrayIndex === arrayIndex) {
      gear.state = "frozen";
      gear.frozenUntil = gameState.elapsedTime + 1.25;
      gear.synchronizedUntil = array.activeUntil;
    }
  }
}

function attemptBoardingFreeze() {
  const playerCenterX = gameState.player.x + gameState.player.width / 2;
  const gaps = getBoardingGaps();
  let nearestGap = null;
  let nearestDistance = Infinity;

  for (const gap of gaps) {
    const distance = Math.abs(gap.centerX - playerCenterX);
    if (distance < nearestDistance) {
      nearestGap = gap;
      nearestDistance = distance;
    }
  }

  if (!nearestGap || nearestDistance > 78) {
    showStatus("MOVE CLOSER TO A BOARDING GAP");
    return;
  }

  const gapState = gameState.boardingGaps[nearestGap.index];
  if (gapState.safeUntil > gameState.elapsedTime) {
    showStatus("BOARDING GAP ALREADY SAFE");
    return;
  }

  if (!isBoardingWindowOpen(nearestGap.index)) {
    gapState.feedback = "miss";
    gapState.feedbackUntil = gameState.elapsedTime + 1.3;
    showStatus("MISSED TIMING - WAIT FOR SAFE WINDOW");
    return;
  }

  gapState.safeUntil = gameState.elapsedTime + 5.5;
  gapState.feedback = "success";
  gapState.feedbackUntil = gameState.elapsedTime + 1.5;
  gameState.progress.boarding[nearestGap.index] = true;
  for (const gear of gameState.gears) {
    if (gear.arrayIndex === nearestGap.arrayIndex) {
      gear.state = "frozen";
      gear.frozenUntil = gapState.safeUntil;
      gear.synchronizedUntil = 0;
    }
  }
  gameState.freezeEffect = {
    startedAt: gameState.elapsedTime,
    activeUntil: gameState.elapsedTime + 2,
    x: nearestGap.centerX,
    y: nearestGap.floorY - 70
  };
  recordSupply(50);
  showStatus("PERFECT TIMING - BOARDING GAP OPEN");
}

function updateBoardingGapTimers() {
  const player = gameState.player;
  for (const gap of getBoardingGaps()) {
    if (gap.safeUntil > 0 && gap.safeUntil <= gameState.elapsedTime) {
      const playerOnBridge = player.x + player.width > gap.left &&
        player.x < gap.right;
      if (playerOnBridge) {
        gameState.boardingGaps[gap.index].safeUntil = gameState.elapsedTime + 0.12;
      } else {
        gameState.boardingGaps[gap.index].safeUntil = 0;
      }
    }
  }
}

function updateGears(deltaTime) {
  for (const gear of gameState.gears) {
    if (gear.state === "frozen" && gameState.elapsedTime >= gear.frozenUntil) {
      gear.state = gear.synchronizedUntil > gameState.elapsedTime
        ? "synchronized"
        : "spinning";
    }
    if (gear.state === "synchronized" && gameState.elapsedTime >= gear.synchronizedUntil) {
      gear.state = "spinning";
    }

    const speed = gear.state === "frozen"
      ? 0
      : gear.state === "synchronized"
        ? gear.speed * 0.32
        : gear.speed;
    gear.angle += speed * deltaTime;
  }
}

function showStatus(message) {
  gameState.statusMessage = message;
  gameState.statusUntil = gameState.elapsedTime + 2;
}

function setHudText(element, value) {
  if (element.textContent !== value) {
    element.textContent = value;
  }
}

function setHudStatus(element, label, state) {
  setHudText(element, label);
  if (element.dataset.state !== state) {
    element.dataset.state = state;
  }
}

function recordSupply(amount) {
  gameState.frostValue += amount;
  gameState.supplyEvents.push({ time: gameState.elapsedTime, amount });
  gameState.supplyEvents = gameState.supplyEvents.filter(
    (event) => event.time >= gameState.elapsedTime - 60
  );
}

function getSupplyThroughput() {
  const cutoff = gameState.elapsedTime - 60;
  return gameState.supplyEvents.reduce(
    (total, event) => total + (event.time >= cutoff ? event.amount : 0),
    0
  );
}

function getGearBankState(arrayIndex) {
  const gears = gameState.gears.filter((gear) => gear.arrayIndex === arrayIndex);
  if (gears.some((gear) => gear.state === "frozen")) {
    return "frozen";
  }
  if (gears.some((gear) => gear.state === "synchronized")) {
    return "synchronized";
  }
  return "spinning";
}

function getShutterState(arrayIndex) {
  const disc = gameState.discs.find(
    (item) => item.targetIndex === arrayIndex && (item.state === "flying" || item.state === "aligning")
  );
  if (disc) {
    return disc.state === "aligning"
      ? { label: "ALIGNING", state: "warning" }
      : { label: "IN FLIGHT", state: "warning" };
  }

  if (gameState.stroboscopes[arrayIndex].activeUntil > gameState.elapsedTime) {
    return { label: "ACTIVE", state: "active" };
  }
  return { label: "READY", state: "idle" };
}

function updateHud() {
  const player = gameState.player;
  const playerState = !player.grounded
    ? { label: "AIRBORNE", state: "warning" }
    : Math.abs(player.velocityX) > 8
      ? { label: "MOVING", state: "active" }
      : { label: "ON PLATFORM", state: "ready" };
  const position = gameState.width > player.width
    ? Math.round(player.x / (gameState.width - player.width) * 100)
    : 0;
  const facing = player.facing < 0 ? "LEFT" : "RIGHT";

  setHudStatus(hudElements.playerState, playerState.label, playerState.state);
  setHudText(hudElements.playerDetail, `POSITION ${position}% · FACING ${facing}`);
  setHudStatus(hudElements.gearLeft, getGearBankState(0).toUpperCase(), getGearBankState(0));
  setHudStatus(hudElements.gearRight, getGearBankState(1).toUpperCase(), getGearBankState(1));

  const leftShutter = getShutterState(0);
  const rightShutter = getShutterState(1);
  setHudStatus(hudElements.shutterLeft, leftShutter.label, leftShutter.state);
  setHudStatus(hudElements.shutterRight, rightShutter.label, rightShutter.state);

  setHudText(hudElements.throughput, getSupplyThroughput().toLocaleString("en-US"));
  setHudText(hudElements.frostValue, gameState.frostValue.toLocaleString("en-US"));

  const boardingComplete = gameState.progress.boarding.filter(Boolean).length;
  const arraysComplete = gameState.progress.stroboscopes.filter(Boolean).length;
  const completed = boardingComplete + arraysComplete + Number(gameState.progress.chamber);
  const total = gameState.progress.boarding.length +
    gameState.progress.stroboscopes.length + 1;
  if (hudElements.progress.value !== completed) {
    hudElements.progress.value = completed;
  }
  setHudText(hudElements.progressLabel, `${completed} / ${total}`);
  setHudText(hudElements.gapsProgress, `BOARDING GAPS ${boardingComplete} / 2`);
  setHudText(hudElements.arraysProgress, `SHUTTER ARRAYS ${arraysComplete} / 2`);
  setHudText(
    hudElements.chamberProgress,
    gameState.progress.chamber ? "CHAMBER OPENED" : "CHAMBER LOCKED"
  );
}

function launchNearestDisc() {
  const player = gameState.player;
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const availableDiscs = gameState.discs.filter((disc) => disc.state === "idle");
  let nearestDisc = null;
  let nearestDistance = Infinity;

  for (const disc of availableDiscs) {
    const distance = Math.hypot(disc.x - playerCenterX, disc.y - playerCenterY);
    if (distance < nearestDistance) {
      nearestDisc = disc;
      nearestDistance = distance;
    }
  }

  if (!nearestDisc || nearestDistance > 82) {
    showStatus("MOVE CLOSER TO A SHUTTER DISC");
    return;
  }

  const targetIndex = player.facing < 0 ? 0 : 1;
  const target = getStroboscopePositions()[targetIndex];
  const deltaX = target.x - nearestDisc.x;
  const deltaY = target.y - nearestDisc.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  const launchSpeed = 420;

  nearestDisc.state = "flying";
  nearestDisc.originX = nearestDisc.x;
  nearestDisc.originY = nearestDisc.y;
  nearestDisc.targetIndex = targetIndex;
  nearestDisc.flightTime = 0;
  nearestDisc.velocityX = deltaX / distance * launchSpeed;
  nearestDisc.velocityY = deltaY / distance * launchSpeed;
  showStatus(`DISC LAUNCHED - ${targetIndex === 0 ? "LEFT" : "RIGHT"} ARRAY`);
}

function updateDiscs(deltaTime) {
  const surfaces = getPlatforms()
    .concat({ x: 0, y: getFloorY(), width: gameState.width })
    .sort((first, second) => first.y - second.y);
  const wallInset = Math.max(14, gameState.width * 0.055);

  for (const disc of gameState.discs) {
    if (disc.state === "flying") {
      disc.x += disc.velocityX * deltaTime;
      disc.y += disc.velocityY * deltaTime;
      disc.angle += 16 * deltaTime;
      disc.flightTime += deltaTime;

      const target = getStroboscopePositions()[disc.targetIndex];
      if (Math.hypot(disc.x - target.x, disc.y - target.y) <= target.radius + disc.radius) {
        gameState.stroboscopes[disc.targetIndex].aligned = true;
        disc.x = target.x;
        disc.y = target.y;
        disc.velocityX = 0;
        disc.velocityY = 0;
        disc.state = "aligning";
        showStatus("DISC ALIGNED - WAIT FOR SYNC");
      } else if (disc.flightTime > 2.5) {
        disc.state = "returning";
      }
    } else if (disc.state === "aligning") {
      const target = getStroboscopePositions()[disc.targetIndex];
      const array = gameState.stroboscopes[disc.targetIndex];
      const pattern = getStrobePattern();
      disc.x = target.x;
      disc.y = target.y;
      disc.angle += deltaTime * 5;

      if (pattern.syncWindow) {
        array.aligned = false;
        array.activeUntil = gameState.elapsedTime + 8;
        activateGearBank(disc.targetIndex);
        disc.state = "returning";
        gameState.progress.stroboscopes[disc.targetIndex] = true;
        recordSupply(158);
        gameState.freezeCount += 1;
        gameState.freezeEffect = {
          startedAt: gameState.elapsedTime,
          activeUntil: gameState.elapsedTime + 8,
          x: target.x,
          y: target.y
        };
        showStatus("SYNC LOCKED - FREEZE WAVE");
      }
    } else if (disc.state === "returning") {
      const deltaX = disc.originX - disc.x;
      const deltaY = disc.originY - disc.y;
      const distance = Math.hypot(deltaX, deltaY);
      const returnStep = 460 * deltaTime;

      if (distance <= returnStep) {
        disc.x = disc.originX;
        disc.y = disc.originY;
        disc.velocityX = 0;
        disc.velocityY = 0;
        disc.state = "idle";
        disc.grounded = true;
      } else {
        disc.x += deltaX / distance * returnStep;
        disc.y += deltaY / distance * returnStep;
        disc.angle += 14 * deltaTime;
      }
    } else {
      const previousBottom = disc.y + disc.radius;
      const minX = wallInset + disc.radius;
      const maxX = gameState.width - wallInset - disc.radius;

      disc.x += disc.velocityX * deltaTime;
      if (disc.x < minX || disc.x > maxX) {
        disc.x = Math.max(minX, Math.min(disc.x, maxX));
        disc.velocityX = 0;
      }

      disc.velocityY = Math.min(disc.velocityY + 1350 * deltaTime, 900);
      disc.y += disc.velocityY * deltaTime;
      disc.grounded = false;

      if (disc.velocityY >= 0) {
        for (const surface of surfaces) {
          const overlaps = disc.x + disc.radius > surface.x &&
            disc.x - disc.radius < surface.x + surface.width;
          const crossedSurface = previousBottom <= surface.y + 1 &&
            disc.y + disc.radius >= surface.y;
          if (overlaps && crossedSurface) {
            disc.y = surface.y - disc.radius;
            disc.velocityY = 0;
            disc.grounded = true;
            break;
          }
        }
      }

      if (disc.grounded) {
        const friction = 720 * deltaTime;
        disc.velocityX = Math.abs(disc.velocityX) <= friction
          ? 0
          : disc.velocityX - Math.sign(disc.velocityX) * friction;
      }
      disc.angle += disc.velocityX / disc.radius * deltaTime;
    }
  }
}

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  gameState.width = bounds.width;
  gameState.height = bounds.height;
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  gameState.player.x = Math.max(
    0,
    Math.min(gameState.player.x, gameState.width - gameState.player.width)
  );
  gameState.player.y = Math.min(
    gameState.player.y,
    getFloorY() - gameState.player.height
  );
  for (const disc of gameState.discs) {
    disc.x = Math.max(disc.radius, Math.min(disc.x, gameState.width - disc.radius));
    if (disc.state === "idle" && disc.grounded) {
      disc.y = getFloorY() - disc.radius;
    }
  }
}

function update(deltaTime) {
  const player = gameState.player;
  updateBoardingGapTimers();
  const horizontal =
    Number(gameState.keys.has("ArrowRight") || gameState.keys.has("d")) -
    Number(gameState.keys.has("ArrowLeft") || gameState.keys.has("a"));

  if (horizontal !== 0) {
    player.velocityX += horizontal * 1500 * deltaTime;
    player.velocityX = Math.max(-230, Math.min(player.velocityX, 230));
    player.facing = horizontal;
  } else {
    const friction = 1900 * deltaTime;
    player.velocityX = Math.abs(player.velocityX) <= friction
      ? 0
      : player.velocityX - Math.sign(player.velocityX) * friction;
  }

  if (gameState.jumpQueued && player.grounded) {
    player.velocityY = -790;
    player.grounded = false;
  }
  gameState.jumpQueued = false;

  if (gameState.interactQueued) {
    const doorX = gameState.width * 0.42;
    const doorY = gameState.height * 0.43;
    const playerX = player.x + player.width / 2;
    const playerY = player.y + player.height / 2;
    if (Math.hypot(playerX - doorX, playerY - doorY) < Math.min(gameState.width * 0.2, 72) + 32) {
      gameState.chamberOpen = !gameState.chamberOpen;
      if (gameState.chamberOpen) {
        gameState.progress.chamber = true;
      }
    }
  }
  gameState.interactQueued = false;

  if (gameState.launchQueued) {
    launchNearestDisc();
  }
  gameState.launchQueued = false;

  if (gameState.boardQueued) {
    attemptBoardingFreeze();
  }
  gameState.boardQueued = false;

  player.x += player.velocityX * deltaTime;
  if (player.x < 0) {
    player.x = 0;
    player.velocityX = 0;
  } else if (player.x + player.width > gameState.width) {
    player.x = gameState.width - player.width;
    player.velocityX = 0;
  }

  for (const gap of getBoardingGaps()) {
    if (gap.safeUntil > gameState.elapsedTime) {
      continue;
    }

    const overlapsGap = player.x + player.width > gap.left && player.x < gap.right;
    const overlapsGateHeight = player.y + player.height > gap.top && player.y < gap.floorY;
    if (!overlapsGap || !overlapsGateHeight) {
      continue;
    }

    const direction = player.velocityX !== 0
      ? Math.sign(player.velocityX)
      : player.x + player.width / 2 < gap.centerX ? 1 : -1;
    player.x = direction > 0 ? gap.left - player.width : gap.right;
    player.velocityX = 0;
    if (gameState.statusUntil <= gameState.elapsedTime) {
      showStatus("GAP LOCKED - PRESS G IN SAFE WINDOW");
    }
  }

  for (const disc of gameState.discs) {
    if (disc.state !== "idle" || Math.abs(player.velocityX) < 1) {
      continue;
    }

    const verticalOverlap = player.y + player.height > disc.y - disc.radius &&
      player.y < disc.y + disc.radius;
    const horizontalOverlap = player.x + player.width > disc.x - disc.radius &&
      player.x < disc.x + disc.radius;
    if (verticalOverlap && horizontalOverlap) {
      const direction = Math.sign(player.velocityX);
      disc.velocityX = direction * Math.max(130, Math.abs(player.velocityX) * 1.1);
      player.x = direction > 0
        ? disc.x - disc.radius - player.width
        : disc.x + disc.radius;
      player.velocityX = 0;
      player.x = Math.max(0, Math.min(player.x, gameState.width - player.width));
    }
  }

  const previousBottom = player.y + player.height;
  const fractures = getFrostFractures();
  player.velocityY = Math.min(player.velocityY + 1550 * deltaTime, 900);
  player.y += player.velocityY * deltaTime;
  player.grounded = false;

  if (player.velocityY >= 0) {
    const surfaces = getPlayerSurfaces(fractures);
    for (const surface of surfaces) {
      const overlaps = player.x + player.width > surface.x &&
        player.x < surface.x + surface.width;
      const crossedSurface = previousBottom <= surface.y + 1 &&
        player.y + player.height >= surface.y;
      if (overlaps && crossedSurface) {
        const fracture = fractures.find((candidate) =>
          candidate.platformIndex === surface.platformIndex &&
          Math.abs(player.x + player.width / 2 - candidate.centerX) < candidate.width / 2
        );
        if (fracture && fracture.state === "danger") {
          if (gameState.statusUntil <= gameState.elapsedTime) {
            showStatus("FROST FRACTURE - UNSAFE PLATFORM");
          }
          continue;
        }

        player.y = surface.y - player.height;
        player.velocityY = 0;
        player.grounded = true;
        break;
      }
    }
  }

  if (player.y < 0) {
    player.y = 0;
    player.velocityY = 0;
  }

  if (player.grounded && Math.abs(player.velocityX) > 8) {
    player.walkTime += deltaTime * 11;
  } else if (player.grounded) {
    player.walkTime = 0;
  }

  updateDiscs(deltaTime);
  updateGears(deltaTime);
  gameState.elapsedTime += deltaTime;
  updateHud();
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
  const freezeActive = gameState.freezeEffect.activeUntil > gameState.elapsedTime;
  const gradient = context.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, freezeActive ? "#d4ffff" : "#9bd5e2");
  gradient.addColorStop(0.12, freezeActive ? "#67b8cc" : "#426e83");
  gradient.addColorStop(0.5, "#203d52");
  gradient.addColorStop(1, "#0b1c2a");

  roundedRect(x, y, width, height, 5);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = freezeActive
    ? "rgba(171, 255, 255, 0.95)"
    : "rgba(162, 242, 255, 0.7)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "rgba(117, 230, 250, 0.65)";
  context.fillRect(x + 10, y + 3, Math.max(0, width - 20), 2);
  context.fillStyle = "#0a1925";
  context.fillRect(x + 12, y + height, Math.max(0, width - 24), 7);
}

function drawFrostFracture(fracture) {
  const isWarning = fracture.state === "warning";
  const isDanger = fracture.state === "danger";
  const warningAlpha = 0.3 + fracture.warningPulse * 0.7;
  const color = isDanger ? "#ff6382" : isWarning ? "#ffd16a" : "#91e8f4";

  context.save();
  if (isDanger) {
    context.fillStyle = "rgba(3, 10, 17, 0.96)";
    context.fillRect(fracture.x - 2, fracture.y - 2, fracture.width + 4, fracture.height + 4);
  }

  context.beginPath();
  context.moveTo(fracture.x, fracture.y + fracture.height * 0.1);
  context.lineTo(fracture.x + fracture.width * 0.23, fracture.y + fracture.height * 0.54);
  context.lineTo(fracture.x + fracture.width * 0.39, fracture.y + fracture.height * 0.26);
  context.lineTo(fracture.centerX, fracture.y + fracture.height * 0.91);
  context.lineTo(fracture.x + fracture.width * 0.67, fracture.y + fracture.height * 0.48);
  context.lineTo(fracture.x + fracture.width * 0.83, fracture.y + fracture.height * 0.73);
  context.lineTo(fracture.x + fracture.width, fracture.y + fracture.height * 0.16);
  context.strokeStyle = isWarning ? `rgba(255, 209, 106, ${warningAlpha})` : color;
  context.lineWidth = isDanger ? 2 : isWarning ? 1.8 : 1;
  context.shadowColor = color;
  context.shadowBlur = isDanger ? 10 : isWarning ? 6 * warningAlpha : 2;
  context.stroke();

  context.beginPath();
  context.moveTo(fracture.centerX, fracture.y + fracture.height * 0.46);
  context.lineTo(fracture.x + fracture.width * 0.55, fracture.y + fracture.height * 0.12);
  context.moveTo(fracture.x + fracture.width * 0.23, fracture.y + fracture.height * 0.54);
  context.lineTo(fracture.x + fracture.width * 0.12, fracture.y + fracture.height * 0.94);
  context.stroke();
  context.shadowBlur = 0;

  if (isWarning || isDanger) {
    context.fillStyle = isWarning
      ? `rgba(255, 209, 106, ${warningAlpha})`
      : "#ff8297";
    context.font = "700 7px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(isDanger ? "UNSAFE" : "WARN", fracture.centerX, fracture.y - 5);
    context.textAlign = "left";
  }
  context.restore();
}

function drawBoardingBarrier(gap) {
  if (gap.safeUntil > gameState.elapsedTime) {
    return;
  }

  const safe = isBoardingWindowOpen(gap.index);
  const failed = gap.feedback === "miss" && gap.feedbackUntil > gameState.elapsedTime;
  const color = failed ? "#ff6382" : safe ? "#8affdc" : "#51a2b7";
  const barrier = context.createLinearGradient(gap.centerX - 7, 0, gap.centerX + 7, 0);
  barrier.addColorStop(0, "rgba(12, 41, 58, 0.1)");
  barrier.addColorStop(0.5, failed ? "rgba(255, 65, 103, 0.55)" : safe
    ? "rgba(94, 255, 213, 0.4)"
    : "rgba(71, 189, 218, 0.28)");
  barrier.addColorStop(1, "rgba(12, 41, 58, 0.1)");

  context.save();
  context.fillStyle = barrier;
  context.fillRect(gap.centerX - 7, gap.top, 14, gap.floorY - gap.top);
  context.shadowColor = color;
  context.shadowBlur = failed ? 18 : safe ? 14 : 6;
  context.strokeStyle = color;
  context.lineWidth = failed ? 3 : 2;
  context.beginPath();
  context.moveTo(gap.centerX, gap.top);
  context.lineTo(gap.centerX, gap.floorY);
  context.stroke();
  context.shadowBlur = 0;

  const span = Math.max(1, gap.floorY - gap.top);
  for (let marker = 0; marker < 6; marker += 1) {
    const markerY = gap.top + ((marker * 37 + gameState.elapsedTime * 88) % span);
    context.fillStyle = color;
    context.fillRect(gap.centerX - 4, markerY, 8, 3);
  }

  context.strokeStyle = failed ? "rgba(255, 111, 139, 0.85)" : "rgba(120, 223, 239, 0.5)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(gap.left, gap.top);
  context.lineTo(gap.left, gap.floorY);
  context.moveTo(gap.right, gap.top);
  context.lineTo(gap.right, gap.floorY);
  context.stroke();

  context.fillStyle = color;
  context.font = "600 7px system-ui, sans-serif";
  context.textAlign = "center";
  context.fillText(failed ? "MISSED" : safe ? "SAFE WINDOW" : "WAIT", gap.centerX, gap.top + 13);
  context.textAlign = "left";
  context.restore();
}

function drawBoardingGapSurface(gap) {
  const isOpen = gap.safeUntil > gameState.elapsedTime;
  const failed = gap.feedback === "miss" && gap.feedbackUntil > gameState.elapsedTime;
  const pit = context.createLinearGradient(0, gap.floorY, 0, gameState.height);
  pit.addColorStop(0, "#020a12");
  pit.addColorStop(1, "#071522");
  context.fillStyle = pit;
  context.fillRect(gap.left, gap.floorY - 1, gap.width, gameState.height - gap.floorY + 1);
  context.strokeStyle = failed ? "rgba(255, 99, 130, 0.9)" : "rgba(117, 226, 243, 0.45)";
  context.lineWidth = 1;
  context.strokeRect(gap.left, gap.floorY, gap.width, gameState.height - gap.floorY);

  if (isOpen) {
    const bridge = context.createLinearGradient(0, gap.floorY - 6, 0, gap.floorY + 5);
    bridge.addColorStop(0, "#d5ffff");
    bridge.addColorStop(0.35, "#4fe6ef");
    bridge.addColorStop(1, "#167a99");
    context.shadowColor = "#62faff";
    context.shadowBlur = 14;
    context.fillStyle = bridge;
    context.fillRect(gap.left - 3, gap.floorY - 5, gap.width + 6, 10);
    context.shadowBlur = 0;
    context.fillStyle = "rgba(224, 255, 255, 0.85)";
    context.fillRect(gap.left + 5, gap.floorY - 4, gap.width - 10, 2);
  } else {
    context.fillStyle = failed ? "#ff6382" : "#8faab6";
    context.font = "600 7px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(failed ? "RETRY G" : "G + SAFE", gap.centerX, gap.floorY + 17);
    context.textAlign = "left";
  }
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
  const freezeActive = gameState.freezeEffect.activeUntil > gameState.elapsedTime;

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
  context.fillText(gameState.frostValue.toLocaleString("en-US"), x + 10, y + 44);
  context.fillStyle = "#82aebe";
  context.font = "9px system-ui, sans-serif";
  context.fillText(freezeActive ? "CRYO TEMP  -203°C" : "CRYO TEMP  -196°C", x + 10, y + 62);

  roundedRect(x + 10, y + 75, 96, 5, 3);
  context.fillStyle = "#183847";
  context.fill();
  roundedRect(x + 10, y + 75, freezeActive ? 92 : 82, 5, 3);
  context.fillStyle = "#55e5ee";
  context.fill();
  context.fillStyle = "#71cbd9";
  context.font = "8px system-ui, sans-serif";
  context.fillText("STABILITY", x + 10, y + 98);
  context.fillStyle = "#b5faff";
  context.textAlign = "right";
  context.fillText(freezeActive ? "100%" : "98.6%", x + 106, y + 98);
  context.textAlign = "left";
}

function drawShutterPanel() {
  const x = 12;
  const y = 104;
  const width = Math.min(140, gameState.width - 24);
  const activeCount = gameState.stroboscopes.filter(
    (array) => array.activeUntil > gameState.elapsedTime
  ).length;
  const frozenGearCount = gameState.gears.filter((gear) => gear.state === "frozen").length;
  const synchronizedGearCount = gameState.gears.filter(
    (gear) => gear.state === "synchronized"
  ).length;
  const activeGearBanks = new Set(
    gameState.gears
      .filter((gear) => gear.state !== "spinning")
      .map((gear) => gear.arrayIndex)
  ).size;
  const hasAlignedDisc = gameState.discs.some((disc) => disc.state === "aligning");
  const freezeActive = gameState.freezeEffect.activeUntil > gameState.elapsedTime;
  const pattern = getStrobePattern();
  const playerCenterX = gameState.player.x + gameState.player.width / 2;
  const nearbyGap = getBoardingGaps().reduce((nearest, gap) => {
    const distance = Math.abs(gap.centerX - playerCenterX);
    return !nearest || distance < nearest.distance ? { gap, distance } : nearest;
  }, null);
  const nearGap = nearbyGap && nearbyGap.distance <= 78;
  const safeBoardingWindow = nearGap && isBoardingWindowOpen(nearbyGap.gap.index);

  roundedRect(x, y, width, 120, 8);
  context.fillStyle = "rgba(5, 23, 36, 0.94)";
  context.fill();
  context.strokeStyle = "rgba(71, 218, 245, 0.55)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#75dff0";
  context.font = "600 8px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText("SHUTTER SYSTEM", x + 10, y + 17);
  context.letterSpacing = "0px";
  context.fillStyle = "#b5dce7";
  context.font = "8px system-ui, sans-serif";
  context.fillText("PUSH DISC TO MOVE", x + 10, y + 38);
  context.fillText("FACE ARRAY  +  F", x + 10, y + 52);
  context.fillText("G FREEZE AT SAFE", x + 10, y + 66);

  context.fillStyle = "#6b95a5";
  context.font = "600 7px system-ui, sans-serif";
  context.letterSpacing = "0.7px";
  context.fillText(
    pattern.slot === 3
      ? `SYNC FLASH  ${activeCount}/2`
      : `ARRAYS ${activeCount}/2  GEARS ${activeGearBanks}/2`,
    x + 10,
    y + 84,
    width - 18
  );
  context.letterSpacing = "0px";
  if (frozenGearCount > 0) {
    context.fillStyle = "#baffff";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText("GEARS FROZEN", x + 10, y + 106, width - 18);
  } else if (synchronizedGearCount > 0) {
    context.fillStyle = "#aaffff";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText("GEARS SYNCHRONIZED", x + 10, y + 106, width - 18);
  } else if (freezeActive) {
    context.fillStyle = "#aaffff";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText("FREEZE WAVE ACTIVE", x + 10, y + 106, width - 18);
  } else if (hasAlignedDisc) {
    context.fillStyle = "#aaffff";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText(
      pattern.syncWindow ? "SYNC WINDOW - LOCKED" : "DISC ALIGNED - WAIT",
      x + 10,
      y + 106,
      width - 18
    );
  } else if (gameState.statusUntil > gameState.elapsedTime) {
    context.fillStyle = "#9ff8ff";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText(gameState.statusMessage, x + 10, y + 106, width - 18);
  } else if (safeBoardingWindow) {
    context.fillStyle = "#9effd7";
    context.font = "600 7px system-ui, sans-serif";
    context.fillText("WINDOW OPEN - PRESS G", x + 10, y + 106, width - 18);
  } else if (nearGap) {
    context.fillStyle = "#6b95a5";
    context.font = "7px system-ui, sans-serif";
    context.fillText("WAIT FOR SAFE WINDOW", x + 10, y + 106, width - 18);
  } else {
    context.fillStyle = "#6b95a5";
    context.font = "7px system-ui, sans-serif";
    context.fillText("G TO BOARD GAPS", x + 10, y + 106);
  }
}

function drawGear(gear) {
  const { x, y } = getGearPosition(gear);
  const isFrozen = gear.state === "frozen";
  const isSynchronized = gear.state === "synchronized";
  const color = isFrozen
    ? { light: "#edffff", dark: "#3fbbd0", edge: "#c5ffff", hub: "#78f7ff" }
    : isSynchronized
      ? { light: "#b9fbff", dark: "#286b83", edge: "#74edff", hub: "#43d7f0" }
      : { light: "#9bc5d1", dark: "#244858", edge: "#6d9dab", hub: "#193c4b" };

  context.save();
  context.translate(x, y);
  context.rotate(gear.angle);
  context.shadowColor = isFrozen ? "#d7ffff" : "#51e4fb";
  context.shadowBlur = isFrozen ? 18 : isSynchronized ? 13 : 4;

  context.beginPath();
  for (let point = 0; point < gear.teeth * 4; point += 1) {
    const radius = point % 4 === 1 || point % 4 === 2
      ? gear.radius
      : gear.radius * 0.78;
    const angle = point / (gear.teeth * 4) * Math.PI * 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (point === 0) {
      context.moveTo(px, py);
    } else {
      context.lineTo(px, py);
    }
  }
  context.closePath();

  const metal = context.createLinearGradient(-gear.radius, -gear.radius, gear.radius, gear.radius);
  metal.addColorStop(0, color.light);
  metal.addColorStop(0.48, "#5e93a3");
  metal.addColorStop(1, color.dark);
  context.fillStyle = metal;
  context.fill();
  context.strokeStyle = color.edge;
  context.lineWidth = isFrozen ? 1.8 : 1;
  context.stroke();
  context.shadowBlur = 0;

  context.beginPath();
  context.arc(0, 0, gear.radius * 0.62, 0, Math.PI * 2);
  context.strokeStyle = "rgba(10, 34, 47, 0.9)";
  context.lineWidth = Math.max(1.5, gear.radius * 0.12);
  context.stroke();

  for (let spoke = 0; spoke < 3; spoke += 1) {
    context.save();
    context.rotate(spoke * Math.PI * 2 / 3);
    context.fillStyle = color.dark;
    context.fillRect(-gear.radius * 0.09, -gear.radius * 0.55, gear.radius * 0.18, gear.radius * 0.36);
    context.restore();
  }

  context.beginPath();
  context.arc(0, 0, gear.radius * 0.28, 0, Math.PI * 2);
  context.fillStyle = color.hub;
  context.fill();
  context.strokeStyle = "#d5ffff";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawStroboscope(array, target, index) {
  const isActive = array.activeUntil > gameState.elapsedTime;
  const pattern = getStrobePattern();
  const pulse = isActive ? 0.7 + Math.sin(gameState.elapsedTime * 12) * 0.3 : 0.35;

  context.save();
  context.translate(target.x, target.y);
  context.shadowColor = isActive ? "#7affff" : "#3887a1";
  context.shadowBlur = isActive ? 18 * pulse : pattern.flashOn ? 7 : 2;
  roundedRect(-17, -25, 34, 50, 6);
  context.fillStyle = "#0a1c29";
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = isActive ? "#9affff" : "#47778a";
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = "#234656";
  roundedRect(-11, -18, 22, 36, 4);
  context.fill();
  for (let light = 0; light < 3; light += 1) {
    const lightY = -11 + light * 11;
    const selected = pattern.slot === 3 || pattern.slot === light;
    const illuminated = selected && pattern.flashOn;
    context.beginPath();
    context.arc(0, lightY, 3.2, 0, Math.PI * 2);
    context.fillStyle = illuminated
      ? isActive ? `rgba(171, 255, 255, ${pulse})` : "#8cecff"
      : "#385568";
    context.shadowColor = "#7affff";
    context.shadowBlur = illuminated ? 8 : 0;
    context.fill();
    context.shadowBlur = 0;
  }
  context.fillStyle = array.aligned ? "#c4ffff" : isActive ? "#aaffff" : "#79aabc";
  context.font = "600 6px system-ui, sans-serif";
  context.textAlign = "center";
  context.fillText(array.aligned ? "LOCK" : pattern.slot === 3 ? "SYNC" : index === 0 ? "L" : "R", 0, 34);
  context.restore();
}

function drawShutterDisc(disc) {
  context.save();
  context.translate(disc.x, disc.y);
  context.rotate(disc.angle);
  context.shadowColor = disc.state === "flying" ? "#8cffff" : "#43d9f0";
  context.shadowBlur = disc.state === "flying" ? 22 : 8;

  const metal = context.createRadialGradient(-5, -6, 2, 0, 0, disc.radius);
  metal.addColorStop(0, "#e1fbff");
  metal.addColorStop(0.35, "#81b8c8");
  metal.addColorStop(0.72, "#315d70");
  metal.addColorStop(1, "#102838");
  context.beginPath();
  context.arc(0, 0, disc.radius, 0, Math.PI * 2);
  context.fillStyle = metal;
  context.fill();
  context.strokeStyle = disc.state === "flying" ? "#c9ffff" : "#8bc8d8";
  context.lineWidth = 2;
  context.stroke();
  context.shadowBlur = 0;

  context.beginPath();
  context.arc(0, 0, disc.radius * 0.72, 0, Math.PI * 2);
  context.strokeStyle = "rgba(11, 42, 59, 0.85)";
  context.lineWidth = 2;
  context.stroke();

  for (let blade = 0; blade < 3; blade += 1) {
    context.save();
    context.rotate(blade * Math.PI * 2 / 3);
    context.beginPath();
    context.moveTo(0, -3);
    context.lineTo(disc.radius * 0.62, -disc.radius * 0.36);
    context.lineTo(disc.radius * 0.46, 1);
    context.closePath();
    context.fillStyle = disc.state === "flying" ? "#c9ffff" : "#9ed5e0";
    context.fill();
    context.restore();
  }

  context.beginPath();
  context.arc(0, 0, 4, 0, Math.PI * 2);
  context.fillStyle = "#1a5268";
  context.fill();
  context.strokeStyle = "#d6ffff";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawFreezeEffect() {
  const effect = gameState.freezeEffect;
  if (effect.activeUntil <= gameState.elapsedTime) {
    return;
  }

  const age = Math.max(0, gameState.elapsedTime - effect.startedAt);
  const remaining = Math.max(
    0,
    (effect.activeUntil - gameState.elapsedTime) /
      (effect.activeUntil - effect.startedAt)
  );
  const maxRadius = Math.max(gameState.width, gameState.height) * 0.9;

  context.save();
  context.fillStyle = `rgba(94, 218, 255, ${0.1 * remaining})`;
  context.fillRect(0, 0, gameState.width, gameState.height);

  for (let ring = 0; ring < 2; ring += 1) {
    const progress = (age / 1.35 + ring * 0.5) % 1;

    context.beginPath();
    context.arc(effect.x, effect.y, 12 + maxRadius * progress, 0, Math.PI * 2);
    context.strokeStyle = `rgba(159, 249, 255, ${(1 - progress) * 0.78 * remaining})`;
    context.lineWidth = 2 + (1 - progress) * 3;
    context.shadowColor = "#8ffaff";
    context.shadowBlur = 12;
    context.stroke();
    context.shadowBlur = 0;
  }

  roundedRect(3, 3, gameState.width - 6, gameState.height - 6, 12);
  context.strokeStyle = `rgba(151, 252, 255, ${0.6 * remaining})`;
  context.lineWidth = 2;
  context.stroke();

  for (let flake = 0; flake < 16; flake += 1) {
    const angle = flake * 2.4;
    const distance = (age * 115 + flake * 41) % maxRadius;
    const x = effect.x + Math.cos(angle) * distance;
    const y = effect.y + Math.sin(angle) * distance;
    if (x < 0 || x > gameState.width || y < 0 || y > gameState.height) {
      continue;
    }
    context.fillStyle = `rgba(214, 255, 255, ${0.45 * remaining})`;
    context.fillRect(x, y, 2, 2);
  }
  context.restore();
}

function drawPlayer() {
  const player = gameState.player;
  const centerX = player.x + player.width / 2;
  const bob = player.grounded && Math.abs(player.velocityX) < 8
    ? Math.sin(gameState.elapsedTime * 3) * 1.2
    : 0;
  const stride = player.grounded
    ? Math.sin(player.walkTime) * Math.min(5, Math.abs(player.velocityX) / 45)
    : 0;

  context.save();
  context.globalAlpha = player.grounded ? 0.24 : 0.12;
  context.fillStyle = "#50e4f5";
  context.beginPath();
  context.ellipse(
    centerX,
    player.y + player.height + 2,
    player.width * (player.grounded ? 0.7 : 0.42),
    4,
    0,
    0,
    Math.PI * 2
  );
  context.fill();
  context.restore();

  context.save();
  context.translate(centerX, player.y + player.height / 2 + bob);
  context.scale(player.facing, 1);

  const bodyGradient = context.createLinearGradient(-10, -5, 9, 18);
  bodyGradient.addColorStop(0, "#d5ffff");
  bodyGradient.addColorStop(0.42, "#66d9e8");
  bodyGradient.addColorStop(1, "#276b88");
  context.shadowColor = "#52ecff";
  context.shadowBlur = 14;
  roundedRect(-9, -5, 18, 22, 6);
  context.fillStyle = bodyGradient;
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "#c9ffff";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#163c52";
  roundedRect(-6, 1, 12, 8, 3);
  context.fill();
  context.fillStyle = "#8ffbff";
  context.fillRect(-2, 4, 4, 2);

  context.strokeStyle = "#a8f8ff";
  context.lineWidth = 4;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(-5, 17);
  context.lineTo(-5 - stride, 20);
  context.moveTo(5, 17);
  context.lineTo(5 + stride, 20);
  context.stroke();

  context.strokeStyle = "#28546b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-8, 0);
  context.lineTo(-11, 8);
  context.moveTo(8, 0);
  context.lineTo(11, 7);
  context.stroke();

  context.shadowColor = "#8cfaff";
  context.shadowBlur = 8;
  context.beginPath();
  context.arc(0, -11, 8, 0, Math.PI * 2);
  context.fillStyle = "#bdfbff";
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "#e6ffff";
  context.lineWidth = 1;
  context.stroke();
  context.beginPath();
  context.ellipse(2, -11, 4.5, 5, 0, -0.5, Math.PI * 1.5);
  context.fillStyle = "#1b536a";
  context.fill();
  context.fillStyle = "#b5ffff";
  context.beginPath();
  context.arc(3, -12, 1.2, 0, Math.PI * 2);
  context.fill();
  context.restore();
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

  for (const gap of getBoardingGaps()) {
    drawBoardingBarrier(gap);
  }

  const doorX = width * 0.42;
  const doorY = height * 0.43;
  const doorRadius = Math.min(width * 0.2, 72);
  context.beginPath();
  context.arc(doorX, doorY, doorRadius, 0, Math.PI * 2);
  context.fillStyle = gameState.chamberOpen
    ? "rgba(26, 91, 111, 0.62)"
    : "rgba(8, 24, 37, 0.55)";
  context.fill();
  context.strokeStyle = gameState.chamberOpen
    ? "rgba(106, 246, 255, 0.8)"
    : "rgba(109, 217, 239, 0.28)";
  context.lineWidth = gameState.chamberOpen ? 10 : 8;
  context.stroke();
  context.beginPath();
  context.arc(doorX, doorY, doorRadius - 12, 0, Math.PI * 2);
  context.strokeStyle = "rgba(170, 243, 250, 0.14)";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = gameState.chamberOpen ? "#b7fbff" : "rgba(180, 246, 255, 0.5)";
  context.font = "600 8px system-ui, sans-serif";
  context.textAlign = "center";
  context.letterSpacing = "1px";
  context.fillText(gameState.chamberOpen ? "CHAMBER OPEN" : "CRYO CHAMBER", doorX, doorY + 3);
  context.textAlign = "left";
  context.letterSpacing = "0px";

  const playerCenterX = gameState.player.x + gameState.player.width / 2;
  const playerCenterY = gameState.player.y + gameState.player.height / 2;
  const canInteract = Math.hypot(playerCenterX - doorX, playerCenterY - doorY) < doorRadius + 32;
  if (canInteract) {
    context.fillStyle = "rgba(4, 20, 32, 0.9)";
    roundedRect(doorX - 58, doorY + doorRadius + 12, 116, 17, 5);
    context.fill();
    context.strokeStyle = "rgba(101, 229, 248, 0.55)";
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = "#bafaff";
    context.font = "600 8px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(
      gameState.chamberOpen ? "E  CLOSE CHAMBER" : "E  OPEN CHAMBER",
      doorX,
      doorY + doorRadius + 23
    );
    context.textAlign = "left";
  }

  drawFrostConsole();
  drawShutterPanel();

  const platforms = getPlatforms();
  drawPlatform(platforms[0].x, platforms[0].y, platforms[0].width, 15);
  drawPlatform(platforms[1].x, platforms[1].y, platforms[1].width, 15);
  drawPlatform(platforms[2].x, platforms[2].y, platforms[2].width, 18);
  for (const fracture of getFrostFractures()) {
    drawFrostFracture(fracture);
  }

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

  for (const gap of getBoardingGaps()) {
    drawBoardingGapSurface(gap);
  }

  for (const gear of gameState.gears) {
    drawGear(gear);
  }

  const stroboscopePositions = getStroboscopePositions();
  gameState.stroboscopes.forEach((array, index) => {
    drawStroboscope(array, stroboscopePositions[index], index);
  });
  for (const disc of gameState.discs) {
    drawShutterDisc(disc);
  }

  drawPlayer();
  drawFreezeEffect();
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

function createShutterDisc(xRatio, angle) {
  return {
    x: gameState.width * xRatio,
    y: getFloorY() - 18,
    radius: 18,
    velocityX: 0,
    velocityY: 0,
    angle,
    state: "idle",
    grounded: true,
    originX: 0,
    originY: 0,
    targetIndex: -1,
    flightTime: 0
  };
}

const controlKeys = new Set([
  "ArrowUp",
  "ArrowLeft",
  "ArrowRight",
  "w",
  "a",
  "d",
  " ",
  "e",
  "f",
  "g"
]);
const jumpKeys = new Set(["ArrowUp", "w", " "]);

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (controlKeys.has(key)) {
    event.preventDefault();
    if (!gameState.keys.has(key) && jumpKeys.has(key)) {
      gameState.jumpQueued = true;
    }
    if (!gameState.keys.has(key) && key === "e") {
      gameState.interactQueued = true;
    }
    if (!gameState.keys.has(key) && key === "f") {
      gameState.launchQueued = true;
    }
    if (!gameState.keys.has(key) && key === "g") {
      gameState.boardQueued = true;
    }
    gameState.keys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  gameState.keys.delete(key);
});

window.addEventListener("blur", () => {
  gameState.keys.clear();
  gameState.jumpQueued = false;
  gameState.interactQueued = false;
  gameState.launchQueued = false;
  gameState.boardQueued = false;
});
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
gameState.discs = [
  createShutterDisc(0.42, 0.2),
  createShutterDisc(0.64, -0.25)
];
gameState.gears = createGears();
gameState.player.x = gameState.width * 0.16;
gameState.player.y = getFloorY() - gameState.player.height;
gameState.player.grounded = true;
updateHud();
window.requestAnimationFrame(gameLoop);
const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const REQUIRED_GEAR_COUNT = 2;
const OUTPUT_CHUTE_COUNT = 2;
const MAX_DISPLAYED_CHUTE_THROUGHPUT = 500;
const SHUTTER_LAUNCH_SPEED = 420;
const LEVEL_2_GEAR_SPEED_MULTIPLIER = 1.7;
const LEVEL_2_SYNC_WINDOW_PHASE = 0.28;
const LEVEL_2_LAUNCH_TIMING_BUFFER = 0.05;
const LEVEL_2_SEQUENCE_WINDOW = 5;
const LEVEL_2_DUAL_LOCK_DURATION = 2;
const LEVEL_2_CHUTE_TARGET = 300;
const LEVEL_2_BALANCE_TOLERANCE = 0.05;
const LEVEL_3_GEAR_SPEED_MULTIPLIER = 2.1;
const LEVEL_3_SYNC_WINDOW_PHASE = 0.36;
const LEVEL_3_LAUNCH_TIMING_BUFFER = 0.05;
const LEVEL_3_BEAT_DURATION = 0.5;
const LEVEL_3_ACTIVE_DURATION = 14;
const LEVEL_3_TRI_LOCK_DURATION = 2;
const LEVEL_3_FRACTURE_STABILIZE_DURATION = 6;
const LEVEL_3_FRACTURE_PLATFORMS = [0, 1, 2, 3, 4];
const LEVEL_4_GEAR_SPEED_MULTIPLIER = 2.65;
const LEVEL_4_SYNC_WINDOW_PHASE = 0.28;
const LEVEL_4_LAUNCH_TIMING_BUFFER = 0.04;
const LEVEL_4_BEAT_DURATION = 0.38;
const LEVEL_4_ACTIVE_DURATION = 16;
const LEVEL_4_QUAD_LOCK_DURATION = 2.5;
const LEVEL_4_CHUTE_TARGET = 420;
const LEVEL_4_BALANCE_TOLERANCE = 0.04;
const LEVEL_4_GEAR_PUMP_RATE = 15;
const LEVEL_4_FRACTURE_STABILIZE_DURATION = 4.5;
const LEVEL_4_FRACTURE_PLATFORMS = [0, 1, 2, 3, 4, 5];
const hudElements = {
  playerState: document.querySelector("#hud-player-state"),
  playerDetail: document.querySelector("#hud-player-detail"),
  gearState: document.querySelector("#hud-gear-state"),
  gearDetail: document.querySelector("#hud-gear-detail"),
  arrayState: document.querySelector("#hud-array-state"),
  arrayDetail: document.querySelector("#hud-array-detail"),
  tutorialStep: document.querySelector("#hud-tutorial-step"),
  levelHeading: document.querySelector("#hud-level-heading"),
  progress: document.querySelector("#hud-level-progress"),
  progressLabel: document.querySelector("#hud-progress-label"),
  alignmentProgress: document.querySelector("#hud-alignment-progress"),
  freezeProgress: document.querySelector("#hud-freeze-progress"),
  crossingProgress: document.querySelector("#hud-crossing-progress"),
  totalThroughput: document.querySelector("#hud-total-throughput"),
  chuteRates: [
    document.querySelector("#hud-chute-a-rate"),
    document.querySelector("#hud-chute-b-rate")
  ],
  chuteProgress: [
    document.querySelector("#hud-chute-a-progress"),
    document.querySelector("#hud-chute-b-progress")
  ],
  distributionStatus: document.querySelector("#hud-distribution-status"),
  fractureState: document.querySelector("#hud-fracture-state"),
  fractureDetail: document.querySelector("#hud-fracture-detail"),
  instructions: document.querySelector("#hud-tutorial-instructions"),
  completion: document.querySelector("#level-completion"),
  completionTitle: document.querySelector("#completion-title"),
  completionDetail: document.querySelector("#completion-detail"),
  completionUnlock: document.querySelector("#completion-unlock"),
  enterLevel2: document.querySelector("#enter-level-2"),
  enterLevel3: document.querySelector("#enter-level-3"),
  enterLevel4: document.querySelector("#enter-level-4"),
  headerBay: document.querySelector("#header-bay-label"),
  headerLevel: document.querySelector("#header-level-label"),
  headerScore: document.querySelector("#header-score"),
  headerIntegrity: document.querySelector("#header-integrity"),
  btnMenu: document.querySelector("#btn-menu"),
  btnPause: document.querySelector("#btn-pause"),
  btnRestart: document.querySelector("#btn-restart"),
  btnMute: document.querySelector("#btn-mute"),
  mainMenu: document.querySelector("#main-menu"),
  gameHud: document.querySelector("#game-hud"),
  btnPlayCampaign: document.querySelector("#btn-play-campaign"),
  menuClearedSummary: document.querySelector("#menu-cleared-summary"),
  menuBestScore: document.querySelector("#menu-best-score"),
  levelCards: [1, 2, 3, 4].map((level) => document.querySelector(`#select-level-${level}`)),
  levelBadges: [1, 2, 3, 4].map((level) => document.querySelector(`#level-badge-${level}`)),
  overlay: document.querySelector("#game-overlay"),
  overlayTag: document.querySelector("#overlay-tag"),
  overlayTitle: document.querySelector("#overlay-title"),
  overlayDetail: document.querySelector("#overlay-detail"),
  overlayScore: document.querySelector("#overlay-score"),
  overlayPrimary: document.querySelector("#overlay-primary"),
  overlaySecondary: document.querySelector("#overlay-secondary"),
  overlayMenu: document.querySelector("#overlay-menu")
};

const PROGRESS_STORAGE_KEY = "cryo_vault_progress_v1";

const gameState = {
  screen: "menu",
  currentLevel: 1,
  width: 0,
  height: 0,
  elapsedTime: 0,
  lastFrameTime: 0,
  running: true,
  paused: false,
  muted: false,
  failed: false,
  victory: false,
  failureReason: "",
  score: 0,
  bestScore: 0,
  clearedLevels: { 1: false, 2: false, 3: false, 4: false },
  levelStartScore: 0,
  integrity: 100,
  keys: new Set(),
  jumpQueued: false,
  interactQueued: false,
  launchQueued: false,
  boardQueued: false,
  chamberOpen: false,
  discs: [],
  gears: [],
  boardingGaps: [],
  stroboscopes: [
    { side: "right", activeUntil: 0, aligned: false }
  ],
  frostValue: 9842,
  supplyEvents: [],
  outputChutes: Array.from({ length: OUTPUT_CHUTE_COUNT }, () => ({ flashUntil: 0 })),
  nextChuteForRemainder: 0,
  freezeCount: 0,
  fractureCycleStartedAt: null,
  levelComplete: false,
  level2Unlocked: false,
  level2Complete: false,
  level3Unlocked: false,
  level3Complete: false,
  level4Unlocked: false,
  level4Complete: false,
  level2Performance: null,
  level3Performance: null,
  level4Performance: null,
  progress: {
    aligned: false,
    frozen: false,
    safeCrossing: false,
    level2Systems: [false, false],
    level2Sequence: {
      step: 0,
      leftSyncedAt: 0,
      dualLockStartedAt: 0
    },
    level3Systems: [false, false, false],
    level3TriLockStartedAt: 0,
    level4Systems: [false, false, false, false],
    level4QuadLockStartedAt: 0,
    level4QuadLocked: false
  },
  freezeEffect: {
    startedAt: 0,
    activeUntil: 0,
    x: 0,
    y: 0
  },
  fractureNodes: [],
  fractureScheduler: {
    nextPatternAt: 1.4,
    activePattern: "STANDBY",
    lastPatternIndex: -1,
    breachCount: 0,
    lastBreachAt: -10,
    safeCrossings: 0
  },
  fractureImpact: {
    x: 0,
    y: 0,
    activeUntil: 0
  },
  gearPumpAccumulators: [0, 0, 0, 0],
  lastVentHitAt: -10,
  floatingPopups: [],
  screenShake: {
    intensity: 0,
    until: 0
  },
  transition: {
    label: "",
    sublabel: "",
    startedAt: -10,
    until: -10
  },
  needsStaticRender: true,
  supplyCacheVersion: 0,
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

let audioContext = null;

function getAudioContext() {
  if (gameState.muted || typeof window === "undefined") {
    return null;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!audioContext) {
    try {
      audioContext = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

function playTone(ctx, startOffset, duration, startFreq, endFreq, type, gainPeak) {
  const now = ctx.currentTime + startOffset;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startFreq, now);
  if (endFreq !== startFreq) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playSoundEffect(effect) {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    if (effect === "launch") {
      playTone(ctx, 0, 0.11, 240, 560, "triangle", 0.08);
    } else if (effect === "freeze") {
      playTone(ctx, 0, 0.18, 523.25, 523.25, "sine", 0.08);
      playTone(ctx, 0.04, 0.2, 659.25, 659.25, "sine", 0.07);
      playTone(ctx, 0.08, 0.24, 1046.5, 1046.5, "sine", 0.06);
    } else if (effect === "miss") {
      playTone(ctx, 0, 0.16, 185, 110, "sawtooth", 0.06);
    } else if (effect === "fracture") {
      playTone(ctx, 0, 0.2, 310, 72, "sawtooth", 0.09);
      playTone(ctx, 0.02, 0.15, 160, 58, "square", 0.05);
    } else if (effect === "levelComplete") {
      playTone(ctx, 0, 0.12, 523.25, 523.25, "triangle", 0.08);
      playTone(ctx, 0.1, 0.12, 659.25, 659.25, "triangle", 0.08);
      playTone(ctx, 0.2, 0.14, 783.99, 783.99, "triangle", 0.08);
      playTone(ctx, 0.3, 0.28, 1046.5, 1046.5, "sine", 0.09);
    } else if (effect === "victory") {
      playTone(ctx, 0, 0.12, 523.25, 523.25, "triangle", 0.08);
      playTone(ctx, 0.09, 0.12, 659.25, 659.25, "triangle", 0.08);
      playTone(ctx, 0.18, 0.12, 783.99, 783.99, "triangle", 0.08);
      playTone(ctx, 0.27, 0.12, 987.77, 987.77, "triangle", 0.08);
      playTone(ctx, 0.36, 0.36, 1046.5, 1318.5, "sine", 0.1);
    } else if (effect === "fail") {
      playTone(ctx, 0, 0.18, 340, 220, "sawtooth", 0.08);
      playTone(ctx, 0.16, 0.28, 210, 95, "sawtooth", 0.08);
    } else if (effect === "click") {
      playTone(ctx, 0, 0.05, 660, 720, "sine", 0.05);
    }
  } catch {
    // Audio playback may fail if blocked by browser policy.
  }
}

function loadSavedProgress() {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw);
    if (Number.isFinite(parsed.bestScore)) {
      gameState.bestScore = Math.max(0, Math.round(parsed.bestScore));
    }
    if (parsed.clearedLevels && typeof parsed.clearedLevels === "object") {
      for (const level of [1, 2, 3, 4]) {
        gameState.clearedLevels[level] = Boolean(parsed.clearedLevels[level]);
      }
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

function saveProgress() {
  try {
    window.localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        bestScore: gameState.bestScore,
        clearedLevels: gameState.clearedLevels
      })
    );
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

function markLevelCleared(level) {
  gameState.clearedLevels[level] = true;
  if (gameState.score > gameState.bestScore) {
    gameState.bestScore = gameState.score;
  }
  saveProgress();
  updateMainMenuUi();
}

function updateMainMenuUi() {
  const clearedCount = [1, 2, 3, 4].filter((lvl) => gameState.clearedLevels[lvl]).length;
  if (hudElements.menuClearedSummary) {
    setHudText(hudElements.menuClearedSummary, `${clearedCount} / 4 SECTORS CLEARED`);
  }
  if (hudElements.menuBestScore) {
    setHudText(hudElements.menuBestScore, `BEST SCORE ${gameState.bestScore.toLocaleString("en-US")}`);
  }
  const nextSector = [1, 2, 3, 4].find((lvl) => !gameState.clearedLevels[lvl]) || 1;
  if (hudElements.btnPlayCampaign) {
    setHudText(
      hudElements.btnPlayCampaign,
      clearedCount === 0
        ? "START CAMPAIGN (LEVEL 01)"
        : clearedCount === 4
          ? "REPLAY CAMPAIGN (LEVEL 01)"
          : `CONTINUE CAMPAIGN (LEVEL 0${nextSector})`
    );
  }
  for (let index = 0; index < 4; index += 1) {
    const level = index + 1;
    const cleared = Boolean(gameState.clearedLevels[level]);
    const card = hudElements.levelCards[index];
    const badge = hudElements.levelBadges[index];
    if (card) {
      card.dataset.cleared = String(cleared);
    }
    if (badge) {
      setHudText(badge, cleared ? "CLEARED" : "AVAILABLE");
    }
  }
}

function openMainMenu() {
  gameState.screen = "menu";
  gameState.paused = false;
  gameState.failed = false;
  gameState.victory = false;
  gameState.keys.clear();
  gameState.jumpQueued = false;
  gameState.launchQueued = false;
  if (hudElements.mainMenu) {
    hudElements.mainMenu.hidden = false;
  }
  if (hudElements.gameHud) {
    hudElements.gameHud.hidden = true;
  }
  if (hudElements.overlay) {
    hudElements.overlay.hidden = true;
  }
  if (hudElements.btnPause) {
    hudElements.btnPause.disabled = true;
    hudElements.btnPause.setAttribute("aria-pressed", "false");
    setHudText(hudElements.btnPause, "PAUSE (P)");
  }
  if (hudElements.btnRestart) {
    hudElements.btnRestart.disabled = true;
  }
  hudElements.headerBay.textContent = "CRYOGENIC VAULT · COMMAND CONSOLE";
  hudElements.headerLevel.textContent = "MAIN MENU / LEVEL SELECT";
  document.title = "Cryogenic Storage Vault | Main Menu";
  updateMainMenuUi();
  resizeCanvas();
  render();
}

function launchLevelFromMenu(level) {
  gameState.screen = "playing";
  if (hudElements.mainMenu) {
    hudElements.mainMenu.hidden = true;
  }
  if (hudElements.gameHud) {
    hudElements.gameHud.hidden = false;
  }
  if (hudElements.btnPause) {
    hudElements.btnPause.disabled = false;
  }
  if (hudElements.btnRestart) {
    hudElements.btnRestart.disabled = false;
  }
  resizeCanvas();
  if (level === 4) {
    enterLevel4(true);
  } else if (level === 3) {
    enterLevel3(true);
  } else if (level === 2) {
    enterLevel2(true);
  } else {
    enterLevel1(true);
  }
}

function addScore(points, x, y, label) {
  gameState.score = Math.max(0, Math.round(gameState.score + points));
  if (gameState.score > gameState.bestScore) {
    gameState.bestScore = gameState.score;
    saveProgress();
  }
  if (x !== undefined && y !== undefined && label) {
    spawnPopup(x, y, label, points >= 0 ? "#7dffe7" : "#ff8297");
  }
}

function spawnPopup(x, y, text, color = "#aaffff") {
  gameState.floatingPopups.push({
    x,
    y,
    text,
    color,
    startedAt: gameState.elapsedTime,
    until: gameState.elapsedTime + 1.1
  });
  if (gameState.floatingPopups.length > 18) {
    gameState.floatingPopups.shift();
  }
}

function triggerScreenShake(intensity, duration = 0.24) {
  gameState.screenShake.intensity = Math.max(gameState.screenShake.intensity, intensity);
  gameState.screenShake.until = Math.max(gameState.screenShake.until, gameState.elapsedTime + duration);
}

function startLevelTransition(label, sublabel) {
  gameState.transition = {
    label,
    sublabel,
    startedAt: gameState.elapsedTime,
    until: gameState.elapsedTime + 1.15
  };
}

function adjustIntegrity(delta, reason) {
  if (gameState.currentLevel < 3 || gameState.failed || gameState.victory) {
    return;
  }
  gameState.integrity = Math.max(0, Math.min(100, gameState.integrity + delta));
  if (gameState.integrity <= 0) {
    triggerFailure(reason || "CRYO SUIT INTEGRITY DEPLETED");
  }
}

function updateOverlayUi() {
  const overlay = hudElements.overlay;
  if (!overlay) {
    return;
  }

  if (gameState.victory) {
    const perf = gameState.level4Performance;
    const clearedCount = [1, 2, 3, 4].filter((lvl) => gameState.clearedLevels[lvl]).length;
    overlay.hidden = false;
    overlay.dataset.mode = "victory";
    setHudText(hudElements.overlayTag, "CAMPAIGN VICTORY");
    setHudText(hudElements.overlayTitle, "ALL VAULT SECTORS STABILIZED");
    setHudText(
      hudElements.overlayDetail,
      perf
        ? `${perf.grade} FLOW · A ${perf.chuteThroughputs[0]} / B ${perf.chuteThroughputs[1]} · Δ ${perf.balancePercent.toFixed(1)}% · ${formatLevelTime(perf.completionTime)} · ${clearedCount} / 4 CLEARED`
        : "All four cryogenic vaults synchronized."
    );
    setHudText(
      hudElements.overlayScore,
      `FINAL SCORE ${gameState.score.toLocaleString("en-US")} · BEST ${gameState.bestScore.toLocaleString("en-US")}`
    );
    setHudText(hudElements.overlayPrimary, "PLAY AGAIN (LEVEL 01)");
    setHudText(hudElements.overlaySecondary, "REPLAY LEVEL 04");
    hudElements.overlaySecondary.hidden = false;
    if (hudElements.overlayMenu) {
      hudElements.overlayMenu.hidden = false;
    }
    return;
  }

  if (gameState.failed) {
    overlay.hidden = false;
    overlay.dataset.mode = "failure";
    setHudText(hudElements.overlayTag, "SYSTEM FAILURE");
    setHudText(hudElements.overlayTitle, "CRYO VAULT BREACH");
    setHudText(
      hudElements.overlayDetail,
      `${gameState.failureReason}. Retry the current level or restart from Level 01.`
    );
    setHudText(hudElements.overlayScore, `SCORE ${gameState.score.toLocaleString("en-US")}`);
    setHudText(hudElements.overlayPrimary, "RETRY LEVEL (R)");
    setHudText(hudElements.overlaySecondary, "RESTART CAMPAIGN");
    hudElements.overlaySecondary.hidden = false;
    return;
  }

  if (gameState.paused) {
    overlay.hidden = false;
    overlay.dataset.mode = "paused";
    setHudText(hudElements.overlayTag, "SYSTEM PAUSED");
    setHudText(hudElements.overlayTitle, "VAULT OPERATIONS PAUSED");
    setHudText(
      hudElements.overlayDetail,
      `Level 0${gameState.currentLevel} · Integrity ${gameState.integrity}% · Press P to resume or R to restart.`
    );
    setHudText(hudElements.overlayScore, `SCORE ${gameState.score.toLocaleString("en-US")}`);
    setHudText(hudElements.overlayPrimary, "RESUME (P)");
    setHudText(hudElements.overlaySecondary, "RESTART LEVEL (R)");
    hudElements.overlaySecondary.hidden = false;
    return;
  }

  overlay.hidden = true;
  delete overlay.dataset.mode;
}

function togglePause() {
  if (gameState.screen !== "playing" || gameState.failed || gameState.victory) {
    return;
  }
  gameState.paused = !gameState.paused;
  gameState.needsStaticRender = true;
  gameState.keys.clear();
  gameState.jumpQueued = false;
  gameState.launchQueued = false;
  if (!gameState.paused) {
    gameState.lastFrameTime = 0;
  }
  playSoundEffect("click");
  if (hudElements.btnPause) {
    hudElements.btnPause.setAttribute("aria-pressed", String(gameState.paused));
    setHudText(hudElements.btnPause, gameState.paused ? "RESUME (P)" : "PAUSE (P)");
  }
  updateOverlayUi();
}

function toggleMute() {
  gameState.muted = !gameState.muted;
  if (hudElements.btnMute) {
    hudElements.btnMute.setAttribute("aria-pressed", String(gameState.muted));
    setHudText(hudElements.btnMute, gameState.muted ? "SFX OFF (M)" : "SFX ON (M)");
  }
  if (!gameState.muted) {
    playSoundEffect("click");
  }
}

function triggerFailure(reason) {
  if (gameState.failed || gameState.victory) {
    return;
  }
  gameState.failed = true;
  gameState.paused = false;
  gameState.needsStaticRender = true;
  gameState.failureReason = reason;
  gameState.keys.clear();
  playSoundEffect("fail");
  showStatus(`SYSTEM FAILURE - ${reason}`);
  updateOverlayUi();
}

function triggerVictory() {
  if (gameState.victory) {
    return;
  }
  gameState.victory = true;
  gameState.paused = false;
  gameState.needsStaticRender = true;
  gameState.keys.clear();
  playSoundEffect("victory");
  updateOverlayUi();
}

function getPlatforms() {
  if (gameState.currentLevel === 4) {
    return [
      { x: gameState.width * 0.03, y: gameState.height * 0.62, width: gameState.width * 0.19 },
      { x: gameState.width * 0.22, y: gameState.height * 0.7, width: gameState.width * 0.1 },
      { x: gameState.width * 0.31, y: gameState.height * 0.55, width: gameState.width * 0.17 },
      { x: gameState.width * 0.52, y: gameState.height * 0.55, width: gameState.width * 0.17 },
      { x: gameState.width * 0.68, y: gameState.height * 0.7, width: gameState.width * 0.1 },
      { x: gameState.width * 0.78, y: gameState.height * 0.62, width: gameState.width * 0.19 }
    ];
  }

  if (gameState.currentLevel === 3) {
    return [
      { x: gameState.width * 0.04, y: gameState.height * 0.6, width: gameState.width * 0.27 },
      { x: gameState.width * 0.31, y: gameState.height * 0.7, width: gameState.width * 0.12 },
      { x: gameState.width * 0.39, y: gameState.height * 0.56, width: gameState.width * 0.22 },
      { x: gameState.width * 0.57, y: gameState.height * 0.7, width: gameState.width * 0.12 },
      { x: gameState.width * 0.69, y: gameState.height * 0.6, width: gameState.width * 0.27 }
    ];
  }

  if (gameState.currentLevel === 2) {
    return [
      { x: gameState.width * 0.07, y: gameState.height * 0.55, width: gameState.width * 0.37 },
      { x: gameState.width * 0.56, y: gameState.height * 0.61, width: gameState.width * 0.37 },
      { x: gameState.width * 0.39, y: gameState.height * 0.71, width: gameState.width * 0.22 }
    ];
  }

  return [
    { x: gameState.width * 0.55, y: gameState.height * 0.69, width: gameState.width * 0.34 }
  ];
}

function getActiveFracturePlatforms() {
  return gameState.currentLevel === 4
    ? LEVEL_4_FRACTURE_PLATFORMS
    : LEVEL_3_FRACTURE_PLATFORMS;
}

function getFractureStabilizeDuration() {
  return gameState.currentLevel === 4
    ? LEVEL_4_FRACTURE_STABILIZE_DURATION
    : LEVEL_3_FRACTURE_STABILIZE_DURATION;
}

function createLevel3FractureNodes() {
  const isLevel4 = gameState.currentLevel === 4;
  return getActiveFracturePlatforms().map((platformIndex) => ({
    platformIndex,
    offsetRatio: 0.5,
    state: "stable",
    stateStartedAt: 0,
    stateEndsAt: (isLevel4 ? 1.0 : 1.5) + platformIndex * (isLevel4 ? 0.28 : 0.4),
    warningDuration: isLevel4 ? 1.35 : 1.8,
    dangerDuration: isLevel4 ? 2.5 : 2.4,
    stabilizedUntil: 0,
    lastCrossedAt: -10,
    patternTag: "idle"
  }));
}

function getLevel3FractureNodes() {
  const expectedLength = getActiveFracturePlatforms().length;
  if (gameState.fractureNodes.length !== expectedLength) {
    gameState.fractureNodes = createLevel3FractureNodes();
  }
  return gameState.fractureNodes;
}

function canTriggerFractureNode(node, nodes, time) {
  if (node.state !== "stable" || node.stabilizedUntil > time || time < node.stateEndsAt) {
    return false;
  }

  const maxHazards = gameState.currentLevel === 4 ? 4 : 3;
  const activeHazardCount = nodes.filter(
    (item) => item.state === "warning" || item.state === "danger"
  ).length;
  if (activeHazardCount >= maxHazards) {
    return false;
  }

  const catwalkIndices = gameState.currentLevel === 4 ? [1, 4] : [1, 3];
  const centerIndices = gameState.currentLevel === 4 ? [2, 3] : [2];
  const catwalksUnsafe = catwalkIndices.every((index) => {
    const candidate = nodes[index];
    return candidate && (candidate.state === "warning" || candidate.state === "danger");
  });
  if (
    catwalksUnsafe &&
    (catwalkIndices.includes(node.platformIndex) || centerIndices.includes(node.platformIndex))
  ) {
    return false;
  }

  return true;
}

function triggerFractureNode(node, delay, warningDuration, dangerDuration, patternTag) {
  const startAt = gameState.elapsedTime + delay;
  node.state = delay <= 0 ? "warning" : "scheduled";
  node.stateStartedAt = startAt;
  node.warningDuration = warningDuration;
  node.dangerDuration = dangerDuration;
  node.stateEndsAt = startAt + warningDuration;
  node.patternTag = patternTag;
}

function stabilizeFractureCluster(arrayIndex) {
  if (gameState.currentLevel < 3) {
    return;
  }

  const clusterMap = gameState.currentLevel === 4
    ? {
        0: [0, 1],
        1: [1, 2],
        2: [3, 4],
        3: [4, 5]
      }
    : {
        0: [0, 1],
        1: [1, 2, 3],
        2: [3, 4]
      };
  const targets = clusterMap[arrayIndex] || [arrayIndex];
  const nodes = getLevel3FractureNodes();
  const until = gameState.elapsedTime + getFractureStabilizeDuration();

  for (const platformIndex of targets) {
    const node = nodes[platformIndex];
    if (!node) {
      continue;
    }
    node.stabilizedUntil = Math.max(node.stabilizedUntil, until);
    node.state = "stabilized";
    node.stateStartedAt = gameState.elapsedTime;
    node.stateEndsAt = node.stabilizedUntil;
    node.patternTag = "stabilized";
  }
}

function updateLevel3Fractures() {
  if (gameState.currentLevel < 3) {
    return;
  }

  const isLevel4 = gameState.currentLevel === 4;
  const time = gameState.elapsedTime;
  const nodes = getLevel3FractureNodes();
  const scheduler = gameState.fractureScheduler;
  const activePlatforms = getActiveFracturePlatforms();

  for (const node of nodes) {
    if (node.stabilizedUntil > time) {
      node.state = "stabilized";
      node.stateEndsAt = node.stabilizedUntil;
      continue;
    }

    if (node.state === "stabilized" && time >= node.stabilizedUntil) {
      node.state = "stable";
      node.stateStartedAt = time;
      node.stateEndsAt = time + (isLevel4 ? 1.2 : 1.8);
      node.patternTag = "idle";
    } else if (node.state === "scheduled" && time >= node.stateStartedAt) {
      if (canTriggerFractureNode({ ...node, state: "stable", stateEndsAt: 0 }, nodes, time)) {
        node.state = "warning";
        node.stateEndsAt = time + node.warningDuration;
      } else {
        node.state = "stable";
        node.stateEndsAt = time + (isLevel4 ? 1.0 : 1.4);
        node.patternTag = "idle";
      }
    } else if (node.state === "warning" && time >= node.stateEndsAt) {
      node.state = "danger";
      node.stateStartedAt = time;
      node.stateEndsAt = time + node.dangerDuration;
    } else if (node.state === "danger" && time >= node.stateEndsAt) {
      node.state = "stable";
      node.stateStartedAt = time;
      node.stateEndsAt = time + (isLevel4 ? 1.5 + Math.random() * 1.6 : 2.2 + Math.random() * 2.1);
      node.patternTag = "idle";
      const isShiftableDeck = isLevel4
        ? node.platformIndex !== 1 && node.platformIndex !== 4
        : node.platformIndex % 2 === 0;
      if (isShiftableDeck) {
        node.offsetRatio = 0.34 + Math.random() * 0.32;
      }
    }
  }

  if ((isLevel4 && gameState.level4Complete) || (!isLevel4 && gameState.level3Complete)) {
    return;
  }

  if (time >= scheduler.nextPatternAt) {
    let patternChoice = Math.floor(Math.random() * 3);
    if (patternChoice === scheduler.lastPatternIndex) {
      patternChoice = (patternChoice + 1 + Math.floor(Math.random() * 2)) % 3;
    }
    scheduler.lastPatternIndex = patternChoice;

    if (patternChoice === 0) {
      const orders = isLevel4
        ? [
            [0, 1, 2, 3, 4, 5],
            [5, 4, 3, 2, 1, 0],
            [2, 1, 0, 3, 4, 5]
          ]
        : [
            [0, 1, 2, 3, 4],
            [4, 3, 2, 1, 0],
            [2, 1, 3, 0, 4]
          ];
      const order = orders[Math.floor(Math.random() * orders.length)];
      const stepDelay = isLevel4 ? 0.38 + Math.random() * 0.32 : 0.55 + Math.random() * 0.45;
      const maxWaveCount = isLevel4 ? 4 : 3;
      let triggered = 0;
      order.forEach((platformIndex) => {
        const node = nodes[platformIndex];
        if (canTriggerFractureNode(node, nodes, time) && triggered < maxWaveCount) {
          triggerFractureNode(
            node,
            triggered * stepDelay,
            (isLevel4 ? 1.15 : 1.65) + Math.random() * 0.4,
            (isLevel4 ? 2.15 : 2.0) + Math.random() * 0.9,
            "wave"
          );
          triggered += 1;
        }
      });
      scheduler.activePattern = isLevel4 ? "SURGE CASCADE" : "WAVE CASCADE";
    } else if (patternChoice === 1) {
      const clusters = isLevel4
        ? [
            [1, 4],
            [0, 2, 5],
            [0, 3, 4],
            [1, 3, 5]
          ]
        : [
            [1, 3],
            [0, 2, 4],
            [0, 3],
            [1, 4]
          ];
      const cluster = clusters[Math.floor(Math.random() * clusters.length)];
      const warningDuration = (isLevel4 ? 1.2 : 1.7) + Math.random() * 0.45;
      const dangerDuration = (isLevel4 ? 2.2 : 2.1) + Math.random() * 0.95;
      for (const platformIndex of cluster) {
        const node = nodes[platformIndex];
        if (canTriggerFractureNode(node, nodes, time)) {
          triggerFractureNode(node, Math.random() * 0.25, warningDuration, dangerDuration, "cluster");
        }
      }
      scheduler.activePattern = "CLUSTER SPLIT";
    } else {
      const shuffled = [...activePlatforms].sort(() => Math.random() - 0.5);
      const maxJitter = isLevel4 ? 3 : 2;
      let triggered = 0;
      for (const platformIndex of shuffled) {
        if (triggered >= maxJitter) {
          break;
        }
        const node = nodes[platformIndex];
        if (canTriggerFractureNode(node, nodes, time)) {
          triggerFractureNode(
            node,
            Math.random() * 0.35,
            (isLevel4 ? 1.1 : 1.45) + Math.random() * 0.5,
            (isLevel4 ? 2.1 : 1.9) + Math.random() * 1.0,
            "jitter"
          );
          triggered += 1;
        }
      }
      scheduler.activePattern = "THERMAL JITTER";
    }

    scheduler.nextPatternAt = time + (isLevel4 ? 2.1 + Math.random() * 1.4 : 2.8 + Math.random() * 1.9);
  }
}

function getFrostFractures() {
  if (gameState.currentLevel >= 3) {
    const isLevel4 = gameState.currentLevel === 4;
    const platforms = getPlatforms();
    const nodes = getLevel3FractureNodes();
    const stabilizeDuration = getFractureStabilizeDuration();
    return nodes.map((node) => {
      const platform = platforms[node.platformIndex];
      const isCatwalk = isLevel4
        ? node.platformIndex === 1 || node.platformIndex === 4
        : node.platformIndex === 1 || node.platformIndex === 3;
      const width = isCatwalk
        ? Math.min(platform.width * 0.5, Math.max(32, gameState.width * 0.058))
        : Math.min(platform.width * 0.34, Math.max(38, gameState.width * 0.072));
      const centerX = platform.x + platform.width * node.offsetRatio;
      const remaining = Math.max(0, node.stateEndsAt - gameState.elapsedTime);
      const duration = node.state === "warning"
        ? node.warningDuration
        : node.state === "stabilized"
          ? stabilizeDuration
          : node.dangerDuration;
      const progress = duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;
      const displayState = node.state === "scheduled" ? "stable" : node.state;
      const pulseSpeed = displayState === "warning" ? 16 + (1 - progress) * 16 : 10;

      return {
        platformIndex: node.platformIndex,
        centerX,
        x: centerX - width / 2,
        width,
        y: platform.y,
        height: 15,
        state: displayState,
        remaining,
        progress,
        patternTag: node.patternTag,
        warningPulse: (Math.sin(gameState.elapsedTime * pulseSpeed + node.platformIndex) + 1) / 2
      };
    });
  }

  const state = getFractureCycleState();
  if (state !== "stable" && state !== "warning" && state !== "danger") {
    return [];
  }

  const platform = getPlatforms()[0];
  const width = Math.min(platform.width * 0.32, Math.max(34, gameState.width * 0.08));
  const centerX = platform.x + platform.width * 0.5;
  return [{
    platformIndex: 0,
    centerX,
    x: centerX - width / 2,
    width,
    y: platform.y,
    height: 15,
    state,
    warningPulse: (Math.sin(gameState.elapsedTime * 16) + 1) / 2
  }];
}

function getFloorY() {
  return gameState.height * 0.82;
}

function getCryoVents() {
  if (gameState.currentLevel !== 4 || gameState.level4Complete) {
    return [];
  }

  const floorY = getFloorY();
  const width = Math.max(22, Math.min(34, gameState.width * 0.026));
  const height = Math.min(108, gameState.height * 0.22);
  const period = 5.4;
  const positions = [0.26, 0.5, 0.74];

  return positions.map((xRatio, index) => {
    const phase = (gameState.elapsedTime + index * 1.8) % period;
    const state = phase < 2.4
      ? "idle"
      : phase < 3.7
        ? "warning"
        : "active";
    const x = gameState.width * xRatio;
    return {
      index,
      x,
      left: x - width / 2,
      right: x + width / 2,
      width,
      height,
      floorY,
      state,
      pulse: (Math.sin(gameState.elapsedTime * 18 + index) + 1) / 2
    };
  });
}

function getFractureCycleState() {
  if (gameState.currentLevel >= 3) {
    return getLevel3FractureState(1);
  }
  if (gameState.currentLevel !== 1) {
    return "locked";
  }
  if (gameState.fractureCycleStartedAt === null) {
    return "locked";
  }
  if (gameState.elapsedTime < gameState.fractureCycleStartedAt) {
    return "arming";
  }

  const phase = (gameState.elapsedTime - gameState.fractureCycleStartedAt) % 12;
  if (phase < 5 || phase >= 9) {
    return "stable";
  }
  return phase < 7 ? "warning" : "danger";
}

function getLevel3FractureState(platformIndex) {
  const node = getLevel3FractureNodes()[platformIndex];
  if (!node) {
    return "stable";
  }
  return node.state === "scheduled" ? "stable" : node.state;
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
  if (gameState.currentLevel === 4) {
    return [
      { x: gameState.width * 0.13, y: gameState.height * 0.34, radius: 17 },
      { x: gameState.width * 0.38, y: gameState.height * 0.28, radius: 17 },
      { x: gameState.width * 0.62, y: gameState.height * 0.28, radius: 17 },
      { x: gameState.width * 0.87, y: gameState.height * 0.34, radius: 17 }
    ];
  }

  if (gameState.currentLevel === 3) {
    return [
      { x: gameState.width * 0.16, y: gameState.height * 0.34, radius: 17 },
      { x: gameState.width * 0.5, y: gameState.height * 0.3, radius: 17 },
      { x: gameState.width * 0.84, y: gameState.height * 0.34, radius: 17 }
    ];
  }

  if (gameState.currentLevel === 2) {
    return [
      { x: gameState.width * 0.16, y: gameState.height * 0.34, radius: 17 },
      { x: gameState.width * 0.84, y: gameState.height * 0.4, radius: 17 }
    ];
  }

  return [{ x: gameState.width * 0.82, y: gameState.height * 0.5, radius: 17 }];
}

function getShutterAlignmentZones() {
  if (gameState.currentLevel === 4) {
    return [
      {
        arrayIndex: 0,
        x: gameState.width * 0.22,
        tolerance: Math.max(9, gameState.width * 0.012),
        label: "POS A",
        systemLabel: "SYS A · TURBINE 2.4x"
      },
      {
        arrayIndex: 1,
        x: gameState.width * 0.3,
        tolerance: Math.max(8, gameState.width * 0.011),
        label: "POS B",
        systemLabel: "SYS B · COMPRESSOR 2.7x"
      },
      {
        arrayIndex: 2,
        x: gameState.width * 0.7,
        tolerance: Math.max(8, gameState.width * 0.01),
        label: "POS C",
        systemLabel: "SYS C · CONDENSER 3.0x"
      },
      {
        arrayIndex: 3,
        x: gameState.width * 0.78,
        tolerance: Math.max(8, gameState.width * 0.009),
        label: "POS D",
        systemLabel: "SYS D · OVERDRIVE 3.3x"
      }
    ];
  }

  if (gameState.currentLevel !== 3) {
    return [];
  }

  return [
    {
      arrayIndex: 0,
      x: gameState.width * 0.26,
      tolerance: Math.max(14, gameState.width * 0.017),
      label: "POS A",
      systemLabel: "SYS A · PUMP 1.0x"
    },
    {
      arrayIndex: 1,
      x: gameState.width * 0.58,
      tolerance: Math.max(12, gameState.width * 0.015),
      label: "POS B",
      systemLabel: "SYS B · CONDENSER 1.4x"
    },
    {
      arrayIndex: 2,
      x: gameState.width * 0.73,
      tolerance: Math.max(10, gameState.width * 0.013),
      label: "POS C",
      systemLabel: "SYS C · TURBINE 1.8x"
    }
  ];
}

function isDiscPositioned(disc, arrayIndex) {
  if (gameState.currentLevel < 3 || !disc) {
    return true;
  }

  const zone = getShutterAlignmentZones()[arrayIndex];
  if (!zone) {
    return false;
  }
  const referenceX = disc.state === "idle" ? disc.x : disc.originX;
  return Math.abs(referenceX - zone.x) <= zone.tolerance;
}

function getLevel3MasterClock(time = gameState.elapsedTime) {
  const isLevel4 = gameState.currentLevel === 4;
  const beatDuration = isLevel4 ? LEVEL_4_BEAT_DURATION : LEVEL_3_BEAT_DURATION;
  const beatCount = isLevel4 ? 5 : 4;
  const cycleDuration = beatDuration * beatCount;
  const cycleTime = time % cycleDuration;
  const slot = Math.floor(cycleTime / beatDuration);
  const phase = (cycleTime % beatDuration) / beatDuration;
  return { beatDuration, cycleDuration, cycleTime, slot, phase };
}

function getStrobePattern(arrayIndex, time = gameState.elapsedTime) {
  if (gameState.currentLevel >= 3) {
    const isLevel4 = gameState.currentLevel === 4;
    const { beatDuration, cycleDuration, cycleTime, slot, phase } = getLevel3MasterClock(time);
    const syncWindowPhase = isLevel4 ? LEVEL_4_SYNC_WINDOW_PHASE : LEVEL_3_SYNC_WINDOW_PHASE;
    const timingBuffer = isLevel4 ? LEVEL_4_LAUNCH_TIMING_BUFFER : LEVEL_3_LAUNCH_TIMING_BUFFER;
    const syncWindowDuration = beatDuration * syncWindowPhase;
    const ownSyncSlot = arrayIndex + 1;
    const allArraysLocked = (isLevel4 ? gameState.progress.level4QuadLocked : gameState.level3Complete) || (
      gameState.stroboscopes.length === (isLevel4 ? 4 : 3) &&
      gameState.stroboscopes.every((array) => array.activeUntil > time)
    );
    const idleDisc = gameState.discs.find(
      (disc) => disc.homeIndex === arrayIndex && disc.state === "idle"
    );
    const discAligned = Boolean(idleDisc && isDiscPositioned(idleDisc, arrayIndex));
    let launchWindow = false;

    if (discAligned) {
      const target = getStroboscopePositions()[arrayIndex];
      const distance = Math.max(
        0,
        Math.hypot(target.x - idleDisc.x, target.y - idleDisc.y) -
          target.radius -
          idleDisc.radius
      );
      const flightDuration = distance / SHUTTER_LAUNCH_SPEED;
      const launchStart = (
        beatDuration * ownSyncSlot - flightDuration + cycleDuration
      ) % cycleDuration;
      const launchPhase = (cycleTime - launchStart + cycleDuration) % cycleDuration;
      launchWindow = launchPhase < syncWindowDuration - timingBuffer;
    }

    const masterPulse = slot === 0;
    const ownSyncBeat = slot === ownSyncSlot;
    const flashOn = allArraysLocked
      ? phase < 0.72
      : masterPulse
        ? phase < 0.68 || (phase > 0.82 && phase < 0.94)
        : ownSyncBeat
          ? phase < 0.72
          : phase < 0.32;

    return {
      slot,
      phase,
      flashOn,
      syncWindow: ownSyncBeat && phase < syncWindowPhase,
      launchWindow,
      masterPulse,
      ownSyncBeat,
      allArraysLocked,
      discAligned
    };
  }

  const beatDuration = 0.48;
  const cycleDuration = beatDuration * 4;
  const phaseOffset = (arrayIndex || 0) * beatDuration * 2;
  const cycleTime = (time + phaseOffset) % cycleDuration;
  const slot = Math.floor(cycleTime / beatDuration);
  const phase = (cycleTime % beatDuration) / beatDuration;
  const syncWindowPhase = gameState.currentLevel === 2
    ? LEVEL_2_SYNC_WINDOW_PHASE
    : 0.66;
  const syncWindowDuration = beatDuration * syncWindowPhase;
  const idleDisc = gameState.currentLevel === 2
    ? gameState.discs.find((disc) => disc.homeIndex === arrayIndex && disc.state === "idle")
    : null;
  let launchWindow = false;

  if (idleDisc) {
    const target = getStroboscopePositions()[arrayIndex];
    const distance = Math.max(
      0,
      Math.hypot(target.x - idleDisc.x, target.y - idleDisc.y) -
        target.radius -
        idleDisc.radius
    );
    const flightDuration = distance / SHUTTER_LAUNCH_SPEED;
    const launchStart = (
      beatDuration * 3 - flightDuration + cycleDuration
    ) % cycleDuration;
    const launchPhase = (cycleTime - launchStart + cycleDuration) % cycleDuration;
    launchWindow = launchPhase < syncWindowDuration - LEVEL_2_LAUNCH_TIMING_BUFFER;
  }

  return {
    slot,
    phase,
    flashOn: phase < 0.66 || (phase > 0.82 && phase < 0.94),
    syncWindow: slot === 3 && phase < syncWindowPhase,
    launchWindow
  };
}

function getGearPosition(gear) {
  const target = getStroboscopePositions()[gear.arrayIndex];
  const mirror = gear.arrayIndex % 2 === 0 ? 1 : -1;
  return {
    x: target.x + gear.offsetX * mirror,
    y: target.y + gear.offsetY
  };
}

function createGears() {
  if (gameState.currentLevel === 4) {
    const bankBlueprints = [
      [
        { offsetX: -20, offsetY: -28, radius: 17, teeth: 12, speed: 3.2 },
        { offsetX: 15, offsetY: -56, radius: 13, teeth: 9, speed: -4.4 },
        { offsetX: -7, offsetY: -82, radius: 10, teeth: 8, speed: 5.8 },
        { offsetX: 14, offsetY: -102, radius: 8, teeth: 6, speed: -7.0 }
      ],
      [
        { offsetX: -18, offsetY: -27, radius: 15, teeth: 10, speed: 4.6 },
        { offsetX: 14, offsetY: -54, radius: 12, teeth: 8, speed: -6.2 },
        { offsetX: -6, offsetY: -78, radius: 9, teeth: 7, speed: 7.9 },
        { offsetX: 12, offsetY: -98, radius: 7, teeth: 6, speed: -9.5 }
      ],
      [
        { offsetX: -17, offsetY: -26, radius: 14, teeth: 9, speed: 5.8 },
        { offsetX: 13, offsetY: -52, radius: 11, teeth: 7, speed: -7.8 },
        { offsetX: -5, offsetY: -75, radius: 9, teeth: 6, speed: 9.6 },
        { offsetX: 11, offsetY: -94, radius: 7, teeth: 5, speed: -11.4 }
      ],
      [
        { offsetX: -16, offsetY: -25, radius: 13, teeth: 8, speed: 7.0 },
        { offsetX: 12, offsetY: -50, radius: 10, teeth: 7, speed: -9.2 },
        { offsetX: -4, offsetY: -72, radius: 8, teeth: 6, speed: 11.4 },
        { offsetX: 10, offsetY: -90, radius: 6, teeth: 5, speed: -13.6 }
      ]
    ];
    const gears = [];

    for (let arrayIndex = 0; arrayIndex < gameState.stroboscopes.length; arrayIndex += 1) {
      const blueprints = bankBlueprints[arrayIndex] || bankBlueprints[0];
      for (const blueprint of blueprints) {
        gears.push({
          ...blueprint,
          arrayIndex,
          speed: blueprint.speed * LEVEL_4_GEAR_SPEED_MULTIPLIER,
          angle: arrayIndex * Math.PI / 4 + blueprints.indexOf(blueprint) * Math.PI / 6,
          state: "spinning",
          frozenUntil: 0,
          synchronizedUntil: 0
        });
      }
    }

    return gears;
  }

  if (gameState.currentLevel === 3) {
    const bankBlueprints = [
      [
        { offsetX: -20, offsetY: -29, radius: 18, teeth: 12, speed: 2.8 },
        { offsetX: 15, offsetY: -59, radius: 14, teeth: 10, speed: -3.6 },
        { offsetX: -6, offsetY: -86, radius: 11, teeth: 8, speed: 4.4 }
      ],
      [
        { offsetX: -18, offsetY: -28, radius: 16, teeth: 10, speed: 4.5 },
        { offsetX: 13, offsetY: -57, radius: 12, teeth: 8, speed: -6.0 },
        { offsetX: -5, offsetY: -83, radius: 10, teeth: 7, speed: 7.4 }
      ],
      [
        { offsetX: -16, offsetY: -27, radius: 14, teeth: 9, speed: 6.8 },
        { offsetX: 12, offsetY: -53, radius: 11, teeth: 7, speed: -8.8 },
        { offsetX: -4, offsetY: -77, radius: 9, teeth: 6, speed: 10.6 }
      ]
    ];
    const gears = [];

    for (let arrayIndex = 0; arrayIndex < gameState.stroboscopes.length; arrayIndex += 1) {
      const blueprints = bankBlueprints[arrayIndex] || bankBlueprints[0];
      for (const blueprint of blueprints) {
        gears.push({
          ...blueprint,
          arrayIndex,
          speed: blueprint.speed * LEVEL_3_GEAR_SPEED_MULTIPLIER,
          angle: arrayIndex * Math.PI / 3 + blueprints.indexOf(blueprint) * Math.PI / 5,
          state: "spinning",
          frozenUntil: 0,
          synchronizedUntil: 0
        });
      }
    }

    return gears;
  }

  const blueprints = [
    { offsetX: -18, offsetY: -28, radius: 16, teeth: 10, speed: 3.8 },
    { offsetX: 13, offsetY: -57, radius: 12, teeth: 8, speed: -5.2 }
  ];
  const gears = [];

  for (let arrayIndex = 0; arrayIndex < gameState.stroboscopes.length; arrayIndex += 1) {
    for (const blueprint of blueprints) {
      const laneMultiplier = arrayIndex === 0 ? 1 : 1.25;
      const levelMultiplier = gameState.currentLevel === 2 ? LEVEL_2_GEAR_SPEED_MULTIPLIER : 1;
      gears.push({
        ...blueprint,
        arrayIndex,
        speed: blueprint.speed * laneMultiplier * levelMultiplier,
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
  const freezeDuration = gameState.currentLevel === 4
    ? 1.8
    : gameState.currentLevel === 3 ? 2.2 : 1.25;
  for (const gear of gameState.gears) {
    if (gear.arrayIndex === arrayIndex) {
      gear.state = "frozen";
      gear.frozenUntil = gameState.elapsedTime + freezeDuration;
      gear.synchronizedUntil = array.activeUntil;
    }
  }
}

function resetLevel2Sequence() {
  for (const array of gameState.stroboscopes) {
    array.activeUntil = gameState.elapsedTime;
  }
  for (const gear of gameState.gears) {
    gear.synchronizedUntil = gameState.elapsedTime;
    if (gear.state === "synchronized") {
      gear.state = "spinning";
    }
  }

  gameState.progress.level2Systems = [false, false];
  gameState.progress.level2Sequence = {
    step: 0,
    leftSyncedAt: 0,
    dualLockStartedAt: 0
  };
}

function registerLevel2LaneSync(arrayIndex) {
  const sequence = gameState.progress.level2Sequence;

  if (sequence.step === 3) {
    showStatus("DUAL LOCK COMPLETE - BOTH LANES SYNCHRONIZED");
    return;
  }
  if (sequence.step === 2) {
    showStatus("DUAL LOCK HOLD - KEEP BOTH ARRAYS ACTIVE");
    return;
  }
  if (arrayIndex === 0) {
    gameState.progress.level2Systems = [true, false];
    sequence.step = 1;
    sequence.leftSyncedAt = gameState.elapsedTime;
    showStatus("LEFT PRIMED - SYNC RIGHT WITHIN 5S");
    return;
  }
  if (sequence.step !== 1) {
    showStatus("SEQUENCE ORDER: SYNC LEFT BEFORE RIGHT");
    return;
  }
  if (
    gameState.elapsedTime - sequence.leftSyncedAt > LEVEL_2_SEQUENCE_WINDOW ||
    gameState.stroboscopes[0].activeUntil <= gameState.elapsedTime
  ) {
    resetLevel2Sequence();
    showStatus("SEQUENCE EXPIRED - PRIME LEFT AGAIN");
    return;
  }

  gameState.progress.level2Systems = [true, true];
  sequence.step = 2;
  sequence.dualLockStartedAt = gameState.elapsedTime;
  showStatus("RIGHT PRIMED - HOLD BOTH BANKS FOR 2S");
}

function registerLevel3LaneSync(arrayIndex) {
  const systems = gameState.progress.level3Systems;
  systems[arrayIndex] = true;
  const activeSystems = systems.filter(Boolean).length;
  if (gameState.level3Complete) {
    showStatus("TRI-ARRAY HARMONIC LOCK MAINTAINED");
    return;
  }
  if (activeSystems === 3) {
    if (gameState.progress.level3TriLockStartedAt === 0) {
      gameState.progress.level3TriLockStartedAt = gameState.elapsedTime;
    }
    showStatus("ALL 3 ARRAYS SYNCED - HOLD TRI-LOCK FOR 2S");
    return;
  }
  showStatus(
    `LANE ${String.fromCharCode(65 + arrayIndex)} GEAR SYSTEM FROZEN - ${activeSystems} / 3 ARRAYS SYNCED`
  );
}

function updateLevel3Sync() {
  if (gameState.currentLevel !== 3 || gameState.level3Complete) {
    return;
  }

  const systems = gameState.progress.level3Systems;
  let dropped = false;
  for (let index = 0; index < gameState.stroboscopes.length; index += 1) {
    const isActive = gameState.stroboscopes[index].activeUntil > gameState.elapsedTime;
    if (systems[index] && !isActive) {
      dropped = true;
    }
    systems[index] = isActive;
  }

  if (systems.every(Boolean)) {
    if (gameState.progress.level3TriLockStartedAt === 0) {
      gameState.progress.level3TriLockStartedAt = gameState.elapsedTime;
    } else if (
      gameState.elapsedTime - gameState.progress.level3TriLockStartedAt >= LEVEL_3_TRI_LOCK_DURATION
    ) {
      gameState.level3Complete = true;
      gameState.level4Unlocked = true;
      gameState.level3Performance = {
        completionTime: gameState.elapsedTime,
        chuteThroughputs: getChuteThroughputs(),
        totalThroughput: getSupplyThroughput()
      };
      for (const array of gameState.stroboscopes) {
        array.activeUntil = Number.POSITIVE_INFINITY;
      }
      for (const gear of gameState.gears) {
        gear.state = "frozen";
        gear.frozenUntil = Number.POSITIVE_INFINITY;
        gear.synchronizedUntil = Number.POSITIVE_INFINITY;
      }
      for (const node of getLevel3FractureNodes()) {
        node.stabilizedUntil = Number.POSITIVE_INFINITY;
        node.state = "stabilized";
        node.stateEndsAt = Number.POSITIVE_INFINITY;
        node.patternTag = "stabilized";
      }
      gameState.fractureScheduler.activePattern = "CRYO SEALED";
      addScore(1500, gameState.width * 0.5, gameState.height * 0.25, "+1500 LEVEL 03");
      playSoundEffect("levelComplete");
      triggerScreenShake(4, 0.3);
      showStatus("LEVEL 03 COMPLETE - LEVEL 04 UNLOCKED");
    }
  } else {
    if (gameState.progress.level3TriLockStartedAt > 0 || dropped) {
      gameState.progress.level3TriLockStartedAt = 0;
      if (dropped) {
        showStatus("ARRAY SYNC EXPIRED - RE-LOCK LANE BEFORE DRIFT");
      }
    }
  }
}

function registerLevel4LaneSync(arrayIndex) {
  const systems = gameState.progress.level4Systems;
  systems[arrayIndex] = true;
  const activeSystems = systems.filter(Boolean).length;
  if (gameState.level4Complete) {
    showStatus("EXTREME VAULT LOCKED IN HARMONIC EQUILIBRIUM");
    return;
  }
  const { chuteThroughputs, balancePercent } = getLevel2OutputMetrics();
  const chutesReady = chuteThroughputs.every((rate) => rate >= LEVEL_4_CHUTE_TARGET) &&
    balancePercent <= LEVEL_4_BALANCE_TOLERANCE * 100;
  if (activeSystems === 4 && chutesReady) {
    if (gameState.progress.level4QuadLockStartedAt === 0) {
      gameState.progress.level4QuadLockStartedAt = gameState.elapsedTime;
    }
    showStatus("ALL SYSTEMS READY - HOLD SIMULTANEOUS LOCK 2.5S");
    return;
  }
  if (activeSystems === 4) {
    showStatus("4 ARRAYS ACTIVE - BALANCE CHUTES TO 420 / MIN");
    return;
  }
  const pairedChute = arrayIndex < 2 ? "CHUTE A" : "CHUTE B";
  showStatus(
    `ARRAY ${String.fromCharCode(65 + arrayIndex)} PUMPING ${pairedChute} - ${activeSystems} / 4 ARRAYS SYNCED`
  );
}

function updateLevel4GearPumps(deltaTime) {
  if (gameState.currentLevel !== 4 || gameState.level4Complete) {
    return;
  }

  for (let index = 0; index < gameState.stroboscopes.length; index += 1) {
    if (gameState.stroboscopes[index].activeUntil <= gameState.elapsedTime) {
      gameState.gearPumpAccumulators[index] = 0;
      continue;
    }
    gameState.gearPumpAccumulators[index] += LEVEL_4_GEAR_PUMP_RATE * deltaTime;
    const wholeUnits = Math.floor(gameState.gearPumpAccumulators[index]);
    if (wholeUnits >= 1) {
      gameState.gearPumpAccumulators[index] -= wholeUnits;
      recordSupply(wholeUnits, index < 2 ? 0 : 1);
    }
  }
}

function updateLevel4Sync() {
  if (gameState.currentLevel !== 4 || gameState.level4Complete) {
    return;
  }

  const systems = gameState.progress.level4Systems;
  let dropped = false;
  for (let index = 0; index < gameState.stroboscopes.length; index += 1) {
    const isActive = gameState.stroboscopes[index].activeUntil > gameState.elapsedTime;
    if (systems[index] && !isActive) {
      dropped = true;
    }
    systems[index] = isActive;
  }

  const allArraysActive = systems.every(Boolean);
  const { chuteThroughputs, balancePercent } = getLevel2OutputMetrics();
  const bothChutesAtTarget = chuteThroughputs.every(
    (throughput) => throughput >= LEVEL_4_CHUTE_TARGET
  );
  const balanceReady = bothChutesAtTarget && balancePercent <= LEVEL_4_BALANCE_TOLERANCE * 100;

  if (allArraysActive && balanceReady) {
    if (gameState.progress.level4QuadLockStartedAt === 0) {
      gameState.progress.level4QuadLockStartedAt = gameState.elapsedTime;
    } else if (
      gameState.elapsedTime - gameState.progress.level4QuadLockStartedAt >= LEVEL_4_QUAD_LOCK_DURATION
    ) {
      const completionTime = gameState.elapsedTime;
      const grade = balancePercent <= 1 && completionTime <= 150
        ? "APEX"
        : balancePercent <= 2 && completionTime <= 260
          ? "ELITE"
          : "EXTREME";
      gameState.progress.level4QuadLocked = true;
      gameState.level4Complete = true;
      gameState.level4Performance = {
        grade,
        completionTime,
        chuteThroughputs,
        balancePercent
      };
      for (const array of gameState.stroboscopes) {
        array.activeUntil = Number.POSITIVE_INFINITY;
      }
      for (const gear of gameState.gears) {
        gear.state = "frozen";
        gear.frozenUntil = Number.POSITIVE_INFINITY;
        gear.synchronizedUntil = Number.POSITIVE_INFINITY;
      }
      for (const node of getLevel3FractureNodes()) {
        node.stabilizedUntil = Number.POSITIVE_INFINITY;
        node.state = "stabilized";
        node.stateEndsAt = Number.POSITIVE_INFINITY;
        node.patternTag = "stabilized";
      }
      gameState.fractureScheduler.activePattern = "CRYO SEALED";
      const timeBonus = Math.max(0, Math.round((300 - completionTime) * 5));
      addScore(2500 + timeBonus, gameState.width * 0.5, gameState.height * 0.25, `+${2500 + timeBonus} VICTORY!`);
      triggerScreenShake(5, 0.35);
      showStatus(`LEVEL 04 COMPLETE - ${grade} FLOW - EXTREME VAULT MASTERED`);
      triggerVictory();
    }
  } else {
    if (gameState.progress.level4QuadLockStartedAt > 0) {
      gameState.progress.level4QuadLockStartedAt = 0;
      showStatus(dropped ? "ARRAY DRIFT - SIMULTANEOUS HOLD RESET" : "CHUTE BALANCE DRIFT - HOLD RESET");
    } else if (dropped) {
      showStatus("ARRAY DRIFT DETECTED - RE-SYNC EXPIRED BANK");
    }
  }
}

function updateLevel2Sequence() {
  const sequence = gameState.progress.level2Sequence;
  if (gameState.currentLevel !== 2) {
    return;
  }

  if (
    sequence.step === 1 &&
    gameState.elapsedTime - sequence.leftSyncedAt > LEVEL_2_SEQUENCE_WINDOW
  ) {
    resetLevel2Sequence();
    showStatus("SEQUENCE EXPIRED - PRIME LEFT AGAIN");
    return;
  }

  if (sequence.step === 2) {
    const bothArraysActive = gameState.stroboscopes.every(
      (array) => array.activeUntil > gameState.elapsedTime
    );
    if (!bothArraysActive) {
      resetLevel2Sequence();
      showStatus("DUAL LOCK LOST - RESTART LEFT-TO-RIGHT");
    } else if (
      gameState.elapsedTime - sequence.dualLockStartedAt >= LEVEL_2_DUAL_LOCK_DURATION
    ) {
      sequence.step = 3;
      showStatus("DUAL LOCK COMPLETE - BOTH LANES SYNCHRONIZED");
    }
  }
}

function activateStroboscope(disc) {
  const arrayIndex = disc.targetIndex;
  const array = gameState.stroboscopes[arrayIndex];
  const target = getStroboscopePositions()[arrayIndex];

  const activeDuration = gameState.currentLevel === 4
    ? LEVEL_4_ACTIVE_DURATION
    : gameState.currentLevel === 3 ? LEVEL_3_ACTIVE_DURATION : 8;
  const keepLocked = (gameState.currentLevel === 3 && gameState.level3Complete) ||
    (gameState.currentLevel === 4 && gameState.level4Complete);
  array.aligned = false;
  array.activeUntil = keepLocked
    ? Number.POSITIVE_INFINITY
    : gameState.elapsedTime + activeDuration;
  activateGearBank(arrayIndex);
  disc.state = "returning";

  const requiredGearsFrozen = areRequiredGearsFrozen(arrayIndex);
  if (gameState.currentLevel === 1) {
    if (requiredGearsFrozen && gameState.progress.aligned) {
      gameState.progress.frozen = true;
      if (!gameState.levelComplete) {
        gameState.levelComplete = true;
        gameState.level2Unlocked = true;
        gameState.fractureCycleStartedAt = gameState.elapsedTime + 10;
        addScore(500, target.x, target.y - 24, "+500 LEVEL 01");
        playSoundEffect("levelComplete");
        showStatus("LEVEL 01 COMPLETE - LEVEL 02 UNLOCKED");
      } else {
        addScore(150, target.x, target.y - 24, "+150 SYNC");
        playSoundEffect("freeze");
        showStatus("SYNC LOCKED - FREEZE WAVE");
      }
    } else {
      showStatus("REQUIRED GEARS NOT FROZEN - RETRY SYNC");
    }
  } else if (requiredGearsFrozen) {
    const baseSyncPoints = 150 + gameState.currentLevel * 75;
    let precisionBonus = 0;
    if (gameState.currentLevel >= 3) {
      const zone = getShutterAlignmentZones()[arrayIndex];
      if (zone && Math.abs(disc.originX - zone.x) <= zone.tolerance * 0.45) {
        precisionBonus = 100;
      }
      adjustIntegrity(10);
    }
    const totalPoints = baseSyncPoints + precisionBonus;
    addScore(
      totalPoints,
      target.x,
      target.y - 24,
      precisionBonus > 0 ? `+${totalPoints} EXACT!` : `+${totalPoints} SYNC`
    );
    playSoundEffect("freeze");
    triggerScreenShake(2.5, 0.16);
    if (gameState.currentLevel === 2) {
      registerLevel2LaneSync(arrayIndex);
    } else if (gameState.currentLevel === 3) {
      stabilizeFractureCluster(arrayIndex);
      registerLevel3LaneSync(arrayIndex);
    } else if (gameState.currentLevel === 4) {
      stabilizeFractureCluster(arrayIndex);
      registerLevel4LaneSync(arrayIndex);
    }
  } else {
    showStatus("LANE GEARS NOT FROZEN - RETRY SYNC");
  }

  recordSupply(
    gameState.currentLevel === 4 ? 140 : 158,
    gameState.currentLevel === 4 ? (arrayIndex < 2 ? 0 : 1) : undefined
  );
  gameState.freezeCount += 1;
  gameState.freezeEffect = {
    startedAt: gameState.elapsedTime,
    activeUntil: gameState.elapsedTime + 8,
    x: target.x,
    y: target.y
  };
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
    if (
      (gameState.currentLevel === 3 && gameState.level3Complete) ||
      (gameState.currentLevel === 4 && (gameState.progress.level4QuadLocked || gameState.level4Complete))
    ) {
      gear.state = "frozen";
      continue;
    }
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

let throughputSnapshot = {
  time: -1,
  version: -1,
  total: 0,
  chutes: [0, 0]
};

function computeThroughputSnapshot() {
  if (
    throughputSnapshot.time === gameState.elapsedTime &&
    throughputSnapshot.version === gameState.supplyCacheVersion
  ) {
    return throughputSnapshot;
  }

  const cutoff = gameState.elapsedTime - 60;
  let total = 0;
  let chuteA = 0;
  let chuteB = 0;
  for (const event of gameState.supplyEvents) {
    if (event.time >= cutoff) {
      total += event.amount;
      chuteA += event.chuteAmounts[0];
      chuteB += event.chuteAmounts[1];
    }
  }
  throughputSnapshot = {
    time: gameState.elapsedTime,
    version: gameState.supplyCacheVersion,
    total,
    chutes: [chuteA, chuteB]
  };
  return throughputSnapshot;
}

function recordSupply(amount, preferredChute) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new RangeError("Supply amount must be a positive number.");
  }

  const throughput = getChuteThroughputs();
  let chuteAmounts;
  if (preferredChute === 0 || preferredChute === 1) {
    if (amount <= 2) {
      chuteAmounts = preferredChute === 0 ? [amount, 0] : [0, amount];
    } else {
      const pairedAmount = Math.round(amount * 0.55);
      const balancedAmounts = allocateSupply(amount - pairedAmount, [
        throughput[0] + (preferredChute === 0 ? pairedAmount : 0),
        throughput[1] + (preferredChute === 1 ? pairedAmount : 0)
      ]);
      chuteAmounts = [
        balancedAmounts[0] + (preferredChute === 0 ? pairedAmount : 0),
        balancedAmounts[1] + (preferredChute === 1 ? pairedAmount : 0)
      ];
    }
  } else {
    chuteAmounts = allocateSupply(amount, throughput);
  }
  gameState.frostValue += amount;
  gameState.supplyEvents.push({ time: gameState.elapsedTime, amount, chuteAmounts });
  gameState.supplyEvents = gameState.supplyEvents.filter(
    (event) => event.time >= gameState.elapsedTime - 60
  );
  gameState.supplyCacheVersion += 1;
  for (let index = 0; index < OUTPUT_CHUTE_COUNT; index += 1) {
    if (chuteAmounts[index] > 0) {
      gameState.outputChutes[index].flashUntil = gameState.elapsedTime + 1;
    }
  }
}

function getSupplyThroughput() {
  return computeThroughputSnapshot().total;
}

function getChuteThroughputs() {
  const chutes = computeThroughputSnapshot().chutes;
  return [chutes[0], chutes[1]];
}

function allocateSupply(amount, throughput) {
  const allocation = [0, 0];
  let remaining = amount;
  const lowerThroughputIndex = throughput[0] <= throughput[1] ? 0 : 1;
  const difference = Math.abs(throughput[0] - throughput[1]);
  const catchUpAmount = Math.min(remaining, difference);

  allocation[lowerThroughputIndex] += catchUpAmount;
  remaining -= catchUpAmount;

  const sharedAmount = Math.floor(remaining / OUTPUT_CHUTE_COUNT);
  allocation[0] += sharedAmount;
  allocation[1] += sharedAmount;
  remaining -= sharedAmount * OUTPUT_CHUTE_COUNT;

  if (remaining > 0) {
    allocation[gameState.nextChuteForRemainder] += remaining;
    gameState.nextChuteForRemainder = (gameState.nextChuteForRemainder + 1) % OUTPUT_CHUTE_COUNT;
  }

  return allocation;
}

function updateOutputHud() {
  const chuteThroughputs = getChuteThroughputs();
  const totalThroughput = getSupplyThroughput();

  setHudText(hudElements.totalThroughput, `TOTAL ${totalThroughput.toLocaleString("en-US")} / MIN`);
  for (let index = 0; index < OUTPUT_CHUTE_COUNT; index += 1) {
    const throughput = chuteThroughputs[index];
    const displayedThroughput = Math.min(throughput, MAX_DISPLAYED_CHUTE_THROUGHPUT);
    setHudText(hudElements.chuteRates[index], throughput.toLocaleString("en-US"));
    if (hudElements.chuteProgress[index].value !== displayedThroughput) {
      hudElements.chuteProgress[index].value = displayedThroughput;
    }
  }

  const difference = Math.abs(chuteThroughputs[0] - chuteThroughputs[1]);
  const distributionStatus = totalThroughput === 0
    ? "READY · FLOW ROUTES TO THE LOWER-THROUGHPUT CHUTE"
    : difference === 0
      ? "BALANCED FLOW · BOTH CHUTES SHARE THE SUPPLY"
      : `BALANCING FLOW · CHUTE ${chuteThroughputs[0] < chuteThroughputs[1] ? "A" : "B"} PRIORITIZED`;
  setHudText(hudElements.distributionStatus, distributionStatus);
}

function getLevel2OutputMetrics() {
  const chuteThroughputs = getChuteThroughputs();
  const totalThroughput = chuteThroughputs[0] + chuteThroughputs[1];
  const balancePercent = totalThroughput > 0
    ? Math.abs(chuteThroughputs[0] - chuteThroughputs[1]) / totalThroughput * 100
    : 0;

  return { chuteThroughputs, balancePercent };
}

function formatLevelTime(seconds) {
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainingSeconds = String(wholeSeconds % 60).padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function updateLevel2Completion() {
  if (
    gameState.currentLevel !== 2 ||
    gameState.level2Complete ||
    gameState.progress.level2Sequence.step !== 3
  ) {
    return;
  }

  const { chuteThroughputs, balancePercent } = getLevel2OutputMetrics();
  const bothChutesAtTarget = chuteThroughputs.every(
    (throughput) => throughput >= LEVEL_2_CHUTE_TARGET
  );
  if (!bothChutesAtTarget || balancePercent > LEVEL_2_BALANCE_TOLERANCE * 100) {
    return;
  }

  const completionTime = gameState.elapsedTime;
  const grade = balancePercent <= 1 && completionTime <= 120
    ? "PERFECT"
    : balancePercent <= 3 && completionTime <= 240
      ? "EXCELLENT"
      : "STABLE";
  gameState.level2Complete = true;
  gameState.level3Unlocked = true;
  gameState.level2Performance = {
    grade,
    completionTime,
    chuteThroughputs,
    balancePercent
  };
  const gradeBonus = grade === "PERFECT" ? 400 : grade === "EXCELLENT" ? 250 : 100;
  addScore(1000 + gradeBonus, gameState.width * 0.5, gameState.height * 0.25, `+${1000 + gradeBonus} LEVEL 02`);
  playSoundEffect("levelComplete");
  triggerScreenShake(3.5, 0.25);
  hudElements.completionTitle.textContent = "LEVEL 02 COMPLETE";
  hudElements.completionDetail.textContent =
    `${grade} FLOW · A ${chuteThroughputs[0]} / B ${chuteThroughputs[1]} · ` +
    `Δ ${balancePercent.toFixed(1)}% · ${formatLevelTime(completionTime)}`;
  hudElements.completionUnlock.textContent = "LEVEL 03 UNLOCKED";
  showStatus(`LEVEL 02 COMPLETE - ${grade} FLOW - LEVEL 03 UNLOCKED`);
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

function getRequiredGearFreezeCount(arrayIndex) {
  return gameState.gears.filter(
    (gear) => gear.arrayIndex === arrayIndex && gear.state === "frozen"
  ).length;
}

function areRequiredGearsFrozen(arrayIndex) {
  const requiredGears = gameState.gears.filter((gear) => gear.arrayIndex === arrayIndex);
  const requiredCount = gameState.currentLevel === 4
    ? 4
    : gameState.currentLevel === 3 ? 3 : REQUIRED_GEAR_COUNT;
  return requiredGears.length === requiredCount &&
    requiredGears.every((gear) => gear.state === "frozen");
}

function updateLevel2Hud() {
  const leftGear = getGearBankState(0);
  const rightGear = getGearBankState(1);
  const leftArray = getShutterState(0);
  const rightArray = getShutterState(1);
  const sequence = gameState.progress.level2Sequence;
  const { chuteThroughputs, balancePercent } = gameState.level2Performance || getLevel2OutputMetrics();
  const chuteAReady = chuteThroughputs[0] >= LEVEL_2_CHUTE_TARGET;
  const chuteBReady = chuteThroughputs[1] >= LEVEL_2_CHUTE_TARGET;
  const bothChutesReady = chuteAReady && chuteBReady;
  const balanceReady = bothChutesReady &&
    balancePercent <= LEVEL_2_BALANCE_TOLERANCE * 100;
  const completedObjectives = Number(sequence.step === 3) +
    Number(chuteAReady) +
    Number(chuteBReady) +
    Number(balanceReady);
  const hasActiveArray = leftArray.state === "active" || rightArray.state === "active";
  const arrayState = leftArray.state === "warning" || rightArray.state === "warning"
    ? "warning"
    : hasActiveArray ? "active" : "idle";
  const tutorialStep = gameState.level2Complete
    ? "LEVEL 02 COMPLETE"
    : sequence.step === 3
      ? "BALANCE OUTPUT CHUTES"
    : sequence.step === 2
      ? "HOLD BOTH LANES"
      : sequence.step === 1
        ? "LEFT PRIMED · SYNC RIGHT"
        : "SYNC LEFT LANE FIRST";
  const instructions = gameState.statusUntil > gameState.elapsedTime
    ? gameState.statusMessage
    : gameState.level2Complete
      ? `Level 02 cleared with ${gameState.level2Performance.grade} flow. Level 03 is unlocked.`
      : sequence.step === 3
        ? `Dual lock secured. Route at least ${LEVEL_2_CHUTE_TARGET} units/min through each chute and keep the difference within 5%.`
      : sequence.step === 2
        ? "Keep both arrays active together until the 2-second dual lock completes."
        : sequence.step === 1
          ? "Press F on the right lane's FIRE cue within 5 seconds to complete the pair."
          : "Press F on the left lane's FIRE cue first. Then sync the right lane within 5 seconds.";

  setHudStatus(hudElements.gearState, `LEFT ${leftGear.toUpperCase()}`, leftGear);
  setHudText(hudElements.gearDetail, `RIGHT ${rightGear.toUpperCase()} · SEPARATE BANKS`);
  setHudStatus(hudElements.arrayState, `LEFT ${leftArray.label}`, arrayState);
  setHudText(hudElements.arrayDetail, `RIGHT ${rightArray.label} · INDEPENDENT TARGETS`);
  setHudText(hudElements.levelHeading, "LEVEL 02 · SPLIT-LANE STORAGE");
  hudElements.progress.setAttribute("aria-label", "Level 02 completion objectives");
  if (hudElements.progress.max !== 4) {
    hudElements.progress.max = 4;
  }
  if (hudElements.progress.value !== completedObjectives) {
    hudElements.progress.value = completedObjectives;
  }
  setHudText(hudElements.progressLabel, `${completedObjectives} / 4`);
  setHudStatus(
    hudElements.tutorialStep,
    tutorialStep,
    gameState.level2Complete
      ? "active"
      : sequence.step === 3 ? "warning" : sequence.step === 2 ? "active" : "idle"
  );
  setHudText(hudElements.alignmentProgress, `DUAL LOCK ${Number(sequence.step === 3)} / 1`);
  setHudText(
    hudElements.freezeProgress,
    `CHUTE A ${Math.floor(chuteThroughputs[0])} / ${LEVEL_2_CHUTE_TARGET}`
  );
  setHudText(
    hudElements.crossingProgress,
    `CHUTE B ${Math.floor(chuteThroughputs[1])} / ${LEVEL_2_CHUTE_TARGET}`
  );
  setHudText(
    hudElements.distributionStatus,
    bothChutesReady
      ? `BALANCE Δ ${balancePercent.toFixed(1)}% · LIMIT ≤5.0% · ${balanceReady ? "PASSED" : "REQUIRED"}`
      : `BALANCE PENDING · ${LEVEL_2_CHUTE_TARGET} / MIN EACH · LIMIT ≤5.0%`
  );
  setHudStatus(hudElements.fractureState, "INACTIVE", "idle");
  setHudText(hudElements.fractureDetail, "SPLIT-LANE SYSTEMS ACTIVE");
  setHudText(hudElements.instructions, instructions);
  hudElements.completion.hidden = !gameState.level2Complete;
  hudElements.enterLevel2.hidden = gameState.level2Complete;
  hudElements.enterLevel3.hidden = !gameState.level3Unlocked;
  hudElements.enterLevel4.hidden = true;
}

function updateLevel3Hud() {
  const systems = gameState.progress.level3Systems;
  const activeSystems = systems.filter(Boolean).length;
  const bankStates = [0, 1, 2].map((index) => getGearBankState(index));
  const arrayStates = [0, 1, 2].map((index) => getShutterState(index));
  const zones = getShutterAlignmentZones();
  const discAligned = zones.map((zone) => {
    const disc = gameState.discs.find((item) => item.homeIndex === zone.arrayIndex);
    return Boolean(disc && isDiscPositioned(disc, zone.arrayIndex));
  });
  const alignedCount = discAligned.filter(Boolean).length;
  const masterClock = getLevel3MasterClock();
  const masterBeatLabel = masterClock.slot === 0
    ? "MASTER"
    : `SYNC ${String.fromCharCode(64 + masterClock.slot)}`;
  const triLockElapsed = gameState.level3Complete
    ? LEVEL_3_TRI_LOCK_DURATION
    : activeSystems === 3 && gameState.progress.level3TriLockStartedAt > 0
      ? Math.min(
          LEVEL_3_TRI_LOCK_DURATION,
          Math.max(0, gameState.elapsedTime - gameState.progress.level3TriLockStartedAt)
        )
      : 0;
  const fractures = getFrostFractures();
  const dangerCount = fractures.filter((fracture) => fracture.state === "danger").length;
  const warningCount = fractures.filter((fracture) => fracture.state === "warning").length;
  const stabilizedCount = fractures.filter((fracture) => fracture.state === "stabilized").length;
  const safeCount = fractures.length - dangerCount;
  const fractureState = dangerCount > 0
    ? "danger"
    : warningCount > 0
      ? "warning"
      : "active";
  const gearState = bankStates.every((state) => state === "frozen")
    ? "frozen"
    : bankStates.includes("frozen")
      ? "frozen"
      : bankStates.includes("synchronized") ? "synchronized" : "spinning";
  const arrayState = gameState.level3Complete || activeSystems === 3
    ? "active"
    : arrayStates.some((array) => array.state === "active")
      ? "active"
      : arrayStates.some((array) => array.state === "warning") ? "warning" : "idle";
  const completedObjectives = activeSystems + Number(gameState.level3Complete);
  const tutorialStep = gameState.level3Complete
    ? "LEVEL 03 COMPLETE"
    : activeSystems === 3
      ? `TRI-LOCK ${triLockElapsed.toFixed(1)} / ${LEVEL_3_TRI_LOCK_DURATION.toFixed(1)}S`
      : alignedCount < 3
        ? "POSITION DISCS ON MARKERS"
        : "FIRE ON SYNC CADENCE";
  const instructions = gameState.statusUntil > gameState.elapsedTime
    ? gameState.statusMessage
    : gameState.level3Complete
      ? "All three stroboscope arrays are synchronized and all gear systems are frozen in harmonic lock."
      : activeSystems === 3
        ? "All three arrays synced. Hold simultaneous synchronization for 2 seconds to lock all gear systems."
        : alignedCount === 0
          ? "Push each shutter disc onto its calibrated floor marker (POS A, B, C), face the array, and press F on FIRE."
          : "Keep all 3 arrays active together: position each disc on its marker, then fire on its synchronized beat.";

  setHudStatus(
    hudElements.gearState,
    gameState.level3Complete ? "ALL 3 SYSTEMS FROZEN" : `${activeSystems} / 3 SYSTEMS SYNCED`,
    gearState
  );
  setHudText(
    hudElements.gearDetail,
    `A ${bankStates[0].toUpperCase()} · B ${bankStates[1].toUpperCase()} · C ${bankStates[2].toUpperCase()}`
  );
  setHudStatus(
    hudElements.arrayState,
    activeSystems === 3 && !gameState.level3Complete
      ? `TRI-LOCK ${triLockElapsed.toFixed(1)} / 2.0S`
      : `${activeSystems} / 3 ARRAYS SYNCED`,
    arrayState
  );
  setHudText(
    hudElements.arrayDetail,
    `ALIGNED ${alignedCount} / 3 · CADENCE ${masterBeatLabel}`
  );
  setHudText(hudElements.levelHeading, "LEVEL 03 · MULTI-STROBOSCOPE SYNC");
  hudElements.progress.setAttribute("aria-label", "Level 03 multi-stroboscope synchronization objectives");
  if (hudElements.progress.max !== 4) {
    hudElements.progress.max = 4;
  }
  if (hudElements.progress.value !== completedObjectives) {
    hudElements.progress.value = completedObjectives;
  }
  setHudText(hudElements.progressLabel, `${completedObjectives} / 4`);
  setHudStatus(
    hudElements.tutorialStep,
    tutorialStep,
    gameState.level3Complete ? "active" : activeSystems === 3 ? "active" : "warning"
  );
  setHudText(
    hudElements.alignmentProgress,
    `A ${discAligned[0] ? "POS" : "OFF"} · SYNC ${Number(systems[0])}`
  );
  setHudText(
    hudElements.freezeProgress,
    `B ${discAligned[1] ? "POS" : "OFF"} · SYNC ${Number(systems[1])}`
  );
  setHudText(
    hudElements.crossingProgress,
    `C ${discAligned[2] ? "POS" : "OFF"} · SYNC ${Number(systems[2])}`
  );
  setHudStatus(
    hudElements.fractureState,
    gameState.level3Complete
      ? "ALL PLATFORMS CRYO-SEALED"
      : dangerCount > 0
        ? `${dangerCount} RUPTURE${dangerCount > 1 ? "S" : ""} · ${safeCount} SAFE`
        : warningCount > 0
          ? `${warningCount} WARNING · ${gameState.fractureScheduler.activePattern}`
          : stabilizedCount > 0
            ? `${stabilizedCount} SEALED · SAFE NAVIGATION`
            : "ALL DECKS STABLE",
    fractureState
  );
  setHudText(
    hudElements.fractureDetail,
    `${gameState.fractureScheduler.activePattern} · SAFE CROSSINGS ${gameState.fractureScheduler.safeCrossings} · SYNC ARRAYS TO SEAL`
  );
  setHudText(hudElements.instructions, instructions);
  if (gameState.level3Complete && gameState.level3Performance) {
    hudElements.completionTitle.textContent = "LEVEL 03 COMPLETE";
    hudElements.completionDetail.textContent =
      `TRI-ARRAY HARMONIC LOCK · ${gameState.level3Performance.totalThroughput} / MIN · ` +
      `${formatLevelTime(gameState.level3Performance.completionTime)}`;
    hudElements.completionUnlock.textContent = "LEVEL 04 UNLOCKED";
  }
  hudElements.completion.hidden = !gameState.level3Complete;
  hudElements.enterLevel2.hidden = true;
  hudElements.enterLevel3.hidden = true;
  hudElements.enterLevel4.hidden = !gameState.level4Unlocked;
}

function updateLevel4Hud() {
  const systems = gameState.progress.level4Systems;
  const activeSystems = systems.filter(Boolean).length;
  const quadLocked = gameState.progress.level4QuadLocked;
  const bankStates = [0, 1, 2, 3].map((index) => getGearBankState(index));
  const arrayStates = [0, 1, 2, 3].map((index) => getShutterState(index));
  const zones = getShutterAlignmentZones();
  const discAligned = zones.map((zone) => {
    const disc = gameState.discs.find((item) => item.homeIndex === zone.arrayIndex);
    return Boolean(disc && isDiscPositioned(disc, zone.arrayIndex));
  });
  const alignedCount = discAligned.filter(Boolean).length;
  const masterClock = getLevel3MasterClock();
  const masterBeatLabel = masterClock.slot === 0
    ? "MASTER"
    : `SYNC ${String.fromCharCode(64 + masterClock.slot)}`;
  const quadLockElapsed = quadLocked
    ? LEVEL_4_QUAD_LOCK_DURATION
    : activeSystems === 4 && gameState.progress.level4QuadLockStartedAt > 0
      ? Math.min(
          LEVEL_4_QUAD_LOCK_DURATION,
          Math.max(0, gameState.elapsedTime - gameState.progress.level4QuadLockStartedAt)
        )
      : 0;
  const { chuteThroughputs, balancePercent } = gameState.level4Performance || getLevel2OutputMetrics();
  const chuteAReady = chuteThroughputs[0] >= LEVEL_4_CHUTE_TARGET;
  const chuteBReady = chuteThroughputs[1] >= LEVEL_4_CHUTE_TARGET;
  const bothChutesReady = chuteAReady && chuteBReady;
  const balanceReady = bothChutesReady && balancePercent <= LEVEL_4_BALANCE_TOLERANCE * 100;
  const simultaneousReady = activeSystems === 4 && balanceReady;
  const completedObjectives = Number(activeSystems === 4) + Number(chuteAReady) + Number(chuteBReady) + Number(balanceReady);
  const fractures = getFrostFractures();
  const dangerCount = fractures.filter((fracture) => fracture.state === "danger").length;
  const warningCount = fractures.filter((fracture) => fracture.state === "warning").length;
  const stabilizedCount = fractures.filter((fracture) => fracture.state === "stabilized").length;
  const safeCount = fractures.length - dangerCount;
  const fractureState = dangerCount > 0 ? "danger" : warningCount > 0 ? "warning" : "active";
  const gearState = bankStates.every((state) => state === "frozen")
    ? "frozen"
    : bankStates.includes("frozen")
      ? "frozen"
      : bankStates.includes("synchronized") ? "synchronized" : "spinning";
  const arrayState = quadLocked
    ? "active"
    : arrayStates.some((array) => array.state === "active")
      ? "active"
      : arrayStates.some((array) => array.state === "warning") ? "warning" : "idle";
  const tutorialStep = gameState.level4Complete
    ? "LEVEL 04 COMPLETE"
    : simultaneousReady
      ? `SIMULTANEOUS HOLD ${quadLockElapsed.toFixed(1)} / ${LEVEL_4_QUAD_LOCK_DURATION.toFixed(1)}S`
      : activeSystems === 4
        ? "BALANCE CHUTES TO 420 / MIN"
        : alignedCount < 4
          ? "CROSS-ALIGN 4 DISCS"
          : "SYNC ALL 4 & PUMP CHUTES";
  const instructions = gameState.statusUntil > gameState.elapsedTime
    ? gameState.statusMessage
    : gameState.level4Complete
      ? `Extreme Vault mastered with ${gameState.level4Performance.grade} flow. All four gear systems and distribution chutes are locked.`
      : simultaneousReady
        ? "All arrays active and both chutes balanced at target! Hold steady for 2.5 seconds."
        : activeSystems === 4
          ? `All 4 arrays active. Pump & balance Chute A (Arrays A/B) and Chute B (Arrays C/D) to ${LEVEL_4_CHUTE_TARGET}/min within 4%.`
          : "Simultaneous management: A/B pump Chute A, C/D pump Chute B. Cross-align discs, dodge cryo vents & fractures, and sync all 4 together.";

  setHudStatus(
    hudElements.gearState,
    quadLocked ? "ALL 4 SYSTEMS FROZEN" : `${activeSystems} / 4 SYSTEMS PUMPING`,
    gearState
  );
  setHudText(
    hudElements.gearDetail,
    `A ${bankStates[0].slice(0, 4).toUpperCase()} · B ${bankStates[1].slice(0, 4).toUpperCase()} · C ${bankStates[2].slice(0, 4).toUpperCase()} · D ${bankStates[3].slice(0, 4).toUpperCase()}`
  );
  setHudStatus(
    hudElements.arrayState,
    simultaneousReady && !quadLocked
      ? `HOLD ${quadLockElapsed.toFixed(1)} / 2.5S`
      : `${activeSystems} / 4 ARRAYS SYNCED`,
    arrayState
  );
  setHudText(
    hudElements.arrayDetail,
    `ALIGNED ${alignedCount} / 4 · CADENCE ${masterBeatLabel}`
  );
  setHudText(hudElements.levelHeading, "LEVEL 04 · EXTREME VAULT");
  hudElements.progress.setAttribute("aria-label", "Level 04 simultaneous system objectives");
  if (hudElements.progress.max !== 4) {
    hudElements.progress.max = 4;
  }
  if (hudElements.progress.value !== completedObjectives) {
    hudElements.progress.value = completedObjectives;
  }
  setHudText(hudElements.progressLabel, `${completedObjectives} / 4`);
  setHudStatus(
    hudElements.tutorialStep,
    tutorialStep,
    gameState.level4Complete || simultaneousReady ? "active" : "warning"
  );
  setHudText(
    hudElements.alignmentProgress,
    `ARRAYS ${activeSystems} / 4 · POS ${alignedCount} / 4`
  );
  setHudText(
    hudElements.freezeProgress,
    `CHUTE A ${Math.floor(chuteThroughputs[0])} / ${LEVEL_4_CHUTE_TARGET}`
  );
  setHudText(
    hudElements.crossingProgress,
    `CHUTE B ${Math.floor(chuteThroughputs[1])} / ${LEVEL_4_CHUTE_TARGET}`
  );
  setHudText(
    hudElements.distributionStatus,
    bothChutesReady
      ? `SIMULTANEOUS BALANCE Δ ${balancePercent.toFixed(1)}% · LIMIT ≤4.0% · ${balanceReady ? "PASSED" : "REQUIRED"}`
      : `A/B → CHUTE A · C/D → CHUTE B · TARGET ${LEVEL_4_CHUTE_TARGET}/MIN · LIMIT ≤4.0%`
  );
  setHudStatus(
    hudElements.fractureState,
    gameState.level4Complete
      ? "ALL DECKS CRYO-SEALED"
      : dangerCount > 0
        ? `${dangerCount} RUPTURE${dangerCount > 1 ? "S" : ""} · ${safeCount} SAFE`
        : warningCount > 0
          ? `${warningCount} WARNING · ${gameState.fractureScheduler.activePattern}`
          : stabilizedCount > 0
            ? `${stabilizedCount} SEALED · SAFE NAVIGATION`
            : "ALL DECKS STABLE",
    fractureState
  );
  setHudText(
    hudElements.fractureDetail,
    `${gameState.fractureScheduler.activePattern} · CROSSINGS ${gameState.fractureScheduler.safeCrossings} · SYNC TO SEAL`
  );
  setHudText(hudElements.instructions, instructions);
  if (gameState.level4Complete && gameState.level4Performance) {
    hudElements.completionTitle.textContent = "LEVEL 04 COMPLETE";
    hudElements.completionDetail.textContent =
      `${gameState.level4Performance.grade} FLOW · A ${chuteThroughputs[0]} / B ${chuteThroughputs[1]} · ` +
      `Δ ${balancePercent.toFixed(1)}% · ${formatLevelTime(gameState.level4Performance.completionTime)}`;
    hudElements.completionUnlock.textContent = "EXTREME VAULT MASTERED";
  }
  hudElements.completion.hidden = !gameState.level4Complete;
  hudElements.enterLevel2.hidden = true;
  hudElements.enterLevel3.hidden = true;
  hudElements.enterLevel4.hidden = true;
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
  if (hudElements.headerScore) {
    setHudText(hudElements.headerScore, `SCORE ${gameState.score.toLocaleString("en-US")}`);
  }
  if (hudElements.headerIntegrity) {
    setHudText(hudElements.headerIntegrity, `INTEGRITY ${gameState.integrity}%`);
    hudElements.headerIntegrity.dataset.state = gameState.integrity <= 30
      ? "danger"
      : gameState.integrity <= 60 ? "warning" : "active";
  }
  updateOutputHud();
  if (gameState.currentLevel === 2) {
    updateLevel2Hud();
    return;
  }
  if (gameState.currentLevel === 3) {
    updateLevel3Hud();
    return;
  }
  if (gameState.currentLevel === 4) {
    updateLevel4Hud();
    return;
  }

  const gearState = getGearBankState(0);
  setHudStatus(hudElements.gearState, gearState.toUpperCase(), gearState);
  const arrayState = getShutterState(0);
  setHudStatus(hudElements.arrayState, arrayState.label, arrayState.state);
  const arrayDetail = gameState.statusUntil > gameState.elapsedTime
    ? gameState.statusMessage
    : gameState.stroboscopes[0].aligned
      ? "DISC ALIGNED · WAIT FOR SYNC"
      : arrayState.state === "active"
        ? "SYNC LOCKED · FREEZE WAVE"
        : "ONE ARRAY · TWO GEARS";
  setHudText(hudElements.arrayDetail, arrayDetail);

  const fractureState = getFractureCycleState();
  const fractureStatus = {
    locked: { label: "LOCKED", state: "idle", detail: "COMPLETE SHUTTER TRAINING" },
    arming: { label: "ARMING", state: "warning", detail: "SAFE FLOOR · INTRO SOON" },
    stable: { label: "STABLE", state: "active", detail: "SAFE TO CROSS THE PLATFORM" },
    warning: { label: "WARNING", state: "warning", detail: "MOVE OFF THE PLATFORM" },
    danger: { label: "UNSAFE", state: "danger", detail: "STAY ON THE SAFE FLOOR" }
  }[fractureState];
  const frozenGearCount = gameState.progress.frozen
    ? REQUIRED_GEAR_COUNT
    : getRequiredGearFreezeCount(0);
  const completed = Number(gameState.progress.aligned) + frozenGearCount;
  const total = 1 + REQUIRED_GEAR_COUNT;
  const tutorialStep = gameState.levelComplete
    ? "LEVEL 01 COMPLETE"
    : !gameState.progress.aligned
      ? "ALIGN THE SHUTTER"
      : "WAIT FOR SYNC";
  const instructions = !gameState.progress.aligned
    ? "Walk into the shutter disc to move it. Face the array and press F to launch and align it."
    : !gameState.progress.frozen
      ? "The disc is aligned. Watch the flashing array; the SYNC pulse freezes both gears."
      : gameState.progress.safeCrossing
        ? "Level 01 complete. You crossed safely during a stable phase; the fracture will keep cycling."
        : fractureState === "arming"
          ? "Level 01 complete. The optional fracture drill starts soon; the open floor stays safe."
          : fractureState === "warning"
            ? "Warning: leave the raised platform now. Wait on the open floor for a stable phase."
            : fractureState === "danger"
              ? "The fracture is unsafe. Stay on the open floor until the crack glows stable again."
              : "The crack is stable. Jump onto the raised platform and cross the glowing fracture.";

  if (hudElements.progress.max !== total) {
    hudElements.progress.max = total;
  }
  hudElements.progress.setAttribute("aria-label", "Level 01 completion objectives");
  if (hudElements.progress.value !== completed) {
    hudElements.progress.value = completed;
  }
  setHudText(hudElements.levelHeading, "LEVEL 01 · SHUTTER TRAINING");
  setHudText(hudElements.progressLabel, `${completed} / ${total}`);
  setHudStatus(
    hudElements.tutorialStep,
    tutorialStep,
    gameState.levelComplete ? "active" : "warning"
  );
  setHudText(hudElements.alignmentProgress, `ALIGNMENT ${Number(gameState.progress.aligned)} / 1`);
  setHudText(hudElements.freezeProgress, `REQUIRED GEARS ${frozenGearCount} / ${REQUIRED_GEAR_COUNT}`);
  setHudText(hudElements.crossingProgress, `OPTIONAL CROSSING ${Number(gameState.progress.safeCrossing)} / 1`);
  setHudStatus(hudElements.fractureState, fractureStatus.label, fractureStatus.state);
  setHudText(hudElements.fractureDetail, fractureStatus.detail);
  setHudText(hudElements.instructions, instructions);
  hudElements.completion.hidden = !gameState.level2Unlocked;
  hudElements.enterLevel2.disabled = !gameState.level2Unlocked;
  hudElements.enterLevel3.hidden = true;
  hudElements.enterLevel4.hidden = true;
}

function getPlayerTargetArrayIndex() {
  if (gameState.stroboscopes.length === 1) {
    return 0;
  }
  if (gameState.currentLevel >= 3) {
    const laneCount = gameState.currentLevel === 4 ? 4 : 3;
    const playerCenterX = gameState.player.x + gameState.player.width / 2;
    return Math.min(laneCount - 1, Math.floor(playerCenterX / gameState.width * laneCount));
  }
  return gameState.player.facing < 0 ? 0 : 1;
}

function launchNearestDisc() {
  const player = gameState.player;
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  let targetIndex = getPlayerTargetArrayIndex();
  const availableDiscs = gameState.discs.filter((disc) =>
    disc.state === "idle" &&
    (gameState.currentLevel !== 2 || disc.homeIndex === targetIndex)
  );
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
    showStatus(gameState.currentLevel >= 2
      ? `MOVE CLOSER TO THE ${gameState.stroboscopes[targetIndex].side.toUpperCase()} LANE DISC`
      : "MOVE CLOSER TO A SHUTTER DISC");
    return;
  }

  if (gameState.currentLevel >= 3) {
    targetIndex = nearestDisc.homeIndex;
  }

  if (gameState.currentLevel >= 3 && !isDiscPositioned(nearestDisc, targetIndex)) {
    const zone = getShutterAlignmentZones()[targetIndex];
    const delta = Math.round(zone.x - nearestDisc.x);
    const directionLabel = delta > 0 ? "RIGHT" : "LEFT";
    showStatus(`POSITION DISC ON ${zone.label} (${directionLabel} ${Math.abs(delta)}PX)`);
    return;
  }

  const target = getStroboscopePositions()[targetIndex];
  const horizontalDelta = target.x - nearestDisc.x;
  if (Math.abs(horizontalDelta) > 2 && Math.sign(horizontalDelta) !== player.facing) {
    showStatus("TURN TO FACE THE STROBOSCOPE ARRAY");
    return;
  }
  if (gameState.currentLevel >= 2 && !getStrobePattern(targetIndex).launchWindow) {
    showStatus(`WAIT FOR ${gameState.stroboscopes[targetIndex].side.toUpperCase()} FIRE CUE`);
    return;
  }
  const deltaX = target.x - nearestDisc.x;
  const deltaY = target.y - nearestDisc.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;
  nearestDisc.state = "flying";
  nearestDisc.originX = nearestDisc.x;
  nearestDisc.originY = nearestDisc.y;
  nearestDisc.targetIndex = targetIndex;
  nearestDisc.flightTime = 0;
  nearestDisc.velocityX = deltaX / distance * SHUTTER_LAUNCH_SPEED;
  nearestDisc.velocityY = deltaY / distance * SHUTTER_LAUNCH_SPEED;
  playSoundEffect("launch");
  showStatus(`DISC LAUNCHED - ${gameState.stroboscopes[targetIndex].side.toUpperCase()} ARRAY`);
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
        const array = gameState.stroboscopes[disc.targetIndex];
        disc.x = target.x;
        disc.y = target.y;
        disc.velocityX = 0;
        disc.velocityY = 0;
        if (gameState.currentLevel >= 2) {
          const arrivalPattern = getStrobePattern(
            disc.targetIndex,
            gameState.elapsedTime + deltaTime
          );
          if (arrivalPattern.syncWindow) {
            activateStroboscope(disc);
          } else {
            array.aligned = false;
            disc.state = "returning";
            addScore(-25, target.x, target.y - 20, "-25 MISS");
            playSoundEffect("miss");
            showStatus(`MISSED ${array.side.toUpperCase()} SYNC WINDOW - RETRY`);
          }
        } else {
          array.aligned = true;
          gameState.progress.aligned = true;
          disc.state = "aligning";
          showStatus("DISC ALIGNED - WAIT FOR SYNC");
        }
      } else if (disc.flightTime > 2.5) {
        disc.state = "returning";
        if (gameState.currentLevel >= 2) {
          showStatus("DISC MISSED ARRAY - RETRY THE LANE");
        }
      }
    } else if (disc.state === "aligning") {
      const target = getStroboscopePositions()[disc.targetIndex];
      const array = gameState.stroboscopes[disc.targetIndex];
      const pattern = getStrobePattern(disc.targetIndex, gameState.elapsedTime + deltaTime);
      disc.x = target.x;
      disc.y = target.y;
      disc.angle += deltaTime * 5;

      if (pattern.syncWindow) {
        activateStroboscope(disc);
      } else if (gameState.currentLevel >= 2) {
        array.aligned = false;
        disc.state = "returning";
        addScore(-25, target.x, target.y - 20, "-25 MISS");
        playSoundEffect("miss");
        showStatus(`MISSED ${array.side.toUpperCase()} SYNC WINDOW - RETRY`);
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
        const inAlignmentCradle = gameState.currentLevel >= 3 &&
          isDiscPositioned(disc, disc.homeIndex);
        const friction = (inAlignmentCradle ? 1250 : 720) * deltaTime;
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
  const previousWidth = gameState.width;

  gameState.width = bounds.width;
  gameState.height = bounds.height;
  canvas.width = Math.round(bounds.width * pixelRatio);
  canvas.height = Math.round(bounds.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  backdropCache.dirty = true;
  gameState.needsStaticRender = true;

  if (previousWidth > 0 && gameState.width > 0 && gameState.width !== previousWidth) {
    const scaleX = gameState.width / previousWidth;
    gameState.player.x *= scaleX;
    for (const disc of gameState.discs) {
      disc.x *= scaleX;
      disc.originX *= scaleX;
      if (disc.state === "returning" || (disc.state === "idle" && disc.grounded)) {
        disc.originY = getFloorY() - disc.radius;
      }
    }
  }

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
  if (!gameState.width || !gameState.height) {
    return;
  }
  const player = gameState.player;
  const previousCenterX = player.x + player.width / 2;
  const wasGrounded = player.grounded;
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

  if (gameState.launchQueued) {
    launchNearestDisc();
  }
  gameState.launchQueued = false;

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
          const playerCenterX = player.x + player.width / 2;
          const edgeDirection = Math.sign(playerCenterX - fracture.centerX);
          player.velocityY = Math.max(player.velocityY, 220);
          if (edgeDirection !== 0) {
            player.velocityX += edgeDirection * 55;
          }
          gameState.fractureImpact = {
            x: fracture.centerX,
            y: fracture.y,
            activeUntil: gameState.elapsedTime + 0.65
          };
          if (gameState.elapsedTime - gameState.fractureScheduler.lastBreachAt > 0.6) {
            gameState.fractureScheduler.breachCount += 1;
            gameState.fractureScheduler.lastBreachAt = gameState.elapsedTime;
            addScore(-40, fracture.centerX, fracture.y - 14, "-40 BREACH");
            playSoundEffect("fracture");
            triggerScreenShake(4.5, 0.28);
            adjustIntegrity(-25, "FROST FRACTURE BREACH");
          }
          if (gameState.statusUntil <= gameState.elapsedTime) {
            showStatus("FROST FRACTURE BREACH - PLATFORM UNSAFE");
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

  for (const vent of getCryoVents()) {
    if (vent.state !== "active") {
      continue;
    }
    const playerCenterX = player.x + player.width / 2;
    const overlapsX = Math.abs(playerCenterX - vent.x) < vent.width * 0.58;
    const overlapsY = player.y + player.height > vent.floorY - vent.height &&
      player.y < vent.floorY + 2;
    if (overlapsX && overlapsY && gameState.elapsedTime - gameState.lastVentHitAt > 0.55) {
      gameState.lastVentHitAt = gameState.elapsedTime;
      const knockDir = playerCenterX >= vent.x ? 1 : -1;
      player.velocityY = -310;
      player.velocityX = knockDir * 210;
      player.grounded = false;
      gameState.fractureImpact = {
        x: vent.x,
        y: vent.floorY - 18,
        activeUntil: gameState.elapsedTime + 0.65
      };
      addScore(-40, vent.x, vent.floorY - 40, "-40 VENT SURGE");
      playSoundEffect("fracture");
      triggerScreenShake(4, 0.24);
      adjustIntegrity(-20, "CRYO VENT OVERLOAD");
      showStatus("CRYO VENT SURGE - JUMP OR ROUTE CATWALKS");
    }
  }

  if (player.y < 0) {
    player.y = 0;
    player.velocityY = 0;
  }

  if (
    gameState.currentLevel >= 3 &&
    wasGrounded &&
    player.grounded
  ) {
    const currentCenterX = player.x + player.width / 2;
    const platforms = getPlatforms();
    const nodes = getLevel3FractureNodes();
    const crossingReward = gameState.currentLevel === 4 ? 30 : 25;
    for (const fracture of fractures) {
      if (fracture.state !== "stable" && fracture.state !== "stabilized") {
        continue;
      }
      const platform = platforms[fracture.platformIndex];
      const isOnPlatform = platform && Math.abs(player.y + player.height - platform.y) < 1;
      const crossedFracture = (
        previousCenterX <= fracture.centerX && currentCenterX >= fracture.centerX
      ) || (
        previousCenterX >= fracture.centerX && currentCenterX <= fracture.centerX
      );
      const node = nodes[fracture.platformIndex];
      if (isOnPlatform && crossedFracture && node && gameState.elapsedTime - node.lastCrossedAt > 3) {
        node.lastCrossedAt = gameState.elapsedTime;
        gameState.fractureScheduler.safeCrossings += 1;
        recordSupply(
          crossingReward,
          gameState.currentLevel === 4 ? (fracture.platformIndex < 3 ? 0 : 1) : undefined
        );
        addScore(75, fracture.centerX, fracture.y - 16, "+75 SAFE");
        if (gameState.statusUntil <= gameState.elapsedTime) {
          showStatus(`SAFE NAVIGATION - +${crossingReward} CRYO SUPPLY`);
        }
        break;
      }
    }
  }

  if (
    gameState.currentLevel === 1 &&
    wasGrounded &&
    player.grounded &&
    !gameState.progress.safeCrossing &&
    getFractureCycleState() === "stable"
  ) {
    const fracture = getFrostFractures()[0];
    if (fracture) {
      const currentCenterX = player.x + player.width / 2;
      const crossedFracture = (
        previousCenterX <= fracture.centerX && currentCenterX >= fracture.centerX
      ) || (
        previousCenterX >= fracture.centerX && currentCenterX <= fracture.centerX
      );
      const platform = getPlatforms()[fracture.platformIndex];
      const isOnPlatform = Math.abs(player.y + player.height - platform.y) < 1;
      if (crossedFracture && isOnPlatform) {
        gameState.progress.safeCrossing = true;
        addScore(250, fracture.centerX, fracture.y - 16, "+250 CROSSING");
        playSoundEffect("freeze");
        showStatus("SAFE CROSSING - FRACTURE DRILL COMPLETE");
      }
    }
  }

  if (player.grounded && Math.abs(player.velocityX) > 8) {
    player.walkTime += deltaTime * 11;
  } else if (player.grounded) {
    player.walkTime = 0;
  }

  updateDiscs(deltaTime);
  updateGears(deltaTime);
  gameState.elapsedTime += deltaTime;
  updateLevel2Sequence();
  updateLevel2Completion();
  updateLevel3Sync();
  updateLevel4GearPumps(deltaTime);
  updateLevel4Sync();
  updateLevel3Fractures();
  gameState.floatingPopups = gameState.floatingPopups.filter(
    (popup) => popup.until > gameState.elapsedTime
  );
  updateHud();
}

function roundedRect(x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawPipe(x1, y1, x2, y2, lineWidth, targetContext = context) {
  targetContext.beginPath();
  targetContext.moveTo(x1, y1);
  targetContext.lineTo(x2, y2);
  targetContext.lineCap = "round";
  targetContext.strokeStyle = "#07131e";
  targetContext.lineWidth = lineWidth + 8;
  targetContext.stroke();

  targetContext.strokeStyle = "#315b6d";
  targetContext.lineWidth = lineWidth;
  targetContext.stroke();

  targetContext.strokeStyle = "rgba(112, 235, 255, 0.8)";
  targetContext.lineWidth = Math.max(2, lineWidth * 0.16);
  targetContext.stroke();
}

function drawOutputChutes() {
  const wallInset = Math.max(14, gameState.width * 0.055);
  const chuteWidth = Math.min(64, Math.max(42, gameState.width * 0.16));
  const chuteHeight = Math.min(56, Math.max(30, gameState.height * 0.07));
  const chuteY = getFloorY() + 10;
  const centerInset = Math.max(chuteWidth / 2 + 5, wallInset + 8);
  const centers = [centerInset, gameState.width - centerInset];

  for (let index = 0; index < OUTPUT_CHUTE_COUNT; index += 1) {
    const centerX = centers[index];
    const trunkX = index === 0 ? wallInset + 8 : gameState.width - wallInset - 8;
    const isReceiving = gameState.outputChutes[index].flashUntil > gameState.elapsedTime;
    const letter = index === 0 ? "A" : "B";
    drawPipe(trunkX, gameState.height * 0.77, centerX, gameState.height * 0.77, 7);
    drawPipe(centerX, gameState.height * 0.77, centerX, chuteY + 4, 7);

    if (isReceiving) {
      context.save();
      context.fillStyle = "#d7fff8";
      context.shadowColor = "#75fff0";
      context.shadowBlur = 7;
      for (let particle = 0; particle < 3; particle += 1) {
        const progress = (gameState.elapsedTime * 2.8 + particle / 3) % 1;
        const particleY = gameState.height * 0.77 + (chuteY + 4 - gameState.height * 0.77) * progress;
        context.beginPath();
        context.arc(centerX, particleY, 2, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    context.save();
    context.shadowColor = isReceiving ? "#91fff0" : "#32cde8";
    context.shadowBlur = isReceiving ? 16 : 5;

    const metal = context.createLinearGradient(centerX, chuteY, centerX, chuteY + chuteHeight);
    metal.addColorStop(0, isReceiving ? "#bafff7" : "#6babbc");
    metal.addColorStop(0.18, "#315d70");
    metal.addColorStop(1, "#102839");
    context.beginPath();
    context.moveTo(centerX - chuteWidth / 2, chuteY);
    context.lineTo(centerX + chuteWidth / 2, chuteY);
    context.lineTo(centerX + chuteWidth * 0.36, chuteY + chuteHeight);
    context.lineTo(centerX - chuteWidth * 0.36, chuteY + chuteHeight);
    context.closePath();
    context.fillStyle = metal;
    context.fill();
    context.strokeStyle = isReceiving
      ? "rgba(186, 255, 247, 0.96)"
      : "rgba(112, 235, 255, 0.68)";
    context.lineWidth = isReceiving ? 2 : 1;
    context.stroke();
    context.shadowBlur = 0;

    context.beginPath();
    context.moveTo(centerX - chuteWidth * 0.32, chuteY + 5);
    context.lineTo(centerX + chuteWidth * 0.32, chuteY + 5);
    context.strokeStyle = isReceiving ? "#d7fff8" : "#87eafa";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = isReceiving ? "#d7fff8" : "#a5dce7";
    context.font = "700 7px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(`OUT ${letter}`, centerX, chuteY + chuteHeight * 0.72);
    context.restore();
  }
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
  const isStabilized = fracture.state === "stabilized";
  const isWarning = fracture.state === "warning";
  const isDanger = fracture.state === "danger";
  const warningAlpha = 0.3 + fracture.warningPulse * 0.7;
  const color = isDanger
    ? "#ff6382"
    : isWarning
      ? "#ffd16a"
      : isStabilized
        ? "#7dffe7"
        : "#91e8f4";

  context.save();
  if (isDanger) {
    context.fillStyle = "rgba(3, 10, 17, 0.96)";
    context.fillRect(fracture.x - 2, fracture.y - 2, fracture.width + 4, fracture.height + 4);
    for (let vent = 0; vent < 3; vent += 1) {
      const ventProgress = (gameState.elapsedTime * 1.9 + vent * 0.33) % 1;
      const ventX = fracture.x + fracture.width * (0.2 + vent * 0.3);
      const ventY = fracture.y + 4 - ventProgress * 16;
      context.fillStyle = `rgba(255, 112, 140, ${(1 - ventProgress) * 0.65})`;
      context.fillRect(ventX - 1.5, ventY, 3, 3);
    }
  } else if (isStabilized) {
    context.fillStyle = "rgba(112, 244, 227, 0.28)";
    context.fillRect(fracture.x - 2, fracture.y - 2, fracture.width + 4, 5);
    context.strokeStyle = "rgba(145, 255, 238, 0.9)";
    context.lineWidth = 1.4;
    context.strokeRect(fracture.x - 2, fracture.y - 2, fracture.width + 4, 5);
  } else if (isWarning) {
    context.fillStyle = `rgba(255, 209, 106, ${0.14 * warningAlpha})`;
    context.fillRect(fracture.x - 1, fracture.y - 1, fracture.width + 2, fracture.height + 2);
    for (let spark = 0; spark < 2; spark += 1) {
      const sparkProgress = (gameState.elapsedTime * 2.4 + spark * 0.5) % 1;
      const sparkX = fracture.x + fracture.width * (0.3 + spark * 0.4);
      const sparkY = fracture.y - sparkProgress * 12;
      context.fillStyle = `rgba(255, 214, 120, ${(1 - sparkProgress) * 0.75})`;
      context.fillRect(sparkX - 1, sparkY, 2, 2);
    }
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
  context.shadowBlur = isDanger ? 10 : isWarning ? 6 * warningAlpha : isStabilized ? 8 : 2;
  context.stroke();

  context.beginPath();
  context.moveTo(fracture.centerX, fracture.y + fracture.height * 0.46);
  context.lineTo(fracture.x + fracture.width * 0.55, fracture.y + fracture.height * 0.12);
  context.moveTo(fracture.x + fracture.width * 0.23, fracture.y + fracture.height * 0.54);
  context.lineTo(fracture.x + fracture.width * 0.12, fracture.y + fracture.height * 0.94);
  context.stroke();
  context.shadowBlur = 0;

  if ((isWarning || isStabilized) && typeof fracture.progress === "number" && fracture.progress > 0) {
    const barWidth = Math.max(24, fracture.width * 0.85);
    const barX = fracture.centerX - barWidth / 2;
    const barY = fracture.y - 13;
    context.fillStyle = "rgba(8, 24, 34, 0.85)";
    context.fillRect(barX, barY, barWidth, 3);
    context.fillStyle = isStabilized ? "#7dffe7" : "#ffd16a";
    context.fillRect(barX, barY, barWidth * fracture.progress, 3);
  }

  context.fillStyle = isDanger
    ? "#ff8297"
    : isWarning
      ? `rgba(255, 209, 106, ${warningAlpha})`
      : isStabilized
        ? "#7dffe7"
        : "#9effd7";
  context.font = "700 7px system-ui, sans-serif";
  context.textAlign = "center";
  const label = isDanger
    ? "UNSAFE"
    : isWarning
      ? typeof fracture.remaining === "number"
        ? `WARN ${fracture.remaining.toFixed(1)}S`
        : "WARNING"
      : isStabilized
        ? "SEALED"
        : "STABLE";
  context.fillText(label, fracture.centerX, fracture.y - 4);
  context.textAlign = "left";
  context.restore();
}

function drawFractureImpact() {
  const impact = gameState.fractureImpact;
  if (!impact || impact.activeUntil <= gameState.elapsedTime) {
    return;
  }

  const remaining = Math.max(0, (impact.activeUntil - gameState.elapsedTime) / 0.65);
  const progress = 1 - remaining;
  context.save();
  context.beginPath();
  context.arc(impact.x, impact.y, 10 + progress * 34, 0, Math.PI * 2);
  context.strokeStyle = `rgba(255, 99, 130, ${remaining * 0.9})`;
  context.lineWidth = 2.5;
  context.stroke();
  for (let shard = 0; shard < 6; shard += 1) {
    const angle = shard * Math.PI / 3 + 0.3;
    const dist = 8 + progress * 28;
    context.fillStyle = `rgba(255, 164, 180, ${remaining})`;
    context.fillRect(
      impact.x + Math.cos(angle) * dist - 1.5,
      impact.y + Math.sin(angle) * dist - 1.5,
      3,
      3
    );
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

function drawIceShard(x, y, size, mirrored, targetContext = context) {
  const direction = mirrored ? -1 : 1;
  targetContext.beginPath();
  targetContext.moveTo(x, y + size);
  targetContext.lineTo(x + direction * size * 0.22, y + size * 0.58);
  targetContext.lineTo(x + direction * size * 0.12, y + size * 0.2);
  targetContext.lineTo(x + direction * size * 0.48, y);
  targetContext.lineTo(x + direction * size * 0.58, y + size * 0.54);
  targetContext.lineTo(x + direction * size, y + size * 0.3);
  targetContext.lineTo(x + direction * size * 0.76, y + size);
  targetContext.closePath();
  targetContext.fillStyle = "rgba(91, 207, 231, 0.14)";
  targetContext.fill();
  targetContext.strokeStyle = "rgba(172, 245, 255, 0.42)";
  targetContext.lineWidth = 1;
  targetContext.stroke();

  targetContext.beginPath();
  targetContext.moveTo(x + direction * size * 0.48, y + size * 0.08);
  targetContext.lineTo(x + direction * size * 0.5, y + size * 0.82);
  targetContext.lineTo(x + direction * size * 0.8, y + size * 0.94);
  targetContext.strokeStyle = "rgba(190, 250, 255, 0.25)";
  targetContext.stroke();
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

function drawTutorialPanel() {
  if (gameState.currentLevel !== 1) {
    return;
  }

  const x = 12;
  const y = 104;
  const width = Math.min(190, gameState.width - 24);
  const height = 88;
  const aligned = gameState.progress.aligned;
  const frozen = gameState.progress.frozen;
  const fractureCue = {
    locked: "MOVE THE SHUTTER DISC",
    arming: "FRACTURE DRILL STARTS SOON",
    stable: "STABLE · SAFE TO CROSS",
    warning: "WARNING · LEAVE PLATFORM",
    danger: "UNSAFE · STAY OFF PLATFORM"
  }[getFractureCycleState()];

  roundedRect(x, y, width, height, 8);
  context.fillStyle = "rgba(5, 23, 36, 0.94)";
  context.fill();
  context.strokeStyle = "rgba(71, 218, 245, 0.55)";
  context.lineWidth = 1;
  context.stroke();

  context.fillStyle = "#75dff0";
  context.font = "600 8px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText("ALIGNMENT DRILL", x + 10, y + 17);
  context.letterSpacing = "0px";
  context.fillStyle = aligned ? "#baffff" : "#b5dce7";
  context.font = "600 7px system-ui, sans-serif";
  context.fillText(aligned ? "1  DISC ALIGNED" : "1  PUSH DISC · FACE ARRAY · F", x + 10, y + 38, width - 18);
  context.fillStyle = frozen || gameState.progress.safeCrossing ? "#9effd7" : aligned ? "#b5dce7" : "#6b95a5";
  context.fillText(
    gameState.progress.safeCrossing
      ? "3  SAFE CROSSING COMPLETE"
      : frozen
        ? "2  SYNC LOCKED · GEARS FROZEN"
        : "2  WAIT FOR THE SYNC FLASH",
    x + 10,
    y + 56,
    width - 18
  );

  context.fillStyle = getFractureCycleState() === "danger"
    ? "#ff8297"
    : getFractureCycleState() === "warning"
      ? "#ffd278"
      : getFractureCycleState() === "stable"
        ? "#9effd7"
        : "#6b95a5";
  context.font = "7px system-ui, sans-serif";
  context.fillText(
    gameState.statusUntil > gameState.elapsedTime
      ? gameState.statusMessage
      : fractureCue,
    x + 10,
    y + 74,
    width - 18
  );
}

const gearSpriteCache = new Map();

function getGearSprite(gear) {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const key = `${gear.radius}|${gear.teeth}|${gear.state}|${pixelRatio}`;
  const cached = gearSpriteCache.get(key);
  if (cached) {
    return cached;
  }

  if (gearSpriteCache.size > 48) {
    gearSpriteCache.clear();
  }

  const isFrozen = gear.state === "frozen";
  const isSynchronized = gear.state === "synchronized";
  const color = isFrozen
    ? { light: "#edffff", dark: "#3fbbd0", edge: "#c5ffff", hub: "#78f7ff" }
    : isSynchronized
      ? { light: "#b9fbff", dark: "#286b83", edge: "#74edff", hub: "#43d7f0" }
      : { light: "#9bc5d1", dark: "#244858", edge: "#6d9dab", hub: "#193c4b" };

  const pad = 22;
  const size = (gear.radius + pad) * 2;
  const halfSize = size / 2;
  const offscreen = document.createElement("canvas");
  offscreen.width = Math.round(size * pixelRatio);
  offscreen.height = Math.round(size * pixelRatio);
  const spriteCtx = offscreen.getContext("2d");
  spriteCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  spriteCtx.translate(halfSize, halfSize);

  spriteCtx.shadowColor = isFrozen ? "#d7ffff" : "#51e4fb";
  spriteCtx.shadowBlur = isFrozen ? 18 : isSynchronized ? 13 : 4;
  spriteCtx.beginPath();
  for (let point = 0; point < gear.teeth * 4; point += 1) {
    const radius = point % 4 === 1 || point % 4 === 2
      ? gear.radius
      : gear.radius * 0.78;
    const angle = point / (gear.teeth * 4) * Math.PI * 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (point === 0) {
      spriteCtx.moveTo(px, py);
    } else {
      spriteCtx.lineTo(px, py);
    }
  }
  spriteCtx.closePath();

  const metal = spriteCtx.createLinearGradient(-gear.radius, -gear.radius, gear.radius, gear.radius);
  metal.addColorStop(0, color.light);
  metal.addColorStop(0.48, "#5e93a3");
  metal.addColorStop(1, color.dark);
  spriteCtx.fillStyle = metal;
  spriteCtx.fill();
  spriteCtx.strokeStyle = color.edge;
  spriteCtx.lineWidth = isFrozen ? 1.8 : 1;
  spriteCtx.stroke();
  spriteCtx.shadowBlur = 0;

  spriteCtx.beginPath();
  spriteCtx.arc(0, 0, gear.radius * 0.62, 0, Math.PI * 2);
  spriteCtx.strokeStyle = "rgba(10, 34, 47, 0.9)";
  spriteCtx.lineWidth = Math.max(1.5, gear.radius * 0.12);
  spriteCtx.stroke();

  for (let spoke = 0; spoke < 3; spoke += 1) {
    spriteCtx.save();
    spriteCtx.rotate(spoke * Math.PI * 2 / 3);
    spriteCtx.fillStyle = color.dark;
    spriteCtx.fillRect(-gear.radius * 0.09, -gear.radius * 0.55, gear.radius * 0.18, gear.radius * 0.36);
    spriteCtx.restore();
  }

  spriteCtx.beginPath();
  spriteCtx.arc(0, 0, gear.radius * 0.28, 0, Math.PI * 2);
  spriteCtx.fillStyle = color.hub;
  spriteCtx.fill();
  spriteCtx.strokeStyle = "#d5ffff";
  spriteCtx.lineWidth = 1;
  spriteCtx.stroke();

  const sprite = { canvas: offscreen, size, halfSize };
  gearSpriteCache.set(key, sprite);
  return sprite;
}

function drawGear(gear) {
  const { x, y } = getGearPosition(gear);
  const sprite = getGearSprite(gear);
  context.save();
  context.translate(x, y);
  context.rotate(gear.angle);
  context.drawImage(sprite.canvas, -sprite.halfSize, -sprite.halfSize, sprite.size, sprite.size);
  context.restore();
}

function drawStroboscope(array, target, index) {
  const isActive = array.activeUntil > gameState.elapsedTime;
  const pattern = getStrobePattern(index);
  const syncReady = gameState.currentLevel >= 2 && pattern.syncWindow;
  const fireCue = gameState.currentLevel >= 2 && pattern.launchWindow;
  const isMultiVault = gameState.currentLevel >= 3;
  const levelLocked = gameState.currentLevel === 4
    ? gameState.progress.level4QuadLocked
    : gameState.level3Complete;
  const activeDuration = gameState.currentLevel === 4
    ? LEVEL_4_ACTIVE_DURATION
    : LEVEL_3_ACTIVE_DURATION;
  const needsAlign = isMultiVault && !pattern.discAligned && !isActive && !levelLocked;
  const pulse = isActive ? 0.7 + Math.sin(gameState.elapsedTime * 12) * 0.3 : 0.35;

  context.save();
  context.translate(target.x, target.y);
  context.shadowColor = syncReady
    ? "#c7fff8"
    : fireCue
      ? "#ffd278"
      : isActive
        ? "#7affff"
        : needsAlign ? "#c99746" : "#3887a1";
  context.shadowBlur = syncReady || fireCue ? 20 : isActive ? 18 * pulse : pattern.flashOn ? 7 : 2;
  roundedRect(-17, -25, 34, 50, 6);
  context.fillStyle = "#0a1c29";
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = syncReady
    ? "#c7fff8"
    : fireCue
      ? "#ffd278"
      : isActive
        ? "#9affff"
        : needsAlign ? "#b88a44" : "#47778a";
  context.lineWidth = 1.5;
  context.stroke();

  context.fillStyle = "#234656";
  roundedRect(-11, -18, 22, 36, 4);
  context.fill();
  for (let light = 0; light < 3; light += 1) {
    const lightY = -11 + light * 11;
    const selected = isMultiVault
      ? pattern.allArraysLocked || pattern.masterPulse || pattern.ownSyncBeat || ((pattern.slot - 1 + 3) % 3 === light)
      : pattern.slot === 3 || pattern.slot === light;
    const illuminated = selected && pattern.flashOn;
    const isCrossLaneTick = isMultiVault && !pattern.allArraysLocked && !pattern.masterPulse && !pattern.ownSyncBeat;
    context.beginPath();
    context.arc(0, lightY, 3.2, 0, Math.PI * 2);
    context.fillStyle = illuminated
      ? syncReady
        ? "#edfffa"
        : isCrossLaneTick
          ? "rgba(122, 222, 240, 0.52)"
          : isActive ? `rgba(171, 255, 255, ${pulse})` : "#8cecff"
      : "#385568";
    context.shadowColor = syncReady ? "#c7fff8" : fireCue ? "#ffd278" : "#7affff";
    context.shadowBlur = illuminated ? (syncReady ? 12 : isCrossLaneTick ? 3 : 8) : 0;
    context.fill();
    context.shadowBlur = 0;
  }

  if (isMultiVault && isActive && !levelLocked && Number.isFinite(array.activeUntil)) {
    const remainingRatio = Math.max(
      0,
      Math.min(1, (array.activeUntil - gameState.elapsedTime) / activeDuration)
    );
    context.beginPath();
    context.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remainingRatio);
    context.strokeStyle = remainingRatio < 0.25 ? "rgba(255, 210, 120, 0.9)" : "rgba(112, 244, 227, 0.85)";
    context.lineWidth = 2;
    context.stroke();
  }

  if (syncReady || fireCue) {
    context.beginPath();
    context.arc(0, 0, 23, 0, Math.PI * 2);
    context.strokeStyle = syncReady ? "rgba(199, 255, 248, 0.9)" : "rgba(255, 210, 120, 0.9)";
    context.lineWidth = 1.5;
    context.stroke();
  }
  context.fillStyle = fireCue
    ? "#ffd278"
    : array.aligned || (isMultiVault && levelLocked)
      ? "#c4ffff"
      : isActive
        ? "#aaffff"
        : needsAlign ? "#ffd278" : "#79aabc";
  context.font = "600 6px system-ui, sans-serif";
  context.textAlign = "center";
  const targetLabel = gameState.currentLevel >= 2
    ? `LANE ${String.fromCharCode(65 + index)}`
    : "ARRAY";
  const stateLabel = isMultiVault && (levelLocked || (pattern.allArraysLocked && isActive))
    ? "LOCKED"
    : array.aligned
      ? "LOCK"
      : fireCue
        ? "FIRE"
        : needsAlign
          ? "ALIGN"
          : syncReady
            ? "SYNC"
            : isActive
              ? "SYNCED"
              : pattern.slot === 3 && !isMultiVault ? "SYNC" : targetLabel;
  context.fillText(stateLabel, 0, 34);
  context.restore();
}

function drawShutterDisc(disc) {
  const isLevel3Aligned = gameState.currentLevel >= 3 &&
    disc.state === "idle" &&
    isDiscPositioned(disc, disc.homeIndex);

  context.save();
  context.translate(disc.x, disc.y);
  context.rotate(disc.angle);
  context.shadowColor = disc.state === "flying"
    ? "#8cffff"
    : isLevel3Aligned ? "#7dffe7" : "#43d9f0";
  context.shadowBlur = disc.state === "flying" ? 22 : isLevel3Aligned ? 16 : 8;

  const metal = context.createRadialGradient(-5, -6, 2, 0, 0, disc.radius);
  metal.addColorStop(0, "#e1fbff");
  metal.addColorStop(0.35, "#81b8c8");
  metal.addColorStop(0.72, "#315d70");
  metal.addColorStop(1, "#102838");
  context.beginPath();
  context.arc(0, 0, disc.radius, 0, Math.PI * 2);
  context.fillStyle = metal;
  context.fill();
  context.strokeStyle = disc.state === "flying"
    ? "#c9ffff"
    : isLevel3Aligned ? "#8effea" : "#8bc8d8";
  context.lineWidth = isLevel3Aligned ? 2.4 : 2;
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
  const laneCount = gameState.currentLevel === 4
    ? 4
    : gameState.currentLevel === 3 ? 3 : gameState.currentLevel === 2 ? 2 : 1;
  const laneWidth = gameState.width / laneCount;
  const laneX = Math.floor(effect.x / laneWidth) * laneWidth;
  const maxRadius = Math.max(laneWidth, gameState.height) * 0.9;
  const isSplitLane = laneCount > 1;

  context.save();
  if (isSplitLane) {
    context.beginPath();
    context.rect(laneX, 0, laneWidth, gameState.height);
    context.clip();
  }
  context.fillStyle = `rgba(94, 218, 255, ${0.1 * remaining})`;
  context.fillRect(laneX, 0, laneWidth, gameState.height);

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

  roundedRect(laneX + 3, 3, laneWidth - 6, gameState.height - 6, 12);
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

  const burstAlpha = Math.max(0, 1 - age / 0.9);
  if (burstAlpha > 0) {
    context.save();
    context.translate(effect.x, effect.y);
    context.rotate(age * 2.6);
    context.strokeStyle = `rgba(210, 255, 255, ${burstAlpha * 0.85})`;
    context.lineWidth = 1.6;
    const armRadius = 18 + (1 - burstAlpha) * 26;
    for (let arm = 0; arm < 6; arm += 1) {
      const armAngle = arm * Math.PI / 3;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(Math.cos(armAngle) * armRadius, Math.sin(armAngle) * armRadius);
      context.stroke();
    }
    context.restore();
  }
  context.restore();
}

function drawCryoVents() {
  const vents = getCryoVents();
  if (vents.length === 0) {
    return;
  }

  for (const vent of vents) {
    const isWarning = vent.state === "warning";
    const isActive = vent.state === "active";
    const color = isActive ? "#ff6b8a" : isWarning ? "#ffd278" : "#4b7b8f";

    context.save();
    context.fillStyle = isActive
      ? "rgba(255, 99, 130, 0.35)"
      : isWarning
        ? `rgba(255, 210, 120, ${0.18 + vent.pulse * 0.22})`
        : "rgba(18, 52, 69, 0.7)";
    context.fillRect(vent.left, vent.floorY - 3, vent.width, 6);
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.strokeRect(vent.left, vent.floorY - 3, vent.width, 6);

    if (isWarning) {
      for (let wisp = 0; wisp < 3; wisp += 1) {
        const progress = (gameState.elapsedTime * 2.2 + wisp * 0.33) % 1;
        const wx = vent.left + vent.width * (0.2 + wisp * 0.3);
        const wy = vent.floorY - 4 - progress * 24;
        context.fillStyle = `rgba(255, 210, 120, ${(1 - progress) * 0.7})`;
        context.fillRect(wx - 1.5, wy, 3, 4);
      }
      context.fillStyle = "#ffd278";
      context.font = "700 6px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText("VENT WARN", vent.x, vent.floorY + 13);
    } else if (isActive) {
      const plumeGradient = context.createLinearGradient(0, vent.floorY, 0, vent.floorY - vent.height);
      plumeGradient.addColorStop(0, "rgba(255, 108, 142, 0.68)");
      plumeGradient.addColorStop(0.5, "rgba(130, 240, 255, 0.36)");
      plumeGradient.addColorStop(1, "rgba(130, 240, 255, 0)");
      context.fillStyle = plumeGradient;
      context.fillRect(vent.left + 2, vent.floorY - vent.height, vent.width - 4, vent.height);

      for (let jet = 0; jet < 6; jet += 1) {
        const progress = (gameState.elapsedTime * 3.8 + jet * 0.17) % 1;
        const jx = vent.left + 4 + ((jet * 7) % Math.max(4, vent.width - 8));
        const jy = vent.floorY - progress * vent.height;
        context.fillStyle = `rgba(224, 252, 255, ${(1 - progress) * 0.85})`;
        context.fillRect(jx, jy, 2, 6);
      }
      context.fillStyle = "#ff8297";
      context.font = "700 6px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText("SURGE", vent.x, vent.floorY + 13);
    } else {
      context.fillStyle = "#6c97a7";
      context.font = "600 6px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText("VENT", vent.x, vent.floorY + 13);
    }
    context.restore();
  }
}

function drawFloatingPopups() {
  for (const popup of gameState.floatingPopups) {
    const duration = Math.max(0.01, popup.until - popup.startedAt);
    const progress = Math.max(0, Math.min(1, (gameState.elapsedTime - popup.startedAt) / duration));
    const alpha = 1 - progress;
    const y = popup.y - progress * 26;

    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = popup.color;
    context.shadowColor = "rgba(4, 15, 24, 0.9)";
    context.shadowBlur = 6;
    context.font = "700 10px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(popup.text, popup.x, y);
    context.restore();
  }
}

function drawLevelTransition() {
  const transition = gameState.transition;
  if (!transition || transition.until <= gameState.elapsedTime) {
    return;
  }

  const duration = Math.max(0.01, transition.until - transition.startedAt);
  const progress = Math.max(0, Math.min(1, (gameState.elapsedTime - transition.startedAt) / duration));
  const alpha = progress < 0.25 ? progress / 0.25 : 1 - (progress - 0.25) / 0.75;
  const { width, height } = gameState;

  context.save();
  context.globalAlpha = Math.max(0, Math.min(1, alpha));
  context.fillStyle = "rgba(5, 19, 30, 0.78)";
  context.fillRect(0, height * 0.37, width, height * 0.24);
  context.strokeStyle = "rgba(112, 244, 227, 0.75)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(0, height * 0.37);
  context.lineTo(width, height * 0.37);
  context.moveTo(0, height * 0.61);
  context.lineTo(width, height * 0.61);
  context.stroke();

  context.textAlign = "center";
  context.fillStyle = "#d9fcff";
  context.font = "700 18px system-ui, sans-serif";
  context.letterSpacing = "2px";
  context.fillText(transition.label, width / 2, height * 0.48);
  context.fillStyle = "#70f4e3";
  context.font = "600 10px system-ui, sans-serif";
  context.letterSpacing = "1.2px";
  context.fillText(transition.sublabel, width / 2, height * 0.55);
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

function drawShutterAlignmentZones() {
  const zones = getShutterAlignmentZones();
  if (zones.length === 0) {
    return;
  }

  const floorY = getFloorY();
  const targets = getStroboscopePositions();

  for (const zone of zones) {
    const target = targets[zone.arrayIndex];
    const disc = gameState.discs.find((item) => item.homeIndex === zone.arrayIndex);
    const aligned = Boolean(disc && isDiscPositioned(disc, zone.arrayIndex));
    const arrayActive = gameState.stroboscopes[zone.arrayIndex].activeUntil > gameState.elapsedTime;
    const beamStartX = aligned && disc && disc.state === "idle" ? disc.x : zone.x;
    const beamStartY = floorY - 18;
    const padColor = arrayActive || aligned ? "#7dffe7" : "#ffd278";

    context.save();
    context.beginPath();
    if (!aligned && !arrayActive) {
      context.setLineDash([5, 5]);
    }
    context.moveTo(beamStartX, beamStartY);
    context.lineTo(target.x, target.y + 25);
    context.strokeStyle = arrayActive
      ? "rgba(125, 255, 231, 0.55)"
      : aligned
        ? "rgba(125, 255, 231, 0.72)"
        : "rgba(255, 210, 120, 0.34)";
    context.lineWidth = aligned || arrayActive ? 1.8 : 1.1;
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = arrayActive || aligned
      ? "rgba(112, 244, 227, 0.24)"
      : "rgba(255, 210, 120, 0.14)";
    context.fillRect(zone.x - zone.tolerance, floorY - 4, zone.tolerance * 2, 7);

    context.strokeStyle = padColor;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(zone.x - zone.tolerance, floorY - 7);
    context.lineTo(zone.x - zone.tolerance, floorY + 3);
    context.moveTo(zone.x + zone.tolerance, floorY - 7);
    context.lineTo(zone.x + zone.tolerance, floorY + 3);
    context.moveTo(zone.x, floorY - 6);
    context.lineTo(zone.x, floorY + 4);
    context.stroke();

    context.fillStyle = padColor;
    context.font = "700 7px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(
      arrayActive ? `${zone.label} · SYNCED` : aligned ? `${zone.label} · LOCKED` : zone.label,
      zone.x,
      floorY + 14
    );

    if (!aligned && disc && disc.state === "idle") {
      const delta = Math.round(zone.x - disc.x);
      const arrowText = delta > 0 ? `${Math.abs(delta)}PX ▶` : `◀ ${Math.abs(delta)}PX`;
      context.fillStyle = "#ffd278";
      context.font = "700 7px system-ui, sans-serif";
      context.fillText(arrowText, disc.x, disc.y - disc.radius - 7);
    }
    context.restore();
  }
}

function drawLevel3SyncBus(pipeY) {
  if (gameState.currentLevel < 3) {
    return;
  }

  const targets = getStroboscopePositions();
  const clock = getLevel3MasterClock();
  const isLevel4 = gameState.currentLevel === 4;
  const allActive = (isLevel4 ? gameState.progress.level4QuadLocked : gameState.level3Complete) ||
    gameState.stroboscopes.every((array) => array.activeUntil > gameState.elapsedTime);

  context.save();
  context.beginPath();
  context.moveTo(targets[0].x, pipeY);
  context.lineTo(targets[targets.length - 1].x, pipeY);
  context.strokeStyle = allActive
    ? "rgba(125, 255, 231, 0.9)"
    : clock.slot === 0 && clock.phase < 0.65
      ? "rgba(155, 248, 255, 0.85)"
      : "rgba(95, 210, 232, 0.35)";
  context.lineWidth = allActive || clock.slot === 0 ? 4 : 2.5;
  context.stroke();

  if (!allActive && clock.slot >= 1 && clock.slot <= targets.length) {
    const activeTarget = targets[clock.slot - 1];
    context.beginPath();
    context.arc(activeTarget.x, pipeY, 9, 0, Math.PI * 2);
    context.fillStyle = "rgba(199, 255, 248, 0.85)";
    context.shadowColor = "#7dffe7";
    context.shadowBlur = 12;
    context.fill();
    context.shadowBlur = 0;
  }

  for (let index = 0; index < targets.length; index += 1) {
    const active = gameState.stroboscopes[index].activeUntil > gameState.elapsedTime;
    if (active) {
      context.beginPath();
      context.arc(targets[index].x, pipeY, 6, 0, Math.PI * 2);
      context.fillStyle = "#7dffe7";
      context.fill();
    }
  }
  context.restore();
}

function drawLaneLabels(platforms) {
  if (gameState.currentLevel === 4) {
    const zones = getShutterAlignmentZones();
    const deckLabels = [
      { platform: platforms[0], text: zones[0].systemLabel },
      { platform: platforms[2], text: zones[1].systemLabel },
      { platform: platforms[3], text: zones[2].systemLabel },
      { platform: platforms[5], text: zones[3].systemLabel }
    ];
    context.save();
    context.fillStyle = "#83ddec";
    context.font = "700 7px system-ui, sans-serif";
    context.letterSpacing = "0.8px";
    context.textAlign = "center";
    for (const item of deckLabels) {
      context.fillText(item.text, item.platform.x + item.platform.width / 2, item.platform.y - 12);
    }
    context.fillStyle = "#6dbbc9";
    context.font = "700 6px system-ui, sans-serif";
    context.letterSpacing = "0.5px";
    context.fillText("CATWALK", platforms[1].x + platforms[1].width / 2, platforms[1].y - 8);
    context.fillText("CATWALK", platforms[4].x + platforms[4].width / 2, platforms[4].y - 8);
    context.restore();
    return;
  }

  if (gameState.currentLevel === 3) {
    const lanePlatforms = [platforms[0], platforms[2], platforms[4]];
    const zones = getShutterAlignmentZones();
    context.save();
    context.fillStyle = "#83ddec";
    context.font = "700 8px system-ui, sans-serif";
    context.letterSpacing = "1px";
    lanePlatforms.forEach((platform, index) => {
      context.textAlign = "center";
      context.fillText(
        zones[index] ? zones[index].systemLabel : `LANE ${String.fromCharCode(65 + index)}`,
        platform.x + platform.width / 2,
        platform.y - 12
      );
    });
    context.fillStyle = "#6dbbc9";
    context.font = "700 6px system-ui, sans-serif";
    context.letterSpacing = "0.5px";
    context.fillText("TRANSFER CATWALK", platforms[1].x + platforms[1].width / 2, platforms[1].y - 8);
    context.fillText("TRANSFER CATWALK", platforms[3].x + platforms[3].width / 2, platforms[3].y - 8);
    context.restore();
    return;
  }
  if (gameState.currentLevel !== 2) {
    return;
  }

  context.save();
  context.fillStyle = "#83ddec";
  context.font = "700 8px system-ui, sans-serif";
  context.letterSpacing = "1px";
  context.fillText("LANE A · LEFT", platforms[0].x + 10, platforms[0].y - 12);
  context.fillText("LANE B · RIGHT", platforms[1].x + 10, platforms[1].y - 12);
  context.fillStyle = "#6dbbc9";
  context.font = "700 7px system-ui, sans-serif";
  context.letterSpacing = "0.5px";
  context.textAlign = "center";
  context.fillText("TRANSFER", platforms[2].x + platforms[2].width / 2, platforms[2].y - 8);
  context.textAlign = "left";
  context.restore();
}

const backdropCache = {
  canvas: document.createElement("canvas"),
  context: null,
  width: 0,
  height: 0,
  pixelRatio: 0,
  level: 0,
  dirty: true
};

function ensureBackdropCache() {
  const { width, height } = gameState;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  if (!width || !height) {
    return null;
  }
  if (
    !backdropCache.dirty &&
    backdropCache.width === width &&
    backdropCache.height === height &&
    backdropCache.pixelRatio === pixelRatio &&
    backdropCache.level === gameState.currentLevel
  ) {
    return backdropCache.canvas;
  }

  backdropCache.width = width;
  backdropCache.height = height;
  backdropCache.pixelRatio = pixelRatio;
  backdropCache.level = gameState.currentLevel;
  backdropCache.dirty = false;
  backdropCache.canvas.width = Math.round(width * pixelRatio);
  backdropCache.canvas.height = Math.round(height * pixelRatio);
  if (!backdropCache.context) {
    backdropCache.context = backdropCache.canvas.getContext("2d");
  }
  const ctx = backdropCache.context;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#17394c");
  background.addColorStop(0.38, "#102b3d");
  background.addColorStop(1, "#071522");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const ambientGlow = ctx.createRadialGradient(
    width * 0.48,
    height * 0.43,
    8,
    width * 0.48,
    height * 0.43,
    Math.max(width, height) * 0.62
  );
  ambientGlow.addColorStop(0, "rgba(76, 195, 220, 0.16)");
  ambientGlow.addColorStop(1, "rgba(4, 17, 28, 0)");
  ctx.fillStyle = ambientGlow;
  ctx.fillRect(0, 0, width, height);

  const wallInset = Math.max(14, width * 0.055);
  const wallGradient = ctx.createLinearGradient(0, 0, width, 0);
  wallGradient.addColorStop(0, "rgba(5, 18, 29, 0.72)");
  wallGradient.addColorStop(0.12, "rgba(69, 125, 146, 0.2)");
  wallGradient.addColorStop(0.5, "rgba(132, 206, 218, 0.08)");
  wallGradient.addColorStop(0.88, "rgba(69, 125, 146, 0.2)");
  wallGradient.addColorStop(1, "rgba(5, 18, 29, 0.72)");
  ctx.fillStyle = wallGradient;
  ctx.fillRect(wallInset, 0, width - wallInset * 2, height);

  const panelCount = Math.max(3, Math.floor(width / 78));
  ctx.lineWidth = 1;
  for (let index = 0; index <= panelCount; index += 1) {
    const x = wallInset + (width - wallInset * 2) * index / panelCount;
    ctx.strokeStyle = index % 2 === 0
      ? "rgba(126, 223, 239, 0.18)"
      : "rgba(137, 196, 214, 0.08)";
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, height * 0.83);
    ctx.stroke();
  }

  for (let index = 0; index < 4; index += 1) {
    const y = 122 + index * height * 0.145;
    const size = 27 + (index % 2) * 9;
    drawIceShard(wallInset + 7, y, size, false, ctx);
    drawIceShard(width - wallInset - 7, y + 34, size, true, ctx);
  }

  const pipeY = 62;
  drawPipe(wallInset + 8, pipeY, width - wallInset - 8, pipeY, 12, ctx);
  drawPipe(wallInset + 8, pipeY, wallInset + 8, height * 0.77, 9, ctx);
  drawPipe(width - wallInset - 8, pipeY, width - wallInset - 8, height * 0.77, 9, ctx);

  for (let index = 0; index < 5; index += 1) {
    const x = wallInset + 24 + index * (width - wallInset * 2 - 48) / 4;
    ctx.beginPath();
    ctx.arc(x, pipeY, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#244f62";
    ctx.fill();
    ctx.strokeStyle = "#79eaff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, pipeY, 2, 0, Math.PI * 2);
    ctx.fillStyle = "#c6ffff";
    ctx.fill();
  }

  const platforms = getPlatforms();
  if (gameState.currentLevel === 2) {
    drawPipe(width * 0.5, height * 0.57, width * 0.5, platforms[2].y, 7, ctx);
  } else if (gameState.currentLevel >= 3) {
    const targets = getStroboscopePositions();
    for (const target of targets) {
      drawPipe(target.x, pipeY, target.x, target.y - 28, 5, ctx);
    }
    const links = gameState.currentLevel === 4
      ? [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]
      : [[0, 1], [1, 2], [2, 3], [3, 4]];
    for (const [firstIndex, secondIndex] of links) {
      const first = platforms[firstIndex];
      const second = platforms[secondIndex];
      drawPipe(first.x + first.width, first.y + 7, second.x, second.y + 7, 4, ctx);
    }
  }

  const floorY = height * 0.82;
  const floorGradient = ctx.createLinearGradient(0, floorY, 0, height);
  floorGradient.addColorStop(0, "#31586a");
  floorGradient.addColorStop(0.12, "#142d3e");
  floorGradient.addColorStop(1, "#081622");
  ctx.fillStyle = floorGradient;
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.strokeStyle = "rgba(117, 226, 243, 0.2)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  for (let index = 0; index <= 6; index += 1) {
    const x = width * index / 6;
    ctx.moveTo(x, floorY);
    ctx.lineTo(width / 2 + (x - width / 2) * 1.8, height);
  }
  ctx.stroke();

  return backdropCache.canvas;
}

function render() {
  const { width, height } = gameState;
  if (!width || !height) {
    return;
  }
  context.clearRect(0, 0, width, height);

  context.save();
  if (gameState.screenShake.until > gameState.elapsedTime) {
    const remaining = (gameState.screenShake.until - gameState.elapsedTime) / 0.3;
    const magnitude = gameState.screenShake.intensity * Math.min(1, remaining);
    const shakeX = (Math.random() * 2 - 1) * magnitude;
    const shakeY = (Math.random() * 2 - 1) * magnitude;
    context.translate(shakeX, shakeY);
  }

  const cachedBackdrop = ensureBackdropCache();
  if (cachedBackdrop) {
    context.drawImage(cachedBackdrop, 0, 0, width, height);
  }

  const wallInset = Math.max(14, width * 0.055);
  for (let index = 0; index < 9; index += 1) {
    const x = ((index * 67 + 29) % Math.max(1, width - 24)) + 12;
    const y = ((index * 113 + 41) % Math.max(1, height - 24)) + 12;
    const shimmer = 0.25 + (Math.sin(gameState.elapsedTime * 1.5 + index) + 1) * 0.2;
    context.fillStyle = `rgba(186, 248, 255, ${shimmer})`;
    context.fillRect(x, y, index % 3 === 0 ? 2 : 1, index % 3 === 0 ? 2 : 1);
  }

  const pipeY = 62;
  drawTutorialPanel();

  const platforms = getPlatforms();
  if (gameState.currentLevel >= 3) {
    drawLevel3SyncBus(pipeY);
    const nodes = getLevel3FractureNodes();
    const links = gameState.currentLevel === 4
      ? [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]
      : [[0, 1], [1, 2], [2, 3], [3, 4]];
    for (const [firstIndex, secondIndex] of links) {
      const first = platforms[firstIndex];
      const second = platforms[secondIndex];
      const firstNode = nodes[firstIndex];
      const secondNode = nodes[secondIndex];
      const hasHazard = (firstNode && (firstNode.state === "warning" || firstNode.state === "danger")) ||
        (secondNode && (secondNode.state === "warning" || secondNode.state === "danger"));
      const bothSealed = firstNode && secondNode &&
        firstNode.state === "stabilized" && secondNode.state === "stabilized";
      if (hasHazard || bothSealed) {
        context.save();
        context.beginPath();
        context.moveTo(first.x + first.width, first.y + 7);
        context.lineTo(second.x, second.y + 7);
        context.strokeStyle = bothSealed
          ? "rgba(125, 255, 231, 0.85)"
          : "rgba(255, 198, 92, 0.72)";
        context.lineWidth = 2;
        context.stroke();
        context.restore();
      }
    }
  }
  for (const platform of platforms) {
    drawPlatform(platform.x, platform.y, platform.width, 15);
  }
  drawLaneLabels(platforms);
  for (const fracture of getFrostFractures()) {
    drawFrostFracture(fracture);
  }

  drawOutputChutes();
  drawCryoVents();
  drawShutterAlignmentZones();

  if (gameState.currentLevel === 4) {
    const leftActive = gameState.stroboscopes.slice(0, 2).some((a) => a.activeUntil > gameState.elapsedTime);
    const rightActive = gameState.stroboscopes.slice(2, 4).some((a) => a.activeUntil > gameState.elapsedTime);
    if (leftActive || rightActive) {
      context.save();
      context.strokeStyle = "rgba(125, 255, 231, 0.72)";
      context.lineWidth = 2.5;
      if (leftActive) {
        context.beginPath();
        context.moveTo(wallInset + 8, pipeY);
        context.lineTo(wallInset + 8, height * 0.77);
        context.stroke();
      }
      if (rightActive) {
        context.beginPath();
        context.moveTo(width - wallInset - 8, pipeY);
        context.lineTo(width - wallInset - 8, height * 0.77);
        context.stroke();
      }
      context.restore();
    }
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
  drawFractureImpact();
  drawFreezeEffect();
  drawFloatingPopups();
  drawLevelTransition();
  context.restore();
}

function gameLoop(timestamp) {
  if (!gameState.running) {
    return;
  }

  if (gameState.paused || gameState.failed || gameState.victory) {
    gameState.lastFrameTime = timestamp;
    if (gameState.needsStaticRender) {
      render();
      gameState.needsStaticRender = false;
    }
    window.requestAnimationFrame(gameLoop);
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

function createShutterDisc(xRatio, angle, homeIndex) {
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
    homeIndex: homeIndex === undefined ? 0 : homeIndex,
    targetIndex: -1,
    flightTime: 0
  };
}

function resetSharedLevelState() {
  gameState.paused = false;
  gameState.failed = false;
  gameState.victory = false;
  gameState.needsStaticRender = true;
  backdropCache.dirty = true;
  gameState.supplyCacheVersion += 1;
  gameState.failureReason = "";
  gameState.integrity = 100;
  gameState.elapsedTime = 0;
  gameState.lastFrameTime = 0;
  gameState.supplyEvents = [];
  gameState.nextChuteForRemainder = 0;
  gameState.floatingPopups = [];
  gameState.screenShake = { intensity: 0, until: 0 };
  gameState.gearPumpAccumulators = [0, 0, 0, 0];
  gameState.lastVentHitAt = -10;
  gameState.keys.clear();
  gameState.jumpQueued = false;
  gameState.launchQueued = false;
  for (const chute of gameState.outputChutes) {
    chute.flashUntil = 0;
  }
  if (hudElements.btnPause) {
    hudElements.btnPause.setAttribute("aria-pressed", "false");
    setHudText(hudElements.btnPause, "PAUSE (P)");
  }
  updateOverlayUi();
}

function enterLevel1(resetScore = false) {
  if (resetScore) {
    gameState.score = 0;
  }
  gameState.levelStartScore = gameState.score;
  gameState.currentLevel = 1;
  gameState.levelComplete = false;
  gameState.level2Unlocked = false;
  gameState.level2Complete = false;
  gameState.level3Unlocked = false;
  gameState.level3Complete = false;
  gameState.level4Unlocked = false;
  gameState.level4Complete = false;
  gameState.level2Performance = null;
  gameState.level3Performance = null;
  gameState.level4Performance = null;
  resetSharedLevelState();
  gameState.stroboscopes = [
    { side: "right", activeUntil: 0, aligned: false }
  ];
  gameState.gears = createGears();
  gameState.discs = [
    createShutterDisc(0.3, 0.2)
  ];
  gameState.boardingGaps = [];
  gameState.progress = {
    aligned: false,
    frozen: false,
    safeCrossing: false,
    level2Systems: [false, false],
    level2Sequence: {
      step: 0,
      leftSyncedAt: 0,
      dualLockStartedAt: 0
    },
    level3Systems: [false, false, false],
    level3TriLockStartedAt: 0,
    level4Systems: [false, false, false, false],
    level4QuadLockStartedAt: 0,
    level4QuadLocked: false
  };
  gameState.fractureCycleStartedAt = null;
  gameState.fractureNodes = [];
  gameState.player.x = gameState.width * 0.16;
  gameState.player.y = getFloorY() - gameState.player.height;
  gameState.player.velocityX = 0;
  gameState.player.velocityY = 0;
  gameState.player.grounded = true;
  gameState.player.facing = 1;
  gameState.player.walkTime = 0;
  gameState.statusMessage = "";
  gameState.statusUntil = 0;
  gameState.freezeEffect.activeUntil = 0;
  hudElements.headerBay.textContent = "TRAINING BAY · SYSTEMS ONLINE";
  hudElements.headerLevel.textContent = "LEVEL 01 / TUTORIAL ROOM";
  canvas.setAttribute("aria-label", "Level 01 cryogenic tutorial room with two supply output chutes");
  document.title = "Level 01 Tutorial | Cryogenic Vault";
  startLevelTransition("LEVEL 01", "TRAINING BAY · SHUTTER ALIGNMENT");
  updateHud();
  render();
}

function enterLevel2(bypassUnlock = false) {
  if (!bypassUnlock && (!gameState.level2Unlocked || gameState.currentLevel !== 1)) {
    return;
  }

  gameState.levelStartScore = gameState.score;
  gameState.currentLevel = 2;
  gameState.level2Complete = false;
  gameState.level3Unlocked = false;
  gameState.level2Performance = null;
  resetSharedLevelState();
  gameState.stroboscopes = [
    { side: "left", activeUntil: 0, aligned: false },
    { side: "right", activeUntil: 0, aligned: false }
  ];
  gameState.gears = createGears();
  gameState.discs = [
    createShutterDisc(0.3, 0.2, 0),
    createShutterDisc(0.7, -0.25, 1)
  ];
  gameState.progress = {
    aligned: false,
    frozen: false,
    safeCrossing: false,
    level2Systems: [false, false],
    level2Sequence: {
      step: 0,
      leftSyncedAt: 0,
      dualLockStartedAt: 0
    },
    level3Systems: [false, false, false],
    level3TriLockStartedAt: 0,
    level4Systems: [false, false, false, false],
    level4QuadLockStartedAt: 0,
    level4QuadLocked: false
  };
  gameState.fractureCycleStartedAt = null;
  gameState.fractureNodes = [];
  gameState.player.x = gameState.width * 0.5 - gameState.player.width / 2;
  gameState.player.y = getFloorY() - gameState.player.height;
  gameState.player.velocityX = 0;
  gameState.player.velocityY = 0;
  gameState.player.grounded = true;
  gameState.player.facing = 1;
  gameState.player.walkTime = 0;
  gameState.statusMessage = "";
  gameState.statusUntil = 0;
  gameState.freezeEffect.activeUntil = 0;
  hudElements.headerBay.textContent = "SPLIT-LANE VAULT · SYSTEMS ONLINE";
  hudElements.headerLevel.textContent = "LEVEL 02 / SPLIT-LANE STORAGE";
  canvas.setAttribute("aria-label", "Level 02 split-lane cryogenic vault with two supply output chutes");
  document.title = "Level 02 Split-Lane Vault | Cryogenic Storage Vault";
  playSoundEffect("click");
  startLevelTransition("LEVEL 02", "SPLIT-LANE VAULT · DUAL CHUTE BALANCE");
  updateHud();
  render();
}

function enterLevel3(bypassUnlock = false) {
  if (!bypassUnlock && (!gameState.level3Unlocked || gameState.currentLevel !== 2)) {
    return;
  }

  gameState.levelStartScore = gameState.score;
  gameState.currentLevel = 3;
  gameState.level3Complete = false;
  gameState.level4Unlocked = false;
  gameState.level3Performance = null;
  resetSharedLevelState();
  gameState.stroboscopes = [
    { side: "left", activeUntil: 0, aligned: false },
    { side: "center", activeUntil: 0, aligned: false },
    { side: "right", activeUntil: 0, aligned: false }
  ];
  gameState.gears = createGears();
  gameState.discs = [
    createShutterDisc(0.13, 0.2, 0),
    createShutterDisc(0.4, -0.25, 1),
    createShutterDisc(0.87, 0.45, 2)
  ];
  gameState.boardingGaps = [];
  gameState.progress = {
    aligned: false,
    frozen: false,
    safeCrossing: false,
    level2Systems: [false, false],
    level2Sequence: {
      step: 0,
      leftSyncedAt: 0,
      dualLockStartedAt: 0
    },
    level3Systems: [false, false, false],
    level3TriLockStartedAt: 0,
    level4Systems: [false, false, false, false],
    level4QuadLockStartedAt: 0,
    level4QuadLocked: false
  };
  gameState.fractureCycleStartedAt = null;
  gameState.fractureNodes = createLevel3FractureNodes();
  gameState.fractureScheduler = {
    nextPatternAt: 1.4,
    activePattern: "STANDBY",
    lastPatternIndex: -1,
    breachCount: 0,
    lastBreachAt: -10,
    safeCrossings: 0
  };
  gameState.fractureImpact = {
    x: 0,
    y: 0,
    activeUntil: 0
  };
  gameState.player.x = gameState.width * 0.09;
  gameState.player.y = getFloorY() - gameState.player.height;
  gameState.player.velocityX = 0;
  gameState.player.velocityY = 0;
  gameState.player.grounded = true;
  gameState.player.facing = 1;
  gameState.player.walkTime = 0;
  gameState.statusMessage = "";
  gameState.statusUntil = 0;
  gameState.freezeEffect.activeUntil = 0;
  hudElements.headerBay.textContent = "TRI-LANE VAULT · SYSTEMS ONLINE";
  hudElements.headerLevel.textContent = "LEVEL 03 / MULTI-LANE VAULT";
  canvas.setAttribute("aria-label", "Level 03 multi-lane cryogenic vault with three frost valve arrays");
  document.title = "Level 03 Multi-Lane Vault | Cryogenic Storage Vault";
  playSoundEffect("click");
  startLevelTransition("LEVEL 03", "MULTI-LANE VAULT · STROBOSCOPE CADENCE");
  updateHud();
  render();
}

function enterLevel4(bypassUnlock = false) {
  if (!bypassUnlock && (!gameState.level4Unlocked || gameState.currentLevel !== 3)) {
    return;
  }

  gameState.levelStartScore = gameState.score;
  gameState.currentLevel = 4;
  gameState.level4Complete = false;
  gameState.level4Performance = null;
  resetSharedLevelState();
  gameState.stroboscopes = [
    { side: "left", activeUntil: 0, aligned: false },
    { side: "mid-left", activeUntil: 0, aligned: false },
    { side: "mid-right", activeUntil: 0, aligned: false },
    { side: "right", activeUntil: 0, aligned: false }
  ];
  gameState.gears = createGears();
  gameState.discs = [
    createShutterDisc(0.1, 0.2, 0),
    createShutterDisc(0.55, -0.25, 1),
    createShutterDisc(0.45, 0.35, 2),
    createShutterDisc(0.9, -0.4, 3)
  ];
  gameState.boardingGaps = [];
  gameState.progress = {
    aligned: false,
    frozen: false,
    safeCrossing: false,
    level2Systems: [false, false],
    level2Sequence: {
      step: 0,
      leftSyncedAt: 0,
      dualLockStartedAt: 0
    },
    level3Systems: [false, false, false],
    level3TriLockStartedAt: 0,
    level4Systems: [false, false, false, false],
    level4QuadLockStartedAt: 0,
    level4QuadLocked: false
  };
  gameState.fractureCycleStartedAt = null;
  gameState.fractureNodes = createLevel3FractureNodes();
  gameState.fractureScheduler = {
    nextPatternAt: 1.0,
    activePattern: "SURGE STANDBY",
    lastPatternIndex: -1,
    breachCount: 0,
    lastBreachAt: -10,
    safeCrossings: 0
  };
  gameState.fractureImpact = {
    x: 0,
    y: 0,
    activeUntil: 0
  };
  gameState.player.x = gameState.width * 0.06;
  gameState.player.y = getFloorY() - gameState.player.height;
  gameState.player.velocityX = 0;
  gameState.player.velocityY = 0;
  gameState.player.grounded = true;
  gameState.player.facing = 1;
  gameState.player.walkTime = 0;
  gameState.statusMessage = "";
  gameState.statusUntil = 0;
  gameState.freezeEffect.activeUntil = 0;
  hudElements.headerBay.textContent = "EXTREME VAULT · HIGH-SPEED SYSTEMS ONLINE";
  hudElements.headerLevel.textContent = "LEVEL 04 / EXTREME VAULT";
  canvas.setAttribute("aria-label", "Level 04 extreme cryogenic vault with four stroboscope arrays and dual chutes");
  document.title = "Level 04 Extreme Vault | Cryogenic Storage Vault";
  playSoundEffect("click");
  startLevelTransition("LEVEL 04", "EXTREME VAULT · SIMULTANEOUS SYSTEM MANAGEMENT");
  updateHud();
  render();
}

function restartCurrentLevel() {
  gameState.score = gameState.levelStartScore;
  playSoundEffect("click");
  if (gameState.currentLevel === 4) {
    enterLevel4(true);
  } else if (gameState.currentLevel === 3) {
    enterLevel3(true);
  } else if (gameState.currentLevel === 2) {
    enterLevel2(true);
  } else {
    enterLevel1(false);
  }
}

function restartCampaign() {
  playSoundEffect("click");
  enterLevel1(true);
}

hudElements.enterLevel2.addEventListener("click", () => enterLevel2(false));
hudElements.enterLevel3.addEventListener("click", () => enterLevel3(false));
hudElements.enterLevel4.addEventListener("click", () => enterLevel4(false));
if (hudElements.btnPause) {
  hudElements.btnPause.addEventListener("click", togglePause);
}
if (hudElements.btnRestart) {
  hudElements.btnRestart.addEventListener("click", restartCurrentLevel);
}
if (hudElements.btnMute) {
  hudElements.btnMute.addEventListener("click", toggleMute);
}
if (hudElements.overlayPrimary) {
  hudElements.overlayPrimary.addEventListener("click", () => {
    if (gameState.victory) {
      restartCampaign();
    } else if (gameState.failed) {
      restartCurrentLevel();
    } else if (gameState.paused) {
      togglePause();
    }
  });
}
if (hudElements.overlaySecondary) {
  hudElements.overlaySecondary.addEventListener("click", () => {
    if (gameState.victory) {
      enterLevel4(true);
    } else if (gameState.failed) {
      restartCampaign();
    } else {
      restartCurrentLevel();
    }
  });
}

const controlKeys = new Set([
  "ArrowUp",
  "ArrowLeft",
  "ArrowRight",
  "w",
  "a",
  "d",
  " ",
  "f"
]);
const jumpKeys = new Set(["ArrowUp", "w", " "]);

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === "p" || key === "Escape") {
    event.preventDefault();
    togglePause();
    return;
  }
  if (key === "r" && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    restartCurrentLevel();
    return;
  }
  if (key === "m") {
    event.preventDefault();
    toggleMute();
    return;
  }
  if (gameState.paused || gameState.failed || gameState.victory) {
    return;
  }
  if (controlKeys.has(key)) {
    event.preventDefault();
    if (!gameState.keys.has(key) && jumpKeys.has(key)) {
      gameState.jumpQueued = true;
    }
    if (!gameState.keys.has(key) && key === "f") {
      gameState.launchQueued = true;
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
  gameState.launchQueued = false;
});
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
gameState.discs = [
  createShutterDisc(0.3, 0.2)
];
gameState.gears = createGears();
gameState.player.x = gameState.width * 0.16;
gameState.player.y = getFloorY() - gameState.player.height;
gameState.player.grounded = true;
updateHud();
window.requestAnimationFrame(gameLoop);
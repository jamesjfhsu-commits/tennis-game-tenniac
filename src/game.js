const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  message: document.querySelector("#message"),
  staminaText: document.querySelector("#staminaText"),
  staminaMeter: document.querySelector("#staminaMeter"),
  moraleText: document.querySelector("#moraleText"),
  moraleMeter: document.querySelector("#moraleMeter"),
  energyText: document.querySelector("#energyText"),
  energyMeter: document.querySelector("#energyMeter"),
  playerScore: document.querySelector("#playerScore"),
  opponentScore: document.querySelector("#opponentScore"),
  stageName: document.querySelector("#stageName"),
  startBtn: document.querySelector("#startBtn"),
  trainingBtn: document.querySelector("#trainingBtn"),
  recoverBtn: document.querySelector("#recoverBtn"),
  musicBtn: document.querySelector("#musicBtn"),
  bgm: document.querySelector("#bgm"),
  skills: [...document.querySelectorAll(".skill")],
};

ui.bgm.addEventListener("error", () => {
  musicUnavailable = true;
  ui.musicBtn.textContent = "音樂未提供";
});

const court = { x: 78, y: 112, w: 804, h: 336 };

const stages = [
  {
    name: "第一關",
    bossName: "穩穩陪練員",
    image: "boss1",
    tint: "rgba(255, 196, 80, 0.38)",
    speed: 225,
    returnSpeed: 300,
    accuracy: 0.72,
    missChance: 0.22,
  },
  {
    name: "第二關",
    bossName: "草地截擊手",
    image: "boss2",
    tint: "rgba(70, 190, 120, 0.34)",
    speed: 285,
    returnSpeed: 380,
    accuracy: 0.84,
    missChance: 0.13,
  },
  {
    name: "第三關",
    bossName: "大滿貫球王",
    image: "boss3",
    tint: "rgba(230, 74, 46, 0.35)",
    speed: 345,
    returnSpeed: 465,
    accuracy: 0.92,
    missChance: 0.06,
  },
];

const images = loadImages({
  idle: "assets/images/stickers/player-idle.png",
  swing: "assets/images/stickers/player-swing.png",
  fire: "assets/images/stickers/player-fire.png",
  cool: "assets/images/stickers/player-cool.png",
  smash: "assets/images/stickers/player-smash.png",
  recovery: "assets/images/stickers/player-recovery.png",
  desk: "assets/images/stickers/player-desk.png",
  boss1: "assets/images/stickers/boss-1.png",
  boss2: "assets/images/stickers/boss-2.png",
  boss3: "assets/images/stickers/boss-3.png",
});

const pointer = {
  x: court.x + court.w * 0.78,
  y: court.y + court.h * 0.5,
  active: false,
};

const audioState = { context: null, enabled: false };
let musicUnavailable = false;

const state = {
  mode: "menu",
  matchState: "idle",
  lastTime: 0,
  messageTimer: 0,
  stageIndex: 0,
  stage: "第一關：穩穩陪練員",
  pointPlayer: 0,
  pointOpponent: 0,
  gamesPlayer: 0,
  gamesOpponent: 0,
  tieBreak: false,
  tiePlayer: 0,
  tieOpponent: 0,
  stamina: 100,
  morale: 80,
  energy: 0,
  rally: 0,
  lastResult: "",
  resultTimer: 0,
  overlay: null,
  player: {
    x: court.x + court.w * 0.78,
    y: court.y + court.h * 0.5,
    reach: 100,
    swingTime: 0,
    coolTime: 0,
    fireTime: 0,
    smashTime: 0,
    chargingSmash: false,
    smashCharge: 0,
    smashChargeNeeded: 0.8,
  },
  opponent: {
    x: court.x + court.w * 0.22,
    y: court.y + court.h * 0.5,
  },
  ball: {
    x: court.x + court.w * 0.34,
    y: court.y + court.h * 0.5,
    vx: 310,
    vy: 90,
    ay: 0,
    radius: 10,
    trail: [],
    lastHitBy: "opponent",
    shotLabel: "",
  },
  training: {
    total: 5,
    ballNumber: 0,
    score: 0,
    active: false,
    waiting: 0,
    done: false,
    result: "",
  },
};

function loadImages(paths) {
  return Object.fromEntries(
    Object.entries(paths).map(([key, src]) => {
      const image = new Image();
      image.src = src;
      return [key, image];
    }),
  );
}

function currentStage() {
  return stages[state.stageIndex];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function showMessage(text, seconds = 2.2) {
  ui.message.textContent = text;
  state.messageTimer = seconds;
}

function courtBounds(side = "all") {
  const top = court.y + 18;
  const bottom = court.y + court.h - 18;
  const net = court.x + court.w / 2;
  if (side === "player") return { left: net + 34, right: court.x + court.w - 34, top, bottom };
  if (side === "opponent") return { left: court.x + 34, right: net - 34, top, bottom };
  return { left: court.x + 18, right: court.x + court.w - 18, top, bottom };
}

function initAudio() {
  if (!audioState.context) audioState.context = new AudioContext();
  audioState.enabled = true;
}

function playTone(type) {
  if (!audioState.enabled || !audioState.context) return;
  const ctxAudio = audioState.context;
  const now = ctxAudio.currentTime;
  const osc = ctxAudio.createOscillator();
  const gain = ctxAudio.createGain();
  const settings = {
    hit: [220, 0.08, 0.05],
    score: [520, 0.16, 0.08],
    lose: [120, 0.18, 0.07],
    skill: [760, 0.2, 0.09],
    train: [420, 0.1, 0.05],
    win: [680, 0.28, 0.1],
  }[type] || [300, 0.1, 0.05];

  osc.type = type === "lose" ? "sawtooth" : "sine";
  osc.frequency.setValueAtTime(settings[0], now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, settings[0] * 0.55), now + settings[1]);
  gain.gain.setValueAtTime(settings[2], now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + settings[1]);
  osc.connect(gain);
  gain.connect(ctxAudio.destination);
  osc.start(now);
  osc.stop(now + settings[1] + 0.02);
}

async function ensureMusic() {
  initAudio();
  if (musicUnavailable) {
    showMessage("公開版未包含音樂素材，將使用簡單音效。", 2.5);
    return;
  }
  if (ui.bgm.paused) {
    try {
      await ui.bgm.play();
      ui.musicBtn.textContent = "暫停音樂";
    } catch {
      musicUnavailable = true;
      ui.musicBtn.textContent = "音樂未提供";
      showMessage("公開版未包含音樂素材，將使用簡單音效。", 2.5);
    }
  }
  updateMusicForMode();
}

function updateMusicForMode() {
  const volumeByMode = {
    menu: 0.28,
    match: 0.5,
    training: 0.34,
    recover: 0.18,
    overlay: 0.22,
  };
  if (!musicUnavailable) ui.bgm.volume = volumeByMode[state.mode] ?? 0.3;
}

function setStage(index) {
  state.stageIndex = clamp(index, 0, stages.length - 1);
  const stage = currentStage();
  state.stage = `${stage.name}：${stage.bossName}`;
}

function resetScoring() {
  state.pointPlayer = 0;
  state.pointOpponent = 0;
  state.gamesPlayer = 0;
  state.gamesOpponent = 0;
  state.tieBreak = false;
  state.tiePlayer = 0;
  state.tieOpponent = 0;
}

function pointLabel(playerSide = true) {
  if (state.tieBreak) return playerSide ? String(state.tiePlayer) : String(state.tieOpponent);
  const mine = playerSide ? state.pointPlayer : state.pointOpponent;
  const other = playerSide ? state.pointOpponent : state.pointPlayer;
  if (mine >= 3 && other >= 3) {
    if (mine === other) return "Deuce";
    return mine > other ? "Adv" : "40";
  }
  return ["Love", "15", "30", "40"][mine] || "40";
}

function scoringText() {
  const point = state.tieBreak
    ? `搶七 ${state.tiePlayer}-${state.tieOpponent}`
    : `${pointLabel(true)}-${pointLabel(false)}`;
  return `${state.gamesPlayer}-${state.gamesOpponent} | ${point}`;
}

function resetBall(towardPlayer = true) {
  const opponentArea = courtBounds("opponent");
  const playerArea = courtBounds("player");
  state.ball.x = towardPlayer ? opponentArea.right - 34 : playerArea.left + 34;
  state.ball.y = court.y + court.h * (0.35 + Math.random() * 0.3);
  state.ball.vx = towardPlayer ? currentStage().returnSpeed : -380;
  state.ball.vy = (Math.random() - 0.5) * 150;
  state.ball.ay = 0;
  state.ball.trail = [];
  state.ball.lastHitBy = towardPlayer ? "opponent" : "player";
  state.ball.shotLabel = towardPlayer ? "關主回球" : "";
  state.rally = 0;
}

function startMatch({ keepStage = true } = {}) {
  ensureMusic();
  state.mode = "match";
  state.matchState = "playing";
  state.overlay = null;
  if (!keepStage) setStage(0);
  else setStage(state.stageIndex);
  resetScoring();
  placePlayers();
  resetBall(true);
  updateMusicForMode();
  showMessage("一盤制正式比賽開始。Love / 15 / 30 / 40，6-6 進入搶七。", 3.5);
}

function retryStage() {
  state.overlay = null;
  startMatch({ keepStage: true });
}

function backToMenu() {
  state.mode = "menu";
  state.matchState = "idle";
  state.overlay = null;
  resetScoring();
  showMessage("已回到主畫面。", 2);
}

function placePlayers() {
  const playerArea = courtBounds("player");
  const opponentArea = courtBounds("opponent");
  state.player.x = playerArea.left + (playerArea.right - playerArea.left) * 0.65;
  state.player.y = court.y + court.h / 2;
  state.opponent.x = opponentArea.left + (opponentArea.right - opponentArea.left) * 0.35;
  state.opponent.y = court.y + court.h / 2;
  pointer.x = state.player.x;
  pointer.y = state.player.y;
}

function startTraining() {
  ensureMusic();
  state.mode = "training";
  state.overlay = null;
  state.stage = "五球試打";
  resetScoring();
  state.training = {
    total: 5,
    ballNumber: 0,
    score: 0,
    active: true,
    waiting: 0.8,
    done: false,
    result: "準備試打 5 球",
  };
  placePlayers();
  feedTrainingBall();
  updateMusicForMode();
  showMessage("五球試打：用滑鼠移動和左鍵揮拍，熟悉擊球時機。", 3);
}

function feedTrainingBall() {
  const training = state.training;
  if (training.ballNumber >= training.total) {
    finishTraining();
    return;
  }
  training.ballNumber += 1;
  training.active = true;
  training.waiting = 0;
  training.result = `第 ${training.ballNumber} 球`;

  const opponentArea = courtBounds("opponent");
  state.ball.x = opponentArea.right - 22;
  state.ball.y = court.y + court.h * (0.32 + Math.random() * 0.36);
  state.ball.vx = 270 + Math.random() * 60;
  state.ball.vy = (Math.random() - 0.5) * 120;
  state.ball.ay = (Math.random() - 0.5) * 26;
  state.ball.trail = [];
  state.ball.lastHitBy = "opponent";
  state.ball.shotLabel = "試打來球";
}

function finishTraining() {
  state.training.active = false;
  state.training.done = true;
  state.mode = "menu";
  state.morale = clamp(state.morale + Math.round(state.training.score / 8), 0, 100);
  state.energy = clamp(state.energy + Math.round(state.training.score / 10), 0, 100);
  const score = state.training.score;
  const comment = score >= 80 ? "完美手感" : score >= 55 ? "節奏不錯" : "再熟悉一下滑鼠揮拍";
  showMessage(`五球試打完成：${score} 分，${comment}。`, 4);
}

function recover() {
  ensureMusic();
  state.mode = "recover";
  state.overlay = null;
  state.stamina = clamp(state.stamina + 35, 0, 100);
  state.morale = clamp(state.morale + 20, 0, 100);
  state.energy = clamp(state.energy + 8, 0, 100);
  updateMusicForMode();
  showMessage("喝水、休息、聽音樂。體力與心情恢復了。", 2.8);
}

function scorePoint(winner, reason = "") {
  if (state.mode !== "match" || state.matchState !== "playing") return;

  if (winner === "player") {
    state.energy = clamp(state.energy + 18, 0, 100);
    state.morale = clamp(state.morale + 4, 0, 100);
    playTone("score");
  } else {
    state.morale = clamp(state.morale - 6, 0, 100);
    playTone("lose");
  }

  if (state.tieBreak) scoreTieBreakPoint(winner);
  else scoreGamePoint(winner);

  if (state.matchState === "playing") {
    showMessage(reason || `${winner === "player" ? "玩家" : "關主"} 得分。${scoringText()}`, 2);
    resetBall(true);
  }
}

function scoreGamePoint(winner) {
  const mineKey = winner === "player" ? "pointPlayer" : "pointOpponent";
  const otherKey = winner === "player" ? "pointOpponent" : "pointPlayer";
  state[mineKey] += 1;

  if (state[mineKey] >= 4 && state[mineKey] - state[otherKey] >= 2) {
    winGame(winner);
  }
}

function winGame(winner) {
  if (winner === "player") state.gamesPlayer += 1;
  else state.gamesOpponent += 1;

  state.pointPlayer = 0;
  state.pointOpponent = 0;

  if (state.gamesPlayer === 6 && state.gamesOpponent === 6) {
    state.tieBreak = true;
    state.tiePlayer = 0;
    state.tieOpponent = 0;
    showMessage("6-6，進入搶七決勝局！", 3);
    return;
  }

  if (hasWonSet(state.gamesPlayer, state.gamesOpponent)) finishStage("player");
  else if (hasWonSet(state.gamesOpponent, state.gamesPlayer)) finishStage("opponent");
}

function scoreTieBreakPoint(winner) {
  if (winner === "player") state.tiePlayer += 1;
  else state.tieOpponent += 1;

  if (state.tiePlayer >= 7 && state.tiePlayer - state.tieOpponent >= 2) {
    state.gamesPlayer = 7;
    state.gamesOpponent = 6;
    finishStage("player");
  } else if (state.tieOpponent >= 7 && state.tieOpponent - state.tiePlayer >= 2) {
    state.gamesOpponent = 7;
    state.gamesPlayer = 6;
    finishStage("opponent");
  }
}

function hasWonSet(winnerGames, loserGames) {
  return winnerGames >= 6 && winnerGames - loserGames >= 2;
}

function finishStage(winner) {
  state.matchState = winner === "player" ? "stageWon" : "stageLost";
  state.mode = "overlay";
  if (winner === "player") {
    playTone("win");
    if (state.stageIndex >= stages.length - 1) {
      state.overlay = {
        type: "champion",
        title: "通關成功",
        body: "你連勝三關，完成大滿貫征途。",
      };
      showMessage("三關全勝，通關成功！", 4);
    } else {
      const defeated = currentStage().bossName;
      state.stageIndex += 1;
      setStage(state.stageIndex);
      state.overlay = {
        type: "stageWon",
        title: "玩家勝利",
        body: `擊敗 ${defeated}，晉級 ${currentStage().bossName}。`,
      };
      showMessage("玩家勝利，晉級下一關。", 3);
    }
  } else {
    state.overlay = {
      type: "stageLost",
      title: "挑戰失敗",
      body: `${currentStage().bossName} 贏得這一盤。`,
    };
    showMessage("挑戰失敗，可以重新挑戰本關或回主畫面。", 3);
  }
}

function classifyShot(special) {
  const p = state.player;
  const b = state.ball;
  if (special === "fire") return { type: "fire", label: "怒火發球", speed: 860, curve: 20, scoreBonus: 8 };
  if (special === "smash") return { type: "smash", label: "動態殺球", speed: 930, curve: 55, scoreBonus: 10 };
  const nearNet = p.x < court.x + court.w * 0.64;
  if (nearNet) return { type: "volley", label: "前排截擊", speed: 620, curve: 12, scoreBonus: 4 };
  if (b.y < p.y - 8) return { type: "backhand", label: "反拍抽球", speed: 520, curve: -70, scoreBonus: 2 };
  return { type: "forehand", label: "正拍抽球", speed: 560, curve: 65, scoreBonus: 2 };
}

function hitBall(power = 1, special = "normal") {
  const p = state.player;
  const b = state.ball;
  const dx = b.x - p.x;
  const dy = b.y - p.y;
  const reach = p.reach + (p.coolTime > 0 ? 56 : 0);

  p.swingTime = 0.2;

  if (state.mode === "training") return hitTrainingBall();
  if (state.mode !== "match" || state.matchState !== "playing") return false;
  if (Math.hypot(dx, dy) > reach || b.vx < 0) return false;

  const shot = classifyShot(special);
  const centerQuality = clamp(1 - Math.hypot(dx, dy) / reach, 0.25, 1);
  const targetY = clamp(pointer.y, courtBounds("opponent").top + 12, courtBounds("opponent").bottom - 12);
  const placement = clamp((targetY - p.y) * 2.2, -320, 320);

  state.stamina = clamp(state.stamina - 4 * power, 0, 100);
  state.energy = clamp(state.energy + 11 + state.morale * 0.03 + shot.scoreBonus, 0, 100);
  state.rally += 1;

  b.vx = -clamp(shot.speed * power * (0.85 + centerQuality * 0.22), 330, 980);
  b.vy = clamp(placement + shot.curve * (1 - centerQuality), -360, 360);
  b.ay = shot.curve;
  b.lastHitBy = "player";
  b.shotLabel = shot.label;

  if (shot.type === "fire") p.fireTime = 0.8;
  if (shot.type === "smash") p.smashTime = 0.65;

  playTone(special === "normal" ? "hit" : "skill");
  state.lastResult = shot.label;
  state.resultTimer = 1.2;
  showMessage(`${shot.label}！`, 0.9);
  return true;
}

function hitTrainingBall() {
  const p = state.player;
  const b = state.ball;
  if (!state.training.active || b.vx < 0) return false;

  const distance = Math.hypot(b.x - p.x, b.y - p.y);
  const reach = p.reach + 12;
  if (distance > reach) {
    state.training.result = "揮空：0 分";
    playTone("lose");
    return false;
  }

  const quality = clamp(1 - distance / reach, 0, 1);
  let points = 5;
  let label = "擦拍";
  if (quality > 0.72) {
    points = 20;
    label = "完美擊球";
  } else if (quality > 0.42) {
    points = 10;
    label = "成功回擊";
  }

  state.training.score += points;
  state.training.result = `${label}：+${points}`;
  state.training.active = false;
  state.training.waiting = 0.9;
  state.energy = clamp(state.energy + Math.round(points / 4), 0, 100);
  b.vx = -430;
  b.vy = clamp((pointer.y - p.y) * 3, -270, 270);
  b.ay = 0;
  b.lastHitBy = "player";
  b.shotLabel = label;
  playTone("train");
  return true;
}

function useSkill(skill) {
  if (state.mode !== "match" || state.matchState !== "playing") return;

  if (skill === "power") {
    if (hitBall(1.35, "power")) showMessage("強力抽球！");
    return;
  }

  if (skill === "cool") {
    if (state.energy < 35) return showMessage("冷靜截擊需要 35 能量。");
    state.energy -= 35;
    state.player.coolTime = 4.5;
    playTone("skill");
    showMessage("冷靜截擊：防守範圍提升。");
    return;
  }

  if (skill === "fire") {
    if (state.energy < 70) return showMessage("怒火發球需要 70 能量。");
    if (!hitBall(1.8, "fire")) return showMessage("靠近來球時才能施放怒火發球。");
    state.energy -= 70;
    return;
  }

  if (skill === "smash") startSmashCharge();
}

function startSmashCharge() {
  const p = state.player;
  if (state.energy < 55) return showMessage("動態跳殺需要 55 能量。");
  if (p.x > court.x + court.w * 0.72) return showMessage("動態跳殺要更靠近網前。");
  if (p.chargingSmash) return;
  p.chargingSmash = true;
  p.smashCharge = 0;
  state.energy -= 20;
  playTone("skill");
  showMessage("動態跳殺蓄力中。", 1.2);
}

function releaseSmashCharge() {
  const p = state.player;
  p.chargingSmash = false;
  p.smashCharge = 0;
  if (state.energy < 35) {
    showMessage("能量不足，殺球失敗。", 1.6);
    return;
  }
  if (hitBall(1.7, "smash")) {
    state.energy -= 35;
    return;
  }
  showMessage("錯過球點，殺球失敗。", 1.6);
}

function updatePlayer(dt) {
  const p = state.player;
  const area = state.mode === "match" || state.mode === "training" ? courtBounds("player") : courtBounds("all");
  const targetX = pointer.active ? pointer.x : p.x;
  const targetY = pointer.active ? pointer.y : p.y;
  const beforeX = p.x;
  const beforeY = p.y;
  const moveEase = p.chargingSmash ? 3 : 9;
  const ease = clamp(dt * moveEase, 0, 1);

  p.x += (clamp(targetX, area.left, area.right) - p.x) * ease;
  p.y += (clamp(targetY, area.top, area.bottom) - p.y) * ease;

  if (Math.hypot(p.x - beforeX, p.y - beforeY) > 0.8) state.stamina = clamp(state.stamina - 2.7 * dt, 0, 100);

  if (p.chargingSmash) {
    p.smashCharge += dt;
    if (p.smashCharge >= p.smashChargeNeeded) releaseSmashCharge();
  }

  p.swingTime = Math.max(0, p.swingTime - dt);
  p.coolTime = Math.max(0, p.coolTime - dt);
  p.fireTime = Math.max(0, p.fireTime - dt);
  p.smashTime = Math.max(0, p.smashTime - dt);
  state.resultTimer = Math.max(0, state.resultTimer - dt);
  state.stamina = clamp(state.stamina + 2.4 * dt, 0, 100);
}

function updateMatch(dt) {
  const b = state.ball;
  const o = state.opponent;
  const stage = currentStage();
  const opponentArea = courtBounds("opponent");
  const targetY = clamp(b.y, opponentArea.top, opponentArea.bottom);
  const targetX = clamp(b.x - 48, opponentArea.left, opponentArea.right);

  o.y += clamp(targetY - o.y, -stage.speed * dt, stage.speed * dt);
  o.x += clamp(targetX - o.x, -stage.speed * 0.65 * dt, stage.speed * 0.65 * dt);

  updateBall(dt);

  if (isBallOut()) {
    scorePoint(b.lastHitBy === "player" ? "opponent" : "player", "出界！");
    return;
  }

  if (b.x < opponentArea.left + 8) {
    const caught = Math.hypot(b.x - o.x, b.y - o.y) < 92 + state.rally * 2;
    if (!caught || Math.random() < stage.missChance) {
      scorePoint("player", `${stage.bossName} 回球失誤！`);
      return;
    }
    opponentReturn(stage);
  }

  if (b.x > court.x + court.w - 10) scorePoint("opponent", "來球穿過底線。");
}

function opponentReturn(stage) {
  const b = state.ball;
  const playerArea = courtBounds("player");
  const targetY = state.player.y + (Math.random() - 0.5) * (260 * (1.15 - stage.accuracy));
  b.x = state.opponent.x + 30;
  b.vx = stage.returnSpeed + Math.random() * 80;
  b.vy = clamp((clamp(targetY, playerArea.top, playerArea.bottom) - b.y) * (1.8 + stage.accuracy), -300, 300);
  b.ay = (Math.random() - 0.5) * 70 * stage.accuracy;
  b.lastHitBy = "opponent";
  b.shotLabel = stage.accuracy > 0.88 ? "關主壓線球" : "關主回球";
}

function updateTraining(dt) {
  updateBall(dt);
  if (!state.training.active) {
    state.training.waiting -= dt;
    if (state.training.waiting <= 0) feedTrainingBall();
    return;
  }

  const b = state.ball;
  if (isBallOut() || b.x > court.x + court.w - 8) {
    state.training.result = "沒打到：0 分";
    state.training.active = false;
    state.training.waiting = 0.9;
    playTone("lose");
  }
}

function updateBall(dt) {
  const b = state.ball;
  b.trail.push({ x: b.x, y: b.y, fire: state.player.fireTime > 0, label: b.shotLabel });
  if (b.trail.length > 16) b.trail.shift();
  b.vy += b.ay * dt;
  b.vx *= 1 - 0.018 * dt;
  b.vy *= 1 - 0.028 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

function isBallOut() {
  const bounds = courtBounds("all");
  return state.ball.y < bounds.top - 12 || state.ball.y > bounds.bottom + 12;
}

function update(dt) {
  updatePlayer(dt);
  if (state.mode === "match" && state.matchState === "playing") updateMatch(dt);
  if (state.mode === "training") updateTraining(dt);
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    ui.message.style.opacity = "1";
  } else {
    ui.message.style.opacity = "0";
  }
  updateMusicForMode();
}

function drawCourt() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#205f63";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = state.stageIndex === 1 ? "#4f8f54" : state.stageIndex === 2 ? "#956141" : "#3e8f7d";
  roundRect(court.x - 34, court.y - 34, court.w + 68, court.h + 68, 8);
  ctx.fill();
  ctx.fillStyle = state.stageIndex === 1 ? "#72b95c" : state.stageIndex === 2 ? "#c87d4d" : "#4aa68d";
  ctx.fillRect(court.x, court.y, court.w, court.h);

  const doublesTop = court.y;
  const doublesBottom = court.y + court.h;
  const singlesTop = court.y + court.h * (4.5 / 36);
  const singlesBottom = court.y + court.h * (31.5 / 36);
  const centerY = court.y + court.h / 2;
  const left = court.x;
  const right = court.x + court.w;
  const netX = court.x + court.w / 2;
  const serviceDistance = (21 / 39) * (court.w / 2);
  const leftService = netX - serviceDistance;
  const rightService = netX + serviceDistance;

  ctx.strokeStyle = "rgba(255,255,255,0.96)";
  ctx.lineWidth = 5;
  ctx.strokeRect(left, doublesTop, court.w, court.h);
  line(left, singlesTop, right, singlesTop);
  line(left, singlesBottom, right, singlesBottom);
  line(leftService, singlesTop, leftService, singlesBottom);
  line(rightService, singlesTop, rightService, singlesBottom);
  line(leftService, centerY, rightService, centerY);
  line(netX, doublesTop - 8, netX, doublesBottom + 8);

  ctx.strokeStyle = "rgba(18,32,28,0.35)";
  ctx.lineWidth = 10;
  line(netX, doublesTop - 16, netX, doublesBottom + 16);
  ctx.strokeStyle = "rgba(255,255,255,0.66)";
  ctx.lineWidth = 2;
  for (let y = doublesTop - 10; y < doublesBottom + 15; y += 16) line(netX - 5, y, netX + 5, y + 9);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSticker(image, x, y, height, options = {}) {
  const { flip = false, tint = "", outline = "", fallback = "player" } = options;
  if (!image?.complete || image.naturalWidth === 0) {
    drawFallbackCharacter(x, y, height, { flip, tint, outline, type: fallback });
    return;
  }
  const width = (image.naturalWidth / image.naturalHeight) * height;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  if (outline) {
    ctx.shadowColor = outline;
    ctx.shadowBlur = 18;
  }
  ctx.drawImage(image, -width / 2, -height * 0.78, width, height);
  if (tint) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = tint;
    ctx.fillRect(-width / 2, -height * 0.78, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}

function drawFallbackCharacter(x, y, height, options = {}) {
  const { flip = false, tint = "", outline = "", type = "player" } = options;
  const scale = height / 118;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  if (outline) {
    ctx.shadowColor = outline;
    ctx.shadowBlur = 14;
  }

  const bodyColor = type === "boss" ? "#f2b441" : "#dfff4f";
  const capColor = type === "boss" ? "#8f3e38" : "#2267bb";
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 24 * scale, 34 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, -12 * scale, 36 * scale, 0, Math.PI * 2);
  ctx.fill();

  if (tint) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(0, -12 * scale, 36 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = capColor;
  ctx.fillRect(-28 * scale, -48 * scale, 56 * scale, 16 * scale);
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${16 * scale}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(type === "boss" ? "B" : "T", 0, -35 * scale);

  ctx.fillStyle = "#16201b";
  ctx.beginPath();
  ctx.arc(-12 * scale, -16 * scale, 4 * scale, 0, Math.PI * 2);
  ctx.arc(12 * scale, -16 * scale, 4 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#6a421d";
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.moveTo(24 * scale, -2 * scale);
  ctx.lineTo(56 * scale, -34 * scale);
  ctx.stroke();
  ctx.strokeStyle = "#f28b2f";
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.ellipse(64 * scale, -44 * scale, 14 * scale, 22 * scale, 0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = capColor;
  ctx.fillRect(-24 * scale, 22 * scale, 15 * scale, 12 * scale);
  ctx.fillRect(9 * scale, 22 * scale, 15 * scale, 12 * scale);
  ctx.restore();
}

function currentPlayerImage() {
  const p = state.player;
  if (p.fireTime > 0) return images.fire;
  if (p.coolTime > 0) return images.cool;
  if (p.smashTime > 0 || p.chargingSmash) return images.smash;
  if (p.swingTime > 0) return images.swing;
  return images.idle;
}

function drawBall() {
  const b = state.ball;
  b.trail.forEach((dot, index) => {
    ctx.globalAlpha = index / b.trail.length;
    ctx.fillStyle = dot.fire ? "#ff7433" : "#dfff4f";
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, 4 + index * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = state.player.fireTime > 0 ? "#ff7433" : "#dfff4f";
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,45,35,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTrainingHud() {
  const training = state.training;
  ctx.fillStyle = "rgba(22,32,27,0.78)";
  roundRect(650, 28, 232, 82, 8);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`第 ${Math.min(training.ballNumber, training.total)} / ${training.total} 球`, 670, 58);
  ctx.fillText(`分數 ${training.score}`, 670, 86);
  ctx.fillStyle = "#ffe28a";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(training.result, 760, 86);
}

function drawRecoverScene() {
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  roundRect(228, 118, 504, 320, 8);
  ctx.fill();
  drawSticker(images.recovery, 388, 350, 190);
  drawSticker(images.desk, 575, 345, 180);
  ctx.fillStyle = "#2d5d72";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Recovery", 480, 180);
  ctx.fillStyle = "#526159";
  ctx.font = "18px sans-serif";
  ctx.fillText("喝水、休息、戰術分析，狀態補回來。", 480, 215);
}

function drawBossLabel() {
  const stage = currentStage();
  ctx.fillStyle = "rgba(22,32,27,0.72)";
  roundRect(92, 28, 275, 68, 8);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${stage.name} ${stage.bossName}`, 110, 56);
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(scoringText(), 110, 80);
}

function drawShotLabel() {
  if (state.resultTimer <= 0 || !state.lastResult) return;
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  roundRect(380, 36, 200, 42, 8);
  ctx.fill();
  ctx.fillStyle = "#18342e";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(state.lastResult, 480, 63);
}

function drawSmashCharge() {
  const p = state.player;
  if (!p.chargingSmash) return;
  const width = 110;
  const progress = clamp(p.smashCharge / p.smashChargeNeeded, 0, 1);
  ctx.fillStyle = "rgba(22,32,27,0.75)";
  roundRect(p.x - width / 2, p.y - 122, width, 14, 7);
  ctx.fill();
  ctx.fillStyle = "#f2b441";
  roundRect(p.x - width / 2 + 2, p.y - 120, (width - 4) * progress, 10, 5);
  ctx.fill();
}

function drawOverlay() {
  if (!state.overlay) return;
  ctx.fillStyle = "rgba(10,18,16,0.68)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  roundRect(245, 145, 470, 270, 8);
  ctx.fill();
  ctx.fillStyle = "#16201b";
  ctx.font = "bold 34px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(state.overlay.title, 480, 210);
  ctx.font = "18px sans-serif";
  ctx.fillText(state.overlay.body, 480, 252);
  ctx.font = "bold 17px sans-serif";
  if (state.overlay.type === "stageWon") {
    ctx.fillText("點擊「開始比賽」挑戰下一關", 480, 315);
  } else if (state.overlay.type === "stageLost") {
    ctx.fillText("按 R 重新挑戰，或按 M 回主畫面", 480, 315);
  } else {
    ctx.fillText("三關全勝，遊戲停在通關畫面", 480, 315);
  }
}

function draw() {
  drawCourt();
  if (state.mode === "recover") drawRecoverScene();

  if (state.mode === "match" || state.mode === "overlay") {
    const stage = currentStage();
    drawBossLabel();
    drawSticker(images[stage.image], state.opponent.x, state.opponent.y, 112, {
      flip: true,
      tint: stage.tint,
      outline: "#1c2b26",
      fallback: "boss",
    });
    if (state.mode === "match") drawBall();
  }

  if (state.mode === "training") {
    drawBall();
    drawTrainingHud();
  }

  if (state.mode !== "recover") {
    drawSticker(currentPlayerImage(), state.player.x, state.player.y, 118, { outline: "#ffffff" });
  }

  drawSmashCharge();
  drawShotLabel();
  drawOverlay();
}

function syncUI() {
  ui.staminaText.textContent = Math.round(state.stamina);
  ui.staminaMeter.value = state.stamina;
  ui.moraleText.textContent = Math.round(state.morale);
  ui.moraleMeter.value = state.morale;
  ui.energyText.textContent = Math.round(state.energy);
  ui.energyMeter.value = state.energy;
  ui.playerScore.textContent = state.gamesPlayer;
  ui.opponentScore.textContent = state.gamesOpponent;
  ui.stageName.textContent = state.stage;
  ui.startBtn.textContent = state.mode === "match" ? "重新開始" : "開始比賽";
  if (state.overlay?.type === "stageWon") ui.startBtn.textContent = "挑戰下一關";
  ui.skills.forEach((button) => {
    const skill = button.dataset.skill;
    const ready =
      skill === "power" ||
      (skill === "cool" && state.energy >= 35) ||
      (skill === "smash" && state.energy >= 55) ||
      (skill === "fire" && state.energy >= 70);
    button.classList.toggle("is-ready", ready);
    button.classList.toggle("is-locked", !ready);
  });
}

function loop(time) {
  const dt = Math.min((time - state.lastTime) / 1000 || 0, 0.033);
  state.lastTime = time;
  update(dt);
  draw();
  syncUI();
  requestAnimationFrame(loop);
}

function setPointerFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  pointer.active = true;
}

canvas.addEventListener("pointermove", setPointerFromEvent);
canvas.addEventListener("pointerenter", setPointerFromEvent);
canvas.addEventListener("pointerdown", (event) => {
  setPointerFromEvent(event);
  initAudio();
  hitBall(1);
});

document.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "r" && state.overlay?.type === "stageLost") retryStage();
  if (event.key.toLowerCase() === "m" && state.overlay?.type === "stageLost") backToMenu();
  if (["1", "2", "3", "4"].includes(event.key)) {
    initAudio();
    const map = { 1: "power", 2: "fire", 3: "cool", 4: "smash" };
    useSkill(map[event.key]);
  }
});

ui.startBtn.addEventListener("click", () => {
  if (state.overlay?.type === "stageWon") startMatch({ keepStage: true });
  else startMatch({ keepStage: true });
});
ui.trainingBtn.addEventListener("click", startTraining);
ui.recoverBtn.addEventListener("click", recover);
ui.musicBtn.addEventListener("click", async () => {
  initAudio();
  if (musicUnavailable) {
    showMessage("公開版未包含音樂素材，將使用簡單音效。", 2);
    return;
  }
  if (ui.bgm.paused) {
    try {
      await ui.bgm.play();
      ui.musicBtn.textContent = "暫停音樂";
    } catch {
      musicUnavailable = true;
      ui.musicBtn.textContent = "音樂未提供";
      showMessage("公開版未包含音樂素材，將使用簡單音效。", 2.5);
    }
  } else {
    ui.bgm.pause();
    ui.musicBtn.textContent = "播放音樂";
  }
});
ui.skills.forEach((button) => button.addEventListener("click", () => useSkill(button.dataset.skill)));

draw();
syncUI();
requestAnimationFrame(loop);

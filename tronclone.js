/**
 * Retro Tron Light Cycle — canvas game
 * Arrow keys to move, avoid walls and your trail.
 */

(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("start-screen");
  const gameOverScreen = document.getElementById("game-over-screen");
  const startBtn = document.getElementById("start-btn");
  const restartBtn = document.getElementById("restart-btn");
  const scoreEl = document.getElementById("score");
  const livesEl = document.getElementById("lives");
  const finalScoreEl = document.getElementById("final-score");
  const highScoreEl = document.getElementById("high-score");
  const highScoreInitialsEl = document.getElementById("high-score-initials");
  const initialsPrompt = document.getElementById("initials-prompt");
  const init1 = document.getElementById("init-1");
  const init2 = document.getElementById("init-2");
  const init3 = document.getElementById("init-3");
  const HIGH_SCORE_KEY = "tronHighScore";

  const COLS = 30;
  const ROWS = 24;
  const CELL = Math.min(
    Math.floor(canvas.width / COLS),
    Math.floor(canvas.height / ROWS)
  );
  const OFFX = (canvas.width - COLS * CELL) / 2;
  const OFFY = (canvas.height - ROWS * CELL) / 2;

  const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const TURN_LEFT = { up: "left", left: "down", down: "right", right: "up" };
  const TURN_RIGHT = { up: "right", right: "down", down: "left", left: "up" };

  let grid = [];
  let player = { x: 0, y: 0, dir: "right", nextDir: "right" };
  let computer = { x: 0, y: 0, dir: "left" };
  let score = 0;
  let lives = 3;
  let gameLoop = null;
  let gameOver = false;
  const TICK_MS = 120;
  const TRAIL_LENGTH = 25;
  let lastTick = 0;
  let playerTrail = [];
  let computerTrail = [];

  function getHighScoreData() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(HIGH_SCORE_KEY));
    } catch (_) {}
    if (!data || typeof data.score !== "number") return { score: 0, initials: "---" };
    return { score: data.score, initials: data.initials || "---" };
  }

  function getHighScore() {
    return getHighScoreData().score;
  }

  function setHighScore(value, initials) {
    const data = { score: value, initials: initials || "---" };
    localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(data));
    if (highScoreEl) highScoreEl.textContent = value;
    if (highScoreInitialsEl) highScoreInitialsEl.textContent = data.initials;
  }

  function saveInitialsAndFinish() {
    const a = (init1.value || "A").toUpperCase().replace(/[^A-Z]/g, "") || "A";
    const b = (init2.value || "A").toUpperCase().replace(/[^A-Z]/g, "") || "A";
    const c = (init3.value || "A").toUpperCase().replace(/[^A-Z]/g, "") || "A";
    const initials = (a + b + c).slice(0, 3);
    setHighScore(score, initials);
    if (initialsPrompt) initialsPrompt.classList.add("hidden");
    if (restartBtn) restartBtn.classList.remove("hidden");
    init1.value = "";
    init2.value = "";
    init3.value = "";
  }

  function setupInitialsInputs() {
    const inputs = [init1, init2, init3];
    inputs.forEach((inp, i) => {
      if (!inp) return;
      inp.addEventListener("input", function () {
        const ch = this.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
        this.value = ch;
        if (ch && i < 2) inputs[i + 1].focus();
        if (init1.value && init2.value && init3.value) saveInitialsAndFinish();
      });
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Backspace" && !this.value && i > 0) inputs[i - 1].focus();
        if (e.key === "Enter") saveInitialsAndFinish();
      });
    });
  }

  function initGrid() {
    grid = [];
    for (let r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (let c = 0; c < COLS; c++) grid[r][c] = 0;
    }
    playerTrail = [];
    computerTrail = [];
  }

  function addTrailSegment(trailArray, gridVal, cx, cy) {
    trailArray.push({ x: cx, y: cy });
    grid[cy][cx] = gridVal;
    if (trailArray.length > TRAIL_LENGTH) {
      const old = trailArray.shift();
      grid[old.y][old.x] = 0;
    }
  }

  function clearComputerTrail() {
    for (let i = 0; i < computerTrail.length; i++) {
      const p = computerTrail[i];
      grid[p.y][p.x] = 0;
    }
    computerTrail = [];
  }

  function resetPlayer() {
    player.x = Math.floor(COLS / 4);
    player.y = Math.floor(ROWS / 2);
    player.dir = "right";
    player.nextDir = "right";
  }

  function resetComputer() {
    computer.x = Math.floor((COLS * 3) / 4);
    computer.y = Math.floor(ROWS / 2);
    computer.dir = "left";
  }

  function drawGrid() {
    ctx.fillStyle = "#050810";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(0, 245, 255, 0.12)";
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(OFFX + c * CELL, OFFY);
      ctx.lineTo(OFFX + c * CELL, OFFY + ROWS * CELL);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(OFFX, OFFY + r * CELL);
      ctx.lineTo(OFFX + COLS * CELL, OFFY + r * CELL);
      ctx.stroke();
    }
  }

  function drawTrails() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = OFFX + c * CELL + 1;
        const y = OFFY + r * CELL + 1;
        const w = CELL - 2;
        const h = CELL - 2;
        if (grid[r][c] === 1) {
          ctx.fillStyle = "#00f5ff";
          ctx.fillRect(x, y, w, h);
          ctx.shadowColor = "#00f5ff";
          ctx.shadowBlur = 8;
          ctx.fillRect(x, y, w, h);
          ctx.shadowBlur = 0;
        } else if (grid[r][c] === 2) {
          ctx.fillStyle = "#ff6600";
          ctx.fillRect(x, y, w, h);
          ctx.shadowColor = "#ff6600";
          ctx.shadowBlur = 8;
          ctx.fillRect(x, y, w, h);
          ctx.shadowBlur = 0;
        }
      }
    }
  }

  function drawPlayer() {
    const x = OFFX + player.x * CELL;
    const y = OFFY + player.y * CELL;
    const pad = 2;
    ctx.fillStyle = "#00f5ff";
    ctx.fillRect(x + pad, y + pad, CELL - pad * 2, CELL - pad * 2);
    ctx.shadowColor = "#00f5ff";
    ctx.shadowBlur = 12;
    ctx.fillRect(x + pad, y + pad, CELL - pad * 2, CELL - pad * 2);
    ctx.shadowBlur = 0;
  }

  function drawComputer() {
    const x = OFFX + computer.x * CELL;
    const y = OFFY + computer.y * CELL;
    const pad = 2;
    ctx.fillStyle = "#ff6600";
    ctx.fillRect(x + pad, y + pad, CELL - pad * 2, CELL - pad * 2);
    ctx.shadowColor = "#ff6600";
    ctx.shadowBlur = 12;
    ctx.fillRect(x + pad, y + pad, CELL - pad * 2, CELL - pad * 2);
    ctx.shadowBlur = 0;
  }

  function outOfBounds(x, y) {
    return x < 0 || x >= COLS || y < 0 || y >= ROWS;
  }

  function isBlocked(x, y) {
    return outOfBounds(x, y) || (grid[y] && grid[y][x] !== 0);
  }

  function chooseComputerDir() {
    const d = DIRS[computer.dir];
    const nx = computer.x + d.x;
    const ny = computer.y + d.y;
    if (!isBlocked(nx, ny)) return;

    const left = TURN_LEFT[computer.dir];
    const right = TURN_RIGHT[computer.dir];
    const dl = DIRS[left];
    const dr = DIRS[right];
    const nxl = computer.x + dl.x;
    const nyl = computer.y + dl.y;
    const nxr = computer.x + dr.x;
    const nyr = computer.y + dr.y;
    const canLeft = !isBlocked(nxl, nyl);
    const canRight = !isBlocked(nxr, nyr);

    if (canLeft && canRight) {
      computer.dir = Math.random() < 0.5 ? left : right;
    } else if (canLeft) {
      computer.dir = left;
    } else if (canRight) {
      computer.dir = right;
    } else {
      computer.dir = TURN_LEFT[computer.dir];
    }
  }

  function tick() {
    const d = DIRS[player.dir];
    const pnx = player.x + d.x;
    const pny = player.y + d.y;
    const playerCrashed = outOfBounds(pnx, pny) || (grid[pny] && grid[pny][pnx] !== 0);

    chooseComputerDir();
    const cd = DIRS[computer.dir];
    const cnx = computer.x + cd.x;
    const cny = computer.y + cd.y;
    const computerCrashed = outOfBounds(cnx, cny) || (grid[cny] && grid[cny][cnx] !== 0);

    if (playerCrashed) {
      lives--;
      livesEl.textContent = lives;
      if (lives <= 0) {
        endGame();
        return;
      }
      initGrid();
      resetPlayer();
      resetComputer();
      return;
    }

    if (computerCrashed) {
      score += 100;
      clearComputerTrail();
      resetComputer();
    } else {
      addTrailSegment(computerTrail, 2, computer.x, computer.y);
      computer.x = cnx;
      computer.y = cny;
    }

    addTrailSegment(playerTrail, 1, player.x, player.y);
    player.x = pnx;
    player.y = pny;
    player.dir = player.nextDir;
    score += 10;
    scoreEl.textContent = score;
  }

  function update() {
    if (gameOver) return;
    tick();
  }

  function render() {
    drawGrid();
    drawTrails();
    drawPlayer();
    drawComputer();
  }

  function loop(now) {
    if (now - lastTick >= TICK_MS) {
      lastTick = now;
      update();
    }
    render();
    if (!gameOver) gameLoop = requestAnimationFrame(loop);
  }

  function startGame() {
    gameOver = false;
    score = 0;
    lives = 3;
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    initGrid();
    resetPlayer();
    resetComputer();
    startScreen.classList.add("hidden");
    gameOverScreen.classList.add("hidden");
    lastTick = 0;
    gameLoop = requestAnimationFrame(loop);
  }

  function endGame() {
    gameOver = true;
    if (gameLoop) cancelAnimationFrame(gameLoop);
    finalScoreEl.textContent = score;
    gameOverScreen.classList.remove("hidden");

    if (score > getHighScore()) {
      if (initialsPrompt) initialsPrompt.classList.remove("hidden");
      if (restartBtn) restartBtn.classList.add("hidden");
      init1.value = "";
      init2.value = "";
      init3.value = "";
      setTimeout(() => init1 && init1.focus(), 100);
    } else {
      if (initialsPrompt) initialsPrompt.classList.add("hidden");
      if (restartBtn) restartBtn.classList.remove("hidden");
    }
  }

  function keyDown(e) {
    const key = e.key;
    if (key === "ArrowUp" && player.dir !== "down") player.nextDir = "up";
    else if (key === "ArrowDown" && player.dir !== "up") player.nextDir = "down";
    else if (key === "ArrowLeft" && player.dir !== "right") player.nextDir = "left";
    else if (key === "ArrowRight" && player.dir !== "left") player.nextDir = "right";
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) e.preventDefault();
  }

  const hsData = getHighScoreData();
  if (highScoreEl) highScoreEl.textContent = hsData.score;
  if (highScoreInitialsEl) highScoreInitialsEl.textContent = hsData.initials;

  setupInitialsInputs();

  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  document.addEventListener("keydown", keyDown);
})();

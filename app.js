/* ══════════════════════════════════════════
   TIC-TAC-TOE PRO  ·  app.js
══════════════════════════════════════════ */

// ─── DOM Elements ─────────────────────────
const boxes          = document.querySelectorAll(".box");
const resetBtn       = document.querySelector("#reset-btn");
const newGameBtn     = document.querySelector("#new-btn");
const msgContainer   = document.querySelector(".msg-container");
const msg            = document.querySelector("#msg");
const winEmoji       = document.querySelector("#win-emoji");
const winSubtitle    = document.querySelector("#win-subtitle");
const themeBtn       = document.querySelector("#theme-btn");
const modeContainer  = document.querySelector("#mode-container");
const gameMain       = document.querySelector("#game-main");
const modeBtns       = document.querySelectorAll(".mode-btn");
const changeModeBtn  = document.querySelector("#change-mode-btn");
const clearScoresBtn = document.querySelector("#clear-scores-btn");
const turnText       = document.querySelector("#turn-text");
const modeBadge      = document.querySelector("#mode-badge");
const scoreX         = document.querySelector("#score-x");
const scoreO         = document.querySelector("#score-o");
const scoreDraw      = document.querySelector("#score-draw");

// ─── Game State ────────────────────────────
let turnO      = true;   // O goes first
let count      = 0;
let gameMode   = "pvp";  // "pvp" | "ai"
let gameActive = true;

// ─── Scores (persisted) ────────────────────
let scores = {
  x:    parseInt(localStorage.getItem("scoreX"))    || 0,
  o:    parseInt(localStorage.getItem("scoreO"))    || 0,
  draw: parseInt(localStorage.getItem("scoreDraw")) || 0,
};

// ─── Win Patterns ──────────────────────────
const WIN_PATTERNS = [
  [0,1,2], [3,4,5], [6,7,8],   // rows
  [0,3,6], [1,4,7], [2,5,8],   // cols
  [0,4,8], [2,4,6],            // diags
];

// ─── Confetti Colours ──────────────────────
const CONFETTI_COLORS = [
  "#FF6B6B","#4ECDC4","#FFE66D",
  "#A855F7","#EC4899","#38BDF8","#FB923C",
];

/* ══════════════════════════════════════════
   AUDIO  (Web Audio API)
══════════════════════════════════════════ */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, dur, type = "sine") {
  const osc  = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.frequency.value = freq;
  osc.type = type;
  gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + dur);
  osc.start(audioCtx.currentTime);
  osc.stop(audioCtx.currentTime + dur);
}

const playClick = () => playTone(700, 0.08);
const playWin   = () => {
  playTone(523, 0.18);
  setTimeout(() => playTone(659, 0.18), 150);
  setTimeout(() => playTone(784, 0.30), 300);
};
const playDraw  = () => {
  playTone(350, 0.20);
  setTimeout(() => playTone(280, 0.30), 150);
};

/* ══════════════════════════════════════════
   THEME
══════════════════════════════════════════ */
// Load saved theme
(function initTheme() {
  const saved = localStorage.getItem("theme") || "dark";
  applyTheme(saved);
})();

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeBtn.textContent = theme === "dark" ? "🌙" : "☀️";
  localStorage.setItem("theme", theme);
}

themeBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
  playClick();
});

/* ══════════════════════════════════════════
   MODE SELECTION
══════════════════════════════════════════ */
modeBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    gameMode = btn.dataset.mode;
    modeContainer.classList.add("hide");
    gameMain.classList.remove("hide");
    modeBadge.textContent = gameMode === "pvp" ? "Player vs Player" : "Player vs AI";
    playClick();
    resetGame();
  });
});

changeModeBtn.addEventListener("click", () => {
  gameMain.classList.add("hide");
  modeContainer.classList.remove("hide");
  msgContainer.classList.add("hide");
  playClick();
  resetGame();
});

/* ══════════════════════════════════════════
   SCORES
══════════════════════════════════════════ */
updateScoreDisplay();

function updateScoreDisplay() {
  scoreX.textContent    = scores.x;
  scoreO.textContent    = scores.o;
  scoreDraw.textContent = scores.draw;
}

function saveScores() {
  localStorage.setItem("scoreX",    scores.x);
  localStorage.setItem("scoreO",    scores.o);
  localStorage.setItem("scoreDraw", scores.draw);
}

clearScoresBtn.addEventListener("click", () => {
  if (!confirm("Clear all scores?")) return;
  scores = { x: 0, o: 0, draw: 0 };
  localStorage.removeItem("scoreX");
  localStorage.removeItem("scoreO");
  localStorage.removeItem("scoreDraw");
  updateScoreDisplay();
  playClick();
});

/* ══════════════════════════════════════════
   GAME LOGIC
══════════════════════════════════════════ */
function updateTurnIndicator() {
  if (gameMode === "ai") {
    turnText.textContent = turnO ? "Your Turn (O)" : "AI Thinking...";
  } else {
    turnText.textContent = `Player ${turnO ? "O" : "X"}'s Turn`;
  }
}

const resetGame = () => {
  turnO = true;
  count = 0;
  gameActive = true;
  enableBoxes();
  msgContainer.classList.add("hide");
  updateTurnIndicator();
};

// Box clicks
boxes.forEach((box, idx) => {
  box.addEventListener("click", () => {
    if (!gameActive || box.disabled) return;
    handleMove(box, idx);
  });
});

function handleMove(box, _idx) {
  const symbol = turnO ? "O" : "X";
  box.innerText = symbol;
  box.classList.add(turnO ? "has-o" : "has-x", "pop");
  box.disabled = true;
  count++;
  playClick();
  turnO = !turnO;

  const won = checkWinner();
  if (!won && count === 9) {
    gameDraw();
  } else if (!won) {
    updateTurnIndicator();
    // AI turn
    if (gameMode === "ai" && !turnO && gameActive) {
      setTimeout(aiMove, 320);
    }
  }
}

// ─── AI (Minimax) ──────────────────────────
function aiMove() {
  if (!gameActive) return;

  let bestScore = -Infinity;
  let bestMove  = -1;

  for (let i = 0; i < 9; i++) {
    if (boxes[i].innerText === "") {
      boxes[i].innerText = "X";
      const s = minimax(0, false);
      boxes[i].innerText = "";
      if (s > bestScore) { bestScore = s; bestMove = i; }
    }
  }

  if (bestMove !== -1) handleMove(boxes[bestMove], bestMove);
}

function minimax(depth, maximizing) {
  const w = winnerSymbol();
  if (w === "X") return 10 - depth;
  if (w === "O") return depth - 10;
  if (isFull())  return 0;

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (boxes[i].innerText === "") {
        boxes[i].innerText = "X";
        best = Math.max(best, minimax(depth + 1, false));
        boxes[i].innerText = "";
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (boxes[i].innerText === "") {
        boxes[i].innerText = "O";
        best = Math.min(best, minimax(depth + 1, true));
        boxes[i].innerText = "";
      }
    }
    return best;
  }
}

function winnerSymbol() {
  for (const [a, b, c] of WIN_PATTERNS) {
    const va = boxes[a].innerText;
    if (va && va === boxes[b].innerText && va === boxes[c].innerText) return va;
  }
  return null;
}

function isFull() {
  return Array.from(boxes).every(b => b.innerText !== "");
}

// ─── End-of-game helpers ───────────────────
const enableBoxes = () => {
  boxes.forEach(b => {
    b.disabled  = false;
    b.innerText = "";
    b.className = "box";
  });
};

const disableBoxes = () => boxes.forEach(b => b.disabled = true);

const gameDraw = () => {
  gameActive = false;
  winEmoji.textContent   = "🤝";
  msg.innerText          = "It's a Draw!";
  winSubtitle.textContent = "Great battle — try again!";
  msgContainer.classList.remove("hide");
  disableBoxes();
  playDraw();
  scores.draw++;
  saveScores();
  updateScoreDisplay();
};

const checkWinner = () => {
  for (const [a, b, c] of WIN_PATTERNS) {
    const v = boxes[a].innerText;
    if (v && v === boxes[b].innerText && v === boxes[c].innerText) {
      boxes[a].classList.add("win");
      boxes[b].classList.add("win");
      boxes[c].classList.add("win");
      showWinner(v);
      return true;
    }
  }
  return false;
};

const showWinner = (winner) => {
  gameActive = false;
  const isAI = gameMode === "ai" && winner === "X";

  winEmoji.textContent    = isAI ? "🤖" : "🏆";
  msg.innerText           = `${isAI ? "AI" : "Player " + winner} Wins!`;
  winSubtitle.textContent = isAI ? "The AI is unbeatable!" : "Brilliant move! 🎊";

  msgContainer.classList.remove("hide");
  disableBoxes();
  playWin();
  createConfetti();

  if (winner === "X") scores.x++;
  else                scores.o++;
  saveScores();
  updateScoreDisplay();
};

/* ══════════════════════════════════════════
   CONFETTI
══════════════════════════════════════════ */
function createConfetti() {
  const container = document.getElementById("confetti");
  const shapes    = ["square", "circle", "rect"];

  for (let i = 0; i < 130; i++) {
    setTimeout(() => {
      const el    = document.createElement("div");
      el.classList.add("confetti");

      const size  = Math.random() * 10 + 6;
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];

      el.style.cssText = `
        left: ${Math.random() * 100}%;
        width: ${shape === "rect" ? size * 2 : size}px;
        height: ${size}px;
        background: ${color};
        border-radius: ${shape === "circle" ? "50%" : shape === "rect" ? "2px" : "3px"};
        animation-duration: ${(Math.random() * 2 + 2.5).toFixed(2)}s;
        animation-delay: ${(Math.random() * 0.8).toFixed(2)}s;
        opacity: ${(Math.random() * 0.35 + 0.65).toFixed(2)};
      `;

      container.appendChild(el);
      setTimeout(() => el.remove(), 5000);
    }, i * 18);
  }
}

/* ══════════════════════════════════════════
   BUTTON LISTENERS
══════════════════════════════════════════ */
newGameBtn.addEventListener("click", resetGame);
resetBtn.addEventListener("click", resetGame);

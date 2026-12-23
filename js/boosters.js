// Three unlockable side booster games (unlocked once today's main 3 games are completed).
// Each booster returns a stop() function for clean teardown and calls onComplete(result).

(() => {
  "use strict";
  window.MBA = window.MBA || {};

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ─── Booster 1: Reaction Reflex (8 valid taps) ───
function runReactionBooster({ host, setTimer, sfx, onComplete }) {
  const TOTAL_ROUNDS = 8;
  const startedAt = performance.now();
  let round = 0;
  let falseStarts = 0;
  let times = [];
  let state = "waiting"; // 'waiting' | 'ready' | 'feedback' | 'done'
  let readyAt = 0;
  let timerId = null;
  let stopped = false;

  host.innerHTML = `
    <div class="game-hud">
      <div class="hud-primary">
        <span class="hud-caption">ROUND</span>
        <span class="hud-streak" id="rxRound">1 / ${TOTAL_ROUNDS}</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">AVG</span>
        <span class="hud-value" id="rxAvg">—</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">FALSE</span>
        <span class="hud-value" id="rxFalse">0</span>
      </div>
    </div>
    <button type="button" class="reaction-pad is-waiting" id="rxPad" aria-label="Reaction pad">
      <span class="reaction-main" id="rxMain">Wait for green…</span>
      <span class="reaction-sub" id="rxSub">Tap anywhere on the pad or press Space</span>
    </button>
    <p class="game-tip">Press <kbd>Space</kbd> or click when the pad turns green</p>
  `;

  const pad = host.querySelector("#rxPad");
  const mainText = host.querySelector("#rxMain");
  const subText = host.querySelector("#rxSub");
  const roundEl = host.querySelector("#rxRound");
  const avgEl = host.querySelector("#rxAvg");
  const falseEl = host.querySelector("#rxFalse");

  function setPad(cls, main, sub) {
    pad.className = `reaction-pad ${cls}`;
    mainText.textContent = main;
    subText.textContent = sub;
  }

  function scheduleRound() {
    if (stopped) return;
    state = "waiting";
    roundEl.textContent = `${round + 1} / ${TOTAL_ROUNDS}`;
    setTimer(`${round + 1}/${TOTAL_ROUNDS}`, "round");
    setPad("is-waiting", "Wait for green…", "Hold steady");
    const delay = randInt(1100, 3200);
    timerId = setTimeout(() => {
      if (stopped) return;
      state = "ready";
      readyAt = performance.now();
      setPad("is-ready", "TAP NOW!", "Click or press Space");
    }, delay);
  }

  function trigger() {
    if (stopped || state === "done" || state === "feedback") return;

    if (state === "waiting") {
      clearTimeout(timerId);
      falseStarts += 1;
      falseEl.textContent = String(falseStarts);
      sfx.wrong();
      state = "feedback";
      setPad("is-early", "Too early!", "Resetting round…");
      timerId = setTimeout(scheduleRound, 800);
      return;
    }

    if (state === "ready") {
      const rt = Math.round(performance.now() - readyAt);
      times.push(rt);
      round += 1;
      sfx.tick();
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      avgEl.textContent = `${avg}ms`;

      if (round >= TOTAL_ROUNDS) {
        state = "done";
        const best = Math.min(...times);
        const accuracy = Math.round((TOTAL_ROUNDS / (TOTAL_ROUNDS + falseStarts)) * 100);
        cleanup();
        onComplete({
          gameId: "reaction",
          title: "Reaction Reflex",
          primaryLabel: `${avg}ms avg`,
          secondaryLabel: `Best ${best}ms · ${falseStarts} false start${falseStarts === 1 ? "" : "s"}`,
          primaryScore: avg,
          secondaryMetric: falseStarts,
          accuracy,
          durationMs: Math.round(performance.now() - startedAt),
        });
        return;
      }

      state = "feedback";
      setPad("is-feedback", `${rt}ms`, `Next round coming up`);
      timerId = setTimeout(scheduleRound, 650);
    }
  }

  const onKey = (e) => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      trigger();
    }
  };
  const onPointer = (e) => {
    e.preventDefault();
    trigger();
  };

  pad.addEventListener("pointerdown", onPointer);
  window.addEventListener("keydown", onKey);
  scheduleRound();

  function cleanup() {
    stopped = true;
    clearTimeout(timerId);
    pad.removeEventListener("pointerdown", onPointer);
    window.removeEventListener("keydown", onKey);
  }
  return cleanup;
}

// ─── Booster 2: Chimp Memory (4×4 spatial span, 3 strikes) ───
function runChimpBooster({ host, setTimer, sfx, onComplete }) {
  const MAX_STRIKES = 3;
  const startedAt = performance.now();
  let level = 4; // number of tiles
  let maxCleared = 0;
  let roundsCleared = 0;
  let strikes = 0;
  let totalTaps = 0;
  let correctTaps = 0;
  let nextNum = 1;
  let masked = false;
  let stopped = false;
  let timerId = null;

  host.innerHTML = `
    <div class="game-hud">
      <div class="hud-primary">
        <span class="hud-caption">LEVEL</span>
        <span class="hud-streak" id="chLevel">4</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">BEST SPAN</span>
        <span class="hud-value" id="chBest">—</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">STRIKES</span>
        <span class="hud-value" id="chStrikes">0 / ${MAX_STRIKES}</span>
      </div>
    </div>
    <div class="chimp-grid" id="chGrid" role="grid" aria-label="Chimp memory grid"></div>
    <p class="game-tip">Tap <strong>1</strong> to hide the rest, then recall the order</p>
  `;

  const grid = host.querySelector("#chGrid");
  const levelEl = host.querySelector("#chLevel");
  const bestEl = host.querySelector("#chBest");
  const strikesEl = host.querySelector("#chStrikes");

  function getGridCols(numTiles) {
    if (numTiles <= 12) return 4;
    if (numTiles <= 20) return 5;
    if (numTiles <= 28) return 6;
    return Math.ceil(Math.sqrt(Math.ceil(numTiles * 1.25)));
  }

  function renderBoard() {
    if (stopped) return;
    nextNum = 1;
    masked = false;
    levelEl.textContent = String(level);
    setTimer(`Lvl ${level}`, `${MAX_STRIKES - strikes} left`);
    const cols = getGridCols(level);
    const totalCells = cols * cols;
    grid.style.setProperty("--chimp-cols", String(cols));
    grid.dataset.cols = String(cols);

    const cells = shuffle(Array.from({ length: totalCells }, (_, i) => i));
    const placed = new Map();
    for (let n = 1; n <= level; n++) {
      placed.set(cells[n - 1], n);
    }

    grid.innerHTML = "";
    for (let idx = 0; idx < totalCells; idx++) {
      const val = placed.get(idx);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = val ? "chimp-tile has-num" : "chimp-tile is-empty";
      if (val) {
        btn.dataset.num = String(val);
        btn.textContent = String(val);
        btn.addEventListener("pointerdown", onTilePress);
      } else {
        btn.disabled = true;
      }
      grid.appendChild(btn);
    }
  }

  function finish() {
    if (stopped) return;
    cleanup();
    const acc = totalTaps > 0 ? Math.round((correctTaps / totalTaps) * 100) : 0;
    onComplete({
      gameId: "chimp",
      title: "Chimp Memory",
      primaryLabel: maxCleared > 0 ? `Span ${maxCleared}` : `Level ${level}`,
      secondaryLabel: `${roundsCleared} rounds cleared · ${acc}% taps accurate`,
      primaryScore: maxCleared,
      secondaryMetric: roundsCleared,
      accuracy: acc,
      durationMs: Math.round(performance.now() - startedAt),
    });
  }

  function onTilePress(e) {
    if (stopped) return;
    e.preventDefault();
    const btn = e.currentTarget;
    if (btn.classList.contains("is-cleared")) return;
    const val = Number(btn.dataset.num);
    totalTaps += 1;

    if (val === nextNum) {
      correctTaps += 1;
      sfx.tick();
      btn.classList.add("is-cleared");
      btn.textContent = "";

      if (val === 1 && !masked) {
        masked = true;
        grid.querySelectorAll(".chimp-tile.has-num:not(.is-cleared)").forEach((t) => {
          t.classList.add("is-masked");
        });
      }

      if (nextNum === level) {
        maxCleared = Math.max(maxCleared, level);
        roundsCleared += 1;
        bestEl.textContent = String(maxCleared);
        level += 1;
        timerId = setTimeout(renderBoard, 360);
      } else {
        nextNum += 1;
      }
    } else {
      sfx.wrong();
      strikes += 1;
      strikesEl.textContent = `${strikes} / ${MAX_STRIKES}`;
      // Reveal briefly on miss
      grid.querySelectorAll(".chimp-tile.is-masked").forEach((t) => {
        t.classList.remove("is-masked");
      });
      btn.classList.add("is-miss");

      if (strikes >= MAX_STRIKES) {
        timerId = setTimeout(finish, 450);
      } else {
        timerId = setTimeout(renderBoard, 620);
      }
    }
  }

  renderBoard();

  function cleanup() {
    stopped = true;
    clearTimeout(timerId);
  }
  return cleanup;
}

// ─── Booster 3: N-Back Focus (2-Back letters, 24 trials) ───
function runNBackBooster({ host, setTimer, sfx, onComplete }) {
  const N = 2;
  const TOTAL_TRIALS = 24;
  const TRIAL_MS = 2100;
  const LETTERS = ["A", "B", "C", "D", "H", "K", "L", "M", "T"];
  const startedAt = performance.now();

  // Build deterministic 2-back sequence with ~35% targets after index 1
  const sequence = [];
  for (let i = 0; i < TOTAL_TRIALS; i++) {
    if (i >= N && Math.random() < 0.36) {
      sequence.push(sequence[i - N]);
    } else {
      const pool = i >= N ? LETTERS.filter((l) => l !== sequence[i - N]) : LETTERS;
      sequence.push(pool[randInt(0, pool.length - 1)]);
    }
  }

  let idx = -1;
  let responded = false;
  let hits = 0;
  let correctRejects = 0;
  let misses = 0;
  let falseAlarms = 0;
  let stopped = false;
  let trialTimer = null;

  host.innerHTML = `
    <div class="game-hud">
      <div class="hud-primary">
        <span class="hud-caption">TRIAL</span>
        <span class="hud-streak" id="nbTrial">0 / ${TOTAL_TRIALS}</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">HITS</span>
        <span class="hud-value" id="nbHits">0</span>
      </div>
      <div class="hud-secondary">
        <span class="hud-caption">ERRORS</span>
        <span class="hud-value" id="nbErrors">0</span>
      </div>
    </div>
    <div class="nback-card" id="nbCard">
      <span class="stroop-cue">2-BACK · SAME AS 2 STEPS AGO?</span>
      <div class="nback-letter" id="nbLetter">•</div>
    </div>
    <button type="button" class="nback-btn" id="nbMatchBtn">
      <span class="keycap">Space</span>
      MATCH
    </button>
    <p class="game-tip">Press <kbd>Space</kbd> or click MATCH only when the letter matches 2 back</p>
  `;

  const card = host.querySelector("#nbCard");
  const letterEl = host.querySelector("#nbLetter");
  const trialEl = host.querySelector("#nbTrial");
  const hitsEl = host.querySelector("#nbHits");
  const errEl = host.querySelector("#nbErrors");
  const matchBtn = host.querySelector("#nbMatchBtn");

  function scoreUnansweredCurrent() {
    if (idx < N || responded) return;
    const isTarget = sequence[idx] === sequence[idx - N];
    if (isTarget) {
      misses += 1;
      errEl.textContent = String(misses + falseAlarms);
    } else {
      correctRejects += 1;
    }
  }

  function nextTrial() {
    if (stopped) return;
    if (idx >= 0) scoreUnansweredCurrent();

    idx += 1;
    if (idx >= TOTAL_TRIALS) {
      finish();
      return;
    }

    responded = false;
    card.className = "nback-card";
    letterEl.classList.remove("is-pop-letter");
    void letterEl.offsetWidth;
    letterEl.textContent = sequence[idx];
    letterEl.classList.add("is-pop-letter");

    const remainingSec = Math.ceil(((TOTAL_TRIALS - idx) * TRIAL_MS) / 1000);
    setTimer(`0:${String(remainingSec).padStart(2, "0")}`, "left");
    trialEl.textContent = `${idx + 1} / ${TOTAL_TRIALS}`;
    matchBtn.disabled = idx < N;

    trialTimer = setTimeout(nextTrial, TRIAL_MS);
  }

  function pressMatch() {
    if (stopped || idx < N || responded) return;
    responded = true;
    const isTarget = sequence[idx] === sequence[idx - N];
    if (isTarget) {
      hits += 1;
      hitsEl.textContent = String(hits);
      sfx.tick();
      card.classList.add("is-correct");
    } else {
      falseAlarms += 1;
      errEl.textContent = String(misses + falseAlarms);
      sfx.wrong();
      card.classList.add("is-wrong");
    }
  }

  function finish() {
    if (stopped) return;
    cleanup();
    const scorable = TOTAL_TRIALS - N;
    const acc = Math.round(((hits + correctRejects) / scorable) * 100);
    onComplete({
      gameId: "nback",
      title: "N-Back Focus",
      primaryLabel: `${acc}% accuracy`,
      secondaryLabel: `${hits} hits · ${misses} missed · ${falseAlarms} false`,
      primaryScore: acc,
      secondaryMetric: hits,
      accuracy: acc,
      durationMs: Math.round(performance.now() - startedAt),
    });
  }

  const onKey = (e) => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      pressMatch();
    }
  };
  const onBtn = (e) => {
    e.preventDefault();
    pressMatch();
  };

  matchBtn.addEventListener("pointerdown", onBtn);
  window.addEventListener("keydown", onKey);
  nextTrial();

  function cleanup() {
    stopped = true;
    clearTimeout(trialTimer);
    matchBtn.removeEventListener("pointerdown", onBtn);
    window.removeEventListener("keydown", onKey);
  }
  return cleanup;
}

  window.MBA.boosters = { runReactionBooster, runChimpBooster, runNBackBooster };
})();

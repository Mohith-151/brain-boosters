(() => {
  "use strict";

  const { api } = window.MBA;
  const { StroopVoiceEngine, isSpeechSupported } = window.MBA.voice;
  const { renderLineChart, buildLabels } = window.MBA.charts;
  const { runReactionBooster, runChimpBooster, runNBackBooster } = window.MBA.boosters;

// ─── Constants ───
const TRANSITION_MS = 2000;
const SCHULTE_MAX_MS = 180_000;
const MATH_DURATION_MS = 90_000;
const STROOP_DURATION_MS = 60_000;

const STROOP_COLORS = [
  { id: "red", label: "RED", key: "1", hex: "#DC2626" },
  { id: "blue", label: "BLUE", key: "2", hex: "#2563EB" },
  { id: "green", label: "GREEN", key: "3", hex: "#16A34A" },
  { id: "yellow", label: "YELLOW", key: "4", hex: "#C28400" },
];

const $ = (id) => document.getElementById(id);

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}

function formatElapsedClock(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, "0")}`;
}

function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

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

function popEl(el) {
  el.classList.remove("is-pop");
  void el.offsetWidth;
  el.classList.add("is-pop");
  setTimeout(() => el.classList.remove("is-pop"), 150);
}

// ─── DOM References ───
const dom = {
  brandHomeBtn: $("brandHomeBtn"),
  phaseLabel: $("phaseLabel"),
  phaseDots: Array.from(document.querySelectorAll(".phase-dot")),
  globalTimer: $("globalTimer"),
  globalTimerSub: $("globalTimerSub"),
  topbarStreak: $("topbarStreak"),

  stages: {
    auth: $("stage-auth"),
    home: $("stage-home"),
    transition: $("stage-transition"),
    schulte: $("stage-schulte"),
    math: $("stage-math"),
    stroop: $("stage-stroop"),
    end: $("stage-end"),
    booster: $("stage-booster"),
    boosterEnd: $("stage-booster-end"),
    graphs: $("stage-graphs"),
    settings: $("stage-settings"),
  },

  googleSignInBtn: $("googleSignInBtn"),
  googleSignInLabel: $("googleSignInLabel"),
  authErrorMsg: $("authErrorMsg"),
  accountSummary: $("accountSummary"),
  signOutBtn: $("signOutBtn"),

  todayDateLabel: $("todayDateLabel"),
  homeStreakNumber: $("homeStreakNumber"),
  homeStreakNote: $("homeStreakNote"),
  startWarmupBtn: $("startWarmupBtn"),
  startBtnSub: $("startBtnSub"),
  openSettingsBtn: $("openSettingsBtn"),
  openGraphsBtn: $("openGraphsBtn"),
  homeStroopTag: $("homeStroopTag"),
  boostersLockedHint: $("boostersLockedHint"),
  boostersSection: $("boostersSection"),
  boosterCards: Array.from(document.querySelectorAll(".booster-card")),
  boosterCountReaction: $("boosterCountReaction"),
  boosterCountChimp: $("boosterCountChimp"),
  boosterCountNback: $("boosterCountNback"),

  transDoneLabel: $("transDoneLabel"),
  transMetric: $("transMetric"),
  transSub: $("transSub"),
  transNextLabel: $("transNextLabel"),
  transBarFill: $("transBarFill"),
  transHint: $("transHint"),

  schulteTarget: $("schulteTarget"),
  schulteProgress: $("schulteProgress"),
  schulteBest: $("schulteBest"),
  schulteTimeRail: $("schulteTimeRail"),
  schulteGrid: $("schulteGrid"),

  mathStreak: $("mathStreak"),
  mathSolved: $("mathSolved"),
  mathBest: $("mathBest"),
  mathCard: $("mathCard"),
  mathTimeRail: $("mathTimeRail"),
  mathOperandA: $("mathOperandA"),
  mathOp: $("mathOp"),
  mathOperandB: $("mathOperandB"),
  mathInputSlot: $("mathInputSlot"),
  mathFeedback: $("mathFeedback"),
  mathKeypad: $("mathKeypad"),

  stroopScore: $("stroopScore"),
  stroopHandAcc: $("stroopHandAcc"),
  stroopVoiceAcc: $("stroopVoiceAcc"),
  stroopCard: $("stroopCard"),
  stroopTimeRail: $("stroopTimeRail"),
  stroopCue: $("stroopCue"),
  stroopWord: $("stroopWord"),
  handChannelPill: $("handChannelPill"),
  handChannelState: $("handChannelState"),
  voiceChannelPill: $("voiceChannelPill"),
  voiceChannelState: $("voiceChannelState"),
  voiceHeardLine: $("voiceHeardLine"),
  graceRailWrap: $("graceRailWrap"),
  graceRailFill: $("graceRailFill"),
  stroopChoices: $("stroopChoices"),
  stroopButtons: Array.from(document.querySelectorAll(".stroop-btn")),
  stroopTip: $("stroopTip"),

  endRunEyebrow: $("endRunEyebrow"),
  endStreakNum: $("endStreakNum"),
  endStreakDelta: $("endStreakDelta"),
  endSchulteBadge: $("endSchulteBadge"),
  endSchulteMain: $("endSchulteMain"),
  endSchulteSub: $("endSchulteSub"),
  endMathBadge: $("endMathBadge"),
  endMathMain: $("endMathMain"),
  endMathSub: $("endMathSub"),
  endStroopBadge: $("endStroopBadge"),
  endStroopMain: $("endStroopMain"),
  endStroopSub: $("endStroopSub"),
  endHomeBtn: $("endHomeBtn"),
  endGraphsBtn: $("endGraphsBtn"),
  endAgainBtn: $("endAgainBtn"),

  boosterHost: $("boosterHost"),
  boosterExitBtn: $("boosterExitBtn"),
  boosterEndEyebrow: $("boosterEndEyebrow"),
  boosterEndMetric: $("boosterEndMetric"),
  boosterEndSub: $("boosterEndSub"),
  boosterEndHomeBtn: $("boosterEndHomeBtn"),
  boosterEndAgainBtn: $("boosterEndAgainBtn"),
  boosterEndGraphBtn: $("boosterEndGraphBtn"),

  graphsBackBtn: $("graphsBackBtn"),
  scopeTabs: Array.from(document.querySelectorAll(".scope-tab")),
  graphScopeNote: $("graphScopeNote"),
  graphGamePills: Array.from(document.querySelectorAll(".game-pill")),
  chartCardTitle: $("chartCardTitle"),
  chartCardSub: $("chartCardSub"),
  kpiLatest: $("kpiLatest"),
  kpiBest: $("kpiBest"),
  kpiAvg: $("kpiAvg"),
  kpiCount: $("kpiCount"),
  chartMount: $("chartMount"),
  chartTooltip: $("chartTooltip"),

  settingsBackBtn: $("settingsBackBtn"),
  settingStroopMode: $("settingStroopMode"),
  settingVoiceGrace: $("settingVoiceGrace"),
  testMicBtn: $("testMicBtn"),
  micTestStatus: $("micTestStatus"),
  settingSoundToggle: $("settingSoundToggle"),
  dataActionMsg: $("dataActionMsg"),
  exportDataBtn: $("exportDataBtn"),
  resetDataBtn: $("resetDataBtn"),
};

// ─── Audio Cues ───
let audioCtx = null;
function ensureAudio() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    audioCtx = new Ctx();
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(freq, dur, peak = 0.045, type = "sine", delay = 0) {
  if (!appState.settings.soundEnabled) return;
  try {
    const ctx = ensureAudio();
    if (!ctx || ctx.state === "suspended") return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // ignore
  }
}

const sfx = {
  tick: () => playTone(580, 0.055, 0.032, "triangle"),
  wrong: () => playTone(190, 0.12, 0.045, "sine"),
  stageDone: () => {
    playTone(523.25, 0.2, 0.042, "sine", 0);
    playTone(659.25, 0.26, 0.042, "sine", 0.09);
  },
};

["pointerdown", "keydown"].forEach((evt) => {
  window.addEventListener(
    evt,
    () => {
      const ctx = ensureAudio();
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    },
    { passive: true }
  );
});

// ─── Global App State ───
let appState = {
  today: "",
  meta: { streak: 0, lastDate: null, totalSessions: 0, lastPrunedCount: 0 },
  streakWasReset: false,
  completedToday: false,
  unlockedBoosters: false,
  todayMainCount: 0,
  todayBoosterCounts: { reaction: 0, chimp: 0, nback: 0 },
  best: {
    schulteTimeMs: null,
    schulteFound: 0,
    mathScore: 0,
    mathBestStreak: 0,
    stroopScore: 0,
    boosters: { reaction: null, chimp: null, nback: null },
  },
  settings: {
    stroopMode: "dual", // 'dual' | 'hand' | 'voice'
    voiceGraceMs: 1800,
    soundEnabled: true,
  },
  dbStats: { dbPath: "data/brain-warmup.db", dailyMainRecords: 0, dailyBoosterRecords: 0, todayRunsTotal: 0 },
};

let activeStage = "auth";
let isSignedIn = false;
let rafId = null;
let pendingTimeouts = new Set();
let boosterCleanup = null;
let lastBoosterId = "reaction";
let graphScope = "daily";
let graphGame = "schulte";
let cachedGraphs = null;
let session = createEmptySession();
let activeVoice = null;
let micTester = null;
let resetArmed = false;

function createEmptySession() {
  return {
    schulte: { found: 0, elapsedMs: 0, completed: false, nextTarget: 1 },
    math: { solved: 0, attempts: 0, streak: 0, bestStreak: 0, current: null, lastKey: "", entry: "", locked: false },
    stroop: {
      modeUsed: "dual",
      effectiveMode: "dual",
      trials: 0,
      handCorrect: 0,
      handAttempts: 0,
      handRtSum: 0,
      voiceCorrect: 0,
      voiceAttempts: 0,
      voiceRtSum: 0,
      syncedCorrect: 0,
      streak: 0,
      bestStreak: 0,
      lastKey: "",
      current: null,
      trialShownAt: 0,
      handDone: false,
      handHit: false,
      voiceDone: false,
      voiceHit: false,
      advancing: false,
      graceTimerId: null,
      graceStartedAt: 0,
      graceDurationMs: 0,
    },
  };
}

function schedule(fn, ms) {
  const id = window.setTimeout(() => {
    pendingTimeouts.delete(id);
    fn();
  }, ms);
  pendingTimeouts.add(id);
  return id;
}

function stopAllActivity() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  for (const id of pendingTimeouts) clearTimeout(id);
  pendingTimeouts.clear();
  clearTimeout(session.stroop.graceTimerId);
  if (activeVoice) {
    activeVoice.stop();
    activeVoice = null;
  }
  if (micTester) {
    micTester.stop();
    micTester = null;
  }
  if (boosterCleanup) {
    boosterCleanup();
    boosterCleanup = null;
  }
}

function setTimer(val, sub = "", urgent = false) {
  dom.globalTimer.textContent = val;
  dom.globalTimerSub.textContent = sub;
  dom.globalTimer.classList.toggle("is-urgent", urgent);
}

function setStage(name) {
  activeStage = name;
  Object.entries(dom.stages).forEach(([k, el]) => el.classList.toggle("is-active", k === name));
  updateTopbar();
}

function updateTopbar() {
  dom.topbarStreak.textContent = String(appState.meta.streak || 0);
  const labels = {
    auth: "Sign in",
    home: "Morning",
    transition: "Up next",
    schulte: "1 · Schulte",
    math: "2 · Math",
    stroop: "3 · Stroop",
    end: "Summary",
    booster: "Booster",
    boosterEnd: "Booster",
    graphs: "Graphs",
    settings: "Settings",
  };
  dom.phaseLabel.textContent = labels[activeStage] || "Morning";
  const order = ["schulte", "math", "stroop"];
  const activeIdx = activeStage === "end" ? order.length : order.indexOf(activeStage);
  dom.phaseDots.forEach((dot) => {
    const idx = order.indexOf(dot.dataset.phase);
    dot.classList.toggle("is-active", idx === activeIdx);
    dot.classList.toggle("is-done", activeIdx > idx);
  });
}

function applyBootstrap(data) {
  appState = data;
  renderHome();
  renderSettings();
}

function renderHome() {
  const now = new Date();
  dom.todayDateLabel.textContent = now
    .toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
    .toUpperCase();
  dom.homeStreakNumber.textContent = String(appState.meta.streak || 0);
  dom.topbarStreak.textContent = String(appState.meta.streak || 0);

  if (appState.streakWasReset) {
    dom.homeStreakNote.textContent = "Missed a day — start a fresh streak today.";
  } else if (appState.todayMainCount > 0) {
    const n = appState.todayMainCount;
    dom.homeStreakNote.textContent = `Today logged · ${n} main run${n === 1 ? "" : "s"} played today`;
  } else if (appState.meta.streak > 0) {
    dom.homeStreakNote.textContent = `Complete the 3 games to hit day ${appState.meta.streak + 1}.`;
  } else {
    dom.homeStreakNote.textContent = "Ready when you are · 3 quick games.";
  }

  dom.startBtnSub.textContent = appState.todayMainCount > 0 ? `Run #${appState.todayMainCount + 1}` : "3 games";
  const modeLabels = { dual: "Dual", hand: "Hand", voice: "Voice" };
  dom.homeStroopTag.textContent = modeLabels[appState.settings.stroopMode] || "Dual";

  // Side boosters ONLY shown once today's main 3 games are completed once
  const unlocked = Boolean(appState.unlockedBoosters);
  dom.boostersSection.hidden = !unlocked;
  dom.boostersLockedHint.hidden = unlocked;

  if (unlocked) {
    const c = appState.todayBoosterCounts || {};
    dom.boosterCountReaction.textContent = `${c.reaction || 0} today`;
    dom.boosterCountChimp.textContent = `${c.chimp || 0} today`;
    dom.boosterCountNback.textContent = `${c.nback || 0} today`;
  }
}

function goHome() {
  if (api.isAuthRequired() && !isSignedIn) {
    stopAllActivity();
    setStage("auth");
    setTimer("Sign in", "");
    return;
  }
  stopAllActivity();
  setStage("home");
  setTimer("Ready", "");
  renderHome();
  api.bootstrap().then(applyBootstrap).catch(() => {});
}

// ─── Transition Interstitial ───
function runTransition({ doneLabel, metric, sub, nextLabel, hint, timerText, timerSub, onDone }) {
  stopAllActivity();
  setStage("transition");
  sfx.stageDone();

  dom.transDoneLabel.textContent = doneLabel;
  dom.transMetric.textContent = metric;
  dom.transSub.textContent = sub;
  dom.transNextLabel.textContent = nextLabel;
  dom.transHint.textContent = hint;
  dom.transBarFill.style.transform = "scaleX(1)";
  setTimer(timerText, timerSub, false);

  const startedAt = performance.now();
  function frame(ts) {
    if (activeStage !== "transition") return;
    const elapsed = ts - startedAt;
    dom.transBarFill.style.transform = `scaleX(${Math.max(0, 1 - elapsed / TRANSITION_MS)})`;
    if (elapsed >= TRANSITION_MS) {
      onDone();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
}

// ─── Game 1: Schulte Table 5×5 ───
function startWarmup() {
  session = createEmptySession();
  startSchulte();
}

function startSchulte() {
  stopAllActivity();
  session.schulte = { found: 0, elapsedMs: 0, completed: false, nextTarget: 1 };
  setStage("schulte");

  dom.schulteTarget.textContent = "1";
  dom.schulteProgress.textContent = "0 / 25";
  dom.schulteBest.textContent = appState.best.schulteTimeMs
    ? formatSeconds(appState.best.schulteTimeMs)
    : "—";
  dom.schulteTimeRail.style.width = "0%";

  const nums = shuffle(Array.from({ length: 25 }, (_, i) => i + 1));
  const frag = document.createDocumentFragment();
  for (const n of nums) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "schulte-tile";
    btn.textContent = String(n);
    btn.dataset.value = String(n);
    btn.setAttribute("role", "gridcell");
    btn.addEventListener("pointerdown", onSchultePress);
    frag.appendChild(btn);
  }
  dom.schulteGrid.innerHTML = "";
  dom.schulteGrid.appendChild(frag);

  const startedAt = performance.now();
  function frame(ts) {
    if (activeStage !== "schulte") return;
    const elapsed = ts - startedAt;
    session.schulte.elapsedMs = Math.min(elapsed, SCHULTE_MAX_MS);
    setTimer(formatElapsedClock(session.schulte.elapsedMs), "/ 3:00", SCHULTE_MAX_MS - elapsed <= 15_000);
    dom.schulteTimeRail.style.width = `${Math.min(100, (elapsed / SCHULTE_MAX_MS) * 100)}%`;
    if (elapsed >= SCHULTE_MAX_MS) {
      finishSchulte(false);
      return;
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
}

function onSchultePress(e) {
  if (activeStage !== "schulte") return;
  e.preventDefault();
  const tile = e.currentTarget;
  const val = Number(tile.dataset.value);
  const st = session.schulte;

  if (val === st.nextTarget) {
    sfx.tick();
    st.found += 1;
    st.nextTarget += 1;
    tile.classList.add("is-found", "is-hit");
    schedule(() => tile.classList.remove("is-hit"), 180);
    dom.schulteProgress.textContent = `${st.found} / 25`;
    if (st.found === 25) {
      dom.schulteTarget.textContent = "✓";
      finishSchulte(true);
    } else {
      dom.schulteTarget.textContent = String(st.nextTarget);
      popEl(dom.schulteTarget);
    }
  } else if (val > st.nextTarget) {
    sfx.wrong();
    tile.classList.remove("is-wrong");
    void tile.offsetWidth;
    tile.classList.add("is-wrong");
    schedule(() => tile.classList.remove("is-wrong"), 230);
  }
}

function finishSchulte(completed) {
  const st = session.schulte;
  st.completed = completed;
  const metric = completed ? formatSeconds(st.elapsedMs) : `${st.found} / 25`;
  const best = appState.best.schulteTimeMs;
  const sub = completed
    ? best === null || st.elapsedMs < best
      ? "New personal best!"
      : `Best: ${formatSeconds(best)}`
    : "Time cap reached";

  runTransition({
    doneLabel: "SCHULTE COMPLETE",
    metric,
    sub,
    nextLabel: "Next: Math Sprint · 90s",
    hint: "Hands on number keys · auto-advances as you type",
    timerText: "1:30",
    timerSub: "up next",
    onDone: startMath,
  });
}

// ─── Game 2: Math Sprint 90s ───
function generateMathProblem(lastKey) {
  let a, b, op, answer, key;
  for (let i = 0; i < 20; i++) {
    const roll = Math.random();
    if (roll < 0.4) {
      op = "+";
      a = randInt(2, 19);
      b = randInt(2, 15);
      answer = a + b;
    } else if (roll < 0.78) {
      op = "−";
      a = randInt(5, 25);
      b = randInt(2, a - 2);
      answer = a - b;
    } else {
      op = "×";
      a = randInt(2, 9);
      b = randInt(2, 9);
      answer = a * b;
    }
    key = `${a}${op}${b}`;
    if (key !== lastKey) break;
  }
  return { a, b, op, answer, key };
}

function showNextMathProblem() {
  const st = session.math;
  const p = generateMathProblem(st.lastKey);
  st.current = p;
  st.lastKey = p.key;
  st.entry = "";
  st.locked = false;
  dom.mathOperandA.textContent = String(p.a);
  dom.mathOp.textContent = p.op;
  dom.mathOperandB.textContent = String(p.b);
  dom.mathInputSlot.textContent = "";
  dom.mathFeedback.textContent = "";
  dom.mathCard.classList.remove("is-correct", "is-wrong");
}

function startMath() {
  stopAllActivity();
  session.math = { solved: 0, attempts: 0, streak: 0, bestStreak: 0, current: null, lastKey: "", entry: "", locked: false };
  setStage("math");
  dom.mathStreak.textContent = "0";
  dom.mathSolved.textContent = "0";
  dom.mathBest.textContent = appState.best.mathScore > 0 ? String(appState.best.mathScore) : "—";
  dom.mathTimeRail.style.width = "0%";
  showNextMathProblem();

  const startedAt = performance.now();
  function frame(ts) {
    if (activeStage !== "math") return;
    const elapsed = ts - startedAt;
    const remaining = Math.max(0, MATH_DURATION_MS - elapsed);
    setTimer(formatClock(remaining), "left", remaining <= 10_000);
    dom.mathTimeRail.style.width = `${Math.min(100, (elapsed / MATH_DURATION_MS) * 100)}%`;
    if (elapsed >= MATH_DURATION_MS) {
      finishMath();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
}

function submitMath(force = false) {
  const st = session.math;
  if (!st.current || st.locked || !st.entry.length) return;
  const val = Number(st.entry);
  if (val === st.current.answer) {
    st.locked = true;
    st.solved += 1;
    st.attempts += 1;
    st.streak += 1;
    st.bestStreak = Math.max(st.bestStreak, st.streak);
    sfx.tick();
    dom.mathStreak.textContent = String(st.streak);
    dom.mathSolved.textContent = String(st.solved);
    popEl(dom.mathStreak);
    dom.mathCard.classList.add("is-correct");
    schedule(() => { if (activeStage === "math") showNextMathProblem(); }, 105);
  } else if (force || st.entry.length >= String(st.current.answer).length) {
    st.locked = true;
    st.attempts += 1;
    st.streak = 0;
    sfx.wrong();
    dom.mathStreak.textContent = "0";
    dom.mathFeedback.textContent = `= ${st.current.answer}`;
    dom.mathCard.classList.add("is-wrong");
    schedule(() => { if (activeStage === "math") showNextMathProblem(); }, 260);
  }
}

function processMathInput(key) {
  const st = session.math;
  if (activeStage !== "math" || st.locked || !st.current) return;
  if (key >= "0" && key <= "9") {
    if (st.entry.length < String(st.current.answer).length) {
      st.entry += key;
      dom.mathInputSlot.textContent = st.entry;
      submitMath(false);
    }
  } else if (key === "Backspace") {
    if (st.entry.length) {
      st.entry = st.entry.slice(0, -1);
      dom.mathInputSlot.textContent = st.entry;
    }
  } else if (key === "Enter") {
    submitMath(true);
  }
}

function handleMathKey(e) {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.key >= "0" && e.key <= "9") || e.key === "Backspace" || e.key === "Enter") {
    e.preventDefault();
    processMathInput(e.key);
  }
}

dom.mathKeypad.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest(".math-key");
  if (!btn) return;
  e.preventDefault();
  btn.classList.add("is-pressed");
  setTimeout(() => btn.classList.remove("is-pressed"), 110);
  processMathInput(btn.dataset.key);
});

function finishMath() {
  const st = session.math;
  const mode = appState.settings.stroopMode;
  const hint =
    mode === "dual"
      ? "Click/press 1–4 AND say the ink color out loud"
      : mode === "voice"
      ? "Say the INK color out loud into your mic"
      : "Press keys 1–4 or click the INK color";

  runTransition({
    doneLabel: "MATH SPRINT COMPLETE",
    metric: `${st.solved} solved`,
    sub: `Max streak ${st.bestStreak} · Best: ${appState.best.mathScore}`,
    nextLabel: `Next: Stroop · 60s (${mode.toUpperCase()})`,
    hint,
    timerText: "1:00",
    timerSub: "up next",
    onDone: startStroop,
  });
}

// ─── Game 3: Stroop 60s (Dual Hand + Voice) ───
function generateStroopTrial(lastKey) {
  let word, ink, key;
  for (let i = 0; i < 20; i++) {
    ink = STROOP_COLORS[randInt(0, 3)];
    if (Math.random() < 0.8) {
      const others = STROOP_COLORS.filter((c) => c.id !== ink.id);
      word = others[randInt(0, others.length - 1)];
    } else {
      word = ink;
    }
    key = `${word.id}:${ink.id}`;
    if (key !== lastKey) break;
  }
  return { word, ink, key };
}

function updateStroopHud() {
  const st = session.stroop;
  const primaryScore =
    st.effectiveMode === "voice"
      ? st.voiceCorrect
      : st.effectiveMode === "hand"
      ? st.handCorrect
      : st.syncedCorrect;
  dom.stroopScore.textContent = String(primaryScore);
  dom.stroopHandAcc.textContent = st.handAttempts
    ? `${Math.round((st.handCorrect / st.handAttempts) * 100)}%`
    : "—";
  dom.stroopVoiceAcc.textContent = st.voiceAttempts
    ? `${Math.round((st.voiceCorrect / st.voiceAttempts) * 100)}%`
    : "—";
}

function renderStroopChannelsForMode(mode) {
  const useHand = mode === "dual" || mode === "hand";
  const useVoice = mode === "dual" || mode === "voice";
  dom.handChannelPill.classList.toggle("is-hidden", !useHand);
  dom.voiceChannelPill.classList.toggle("is-hidden", !useVoice);
  dom.stroopChoices.classList.toggle("is-disabled", mode === "voice");

  if (mode === "dual") {
    dom.stroopCue.textContent = "MATCH THE INK COLOR · HAND + VOICE";
    dom.stroopTip.innerHTML = 'Press <kbd>1–4</kbd> / click AND say the ink color out loud · <kbd>Space</kbd> skips wait';
  } else if (mode === "voice") {
    dom.stroopCue.textContent = "SAY THE INK COLOR OUT LOUD";
    dom.stroopTip.innerHTML = 'Speak Red / Blue / Green / Yellow · <kbd>Space</kbd> skips trial';
  } else {
    dom.stroopCue.textContent = "MATCH THE INK COLOR";
    dom.stroopTip.innerHTML = 'Press <kbd>1–4</kbd> or click ink color';
  }
}

function startStroop() {
  stopAllActivity();
  const requestedMode = appState.settings.stroopMode || "dual";
  const wantsVoice = requestedMode === "dual" || requestedMode === "voice";
  const canUseSpeech = isSpeechSupported();

  const effectiveMode =
    wantsVoice && !canUseSpeech ? "hand" : requestedMode;

  session.stroop = {
    modeUsed: requestedMode,
    effectiveMode,
    trials: 0,
    handCorrect: 0,
    handAttempts: 0,
    handRtSum: 0,
    voiceCorrect: 0,
    voiceAttempts: 0,
    voiceRtSum: 0,
    syncedCorrect: 0,
    streak: 0,
    bestStreak: 0,
    lastKey: "",
    current: null,
    trialShownAt: 0,
    handDone: false,
    handHit: false,
    voiceDone: false,
    voiceHit: false,
    advancing: false,
    graceTimerId: null,
    graceStartedAt: 0,
    graceDurationMs: 0,
  };

  setStage("stroop");
  renderStroopChannelsForMode(effectiveMode);
  updateStroopHud();
  dom.stroopTimeRail.style.width = "0%";
  dom.voiceHeardLine.textContent =
    wantsVoice && !canUseSpeech ? "Speech API unavailable in this browser — using Hand mode" : "";

  if (effectiveMode === "dual" || effectiveMode === "voice") {
    activeVoice = new StroopVoiceEngine({
      onColor: (colorId, spoken) => onStroopVoiceInput(colorId, spoken),
      onHeard: (phrase) => {
        if (activeStage === "stroop") dom.voiceHeardLine.textContent = `heard: "${phrase}"`;
      },
      onStatus: (status) => {
        if (activeStage !== "stroop") return;
        if (status === "denied" || status === "error") {
          dom.voiceChannelPill.classList.remove("is-listening");
          dom.voiceChannelPill.classList.add("is-warn");
          dom.voiceChannelState.textContent = status === "denied" ? "Mic blocked" : "Mic issue";
          if (session.stroop.effectiveMode === "dual") {
            session.stroop.effectiveMode = "hand";
            dom.voiceHeardLine.textContent = "Mic unavailable — continuing with Hand mode";
          } else if (session.stroop.effectiveMode === "voice" && status === "denied") {
            session.stroop.effectiveMode = "hand";
            renderStroopChannelsForMode("hand");
            dom.voiceHeardLine.textContent = "Mic blocked — switched to Hand mode";
          }
        } else if (status === "listening") {
          dom.voiceChannelPill.classList.remove("is-warn");
          dom.voiceChannelPill.classList.add("is-listening");
          if (!session.stroop.voiceDone) dom.voiceChannelState.textContent = "Listening…";
        }
      },
    });
    activeVoice.start();
  }

  showNextStroopTrial();

  const startedAt = performance.now();
  function frame(ts) {
    if (activeStage !== "stroop") return;
    const elapsed = ts - startedAt;
    const remaining = Math.max(0, STROOP_DURATION_MS - elapsed);
    setTimer(formatClock(remaining), "left", remaining <= 10_000);
    dom.stroopTimeRail.style.width = `${Math.min(100, (elapsed / STROOP_DURATION_MS) * 100)}%`;

    if (session.stroop.graceDurationMs > 0 && !session.stroop.advancing) {
      const gElapsed = ts - session.stroop.graceStartedAt;
      const gLeft = Math.max(0, 1 - gElapsed / session.stroop.graceDurationMs);
      dom.graceRailFill.style.transform = `scaleX(${gLeft})`;
    }

    if (elapsed >= STROOP_DURATION_MS) {
      finishStroop();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
}

function showNextStroopTrial() {
  const st = session.stroop;
  clearTimeout(st.graceTimerId);
  st.graceDurationMs = 0;
  dom.graceRailWrap.hidden = true;

  const trial = generateStroopTrial(st.lastKey);
  st.current = trial;
  st.lastKey = trial.key;
  st.trialShownAt = performance.now();
  st.handDone = false;
  st.handHit = false;
  st.voiceDone = false;
  st.voiceHit = false;
  st.advancing = false;

  dom.stroopWord.textContent = trial.word.label;
  dom.stroopWord.style.color = trial.ink.hex;
  dom.stroopCard.classList.remove("is-correct", "is-wrong");
  dom.stroopButtons.forEach((b) => b.classList.remove("is-hit", "is-miss"));

  dom.handChannelPill.className = `channel-pill${st.effectiveMode === "voice" ? " is-hidden" : ""}`;
  dom.handChannelState.textContent = "Waiting";

  dom.voiceChannelPill.className = `channel-pill${st.effectiveMode === "hand" ? " is-hidden" : " is-listening"}`;
  dom.voiceChannelState.textContent = "Listening…";

  if (activeVoice) activeVoice.beginTrial();
}

function startGraceAdvance() {
  const st = session.stroop;
  if (st.advancing || st.graceDurationMs > 0) return;
  const graceMs = appState.settings.voiceGraceMs || 1800;
  st.graceDurationMs = graceMs;
  st.graceStartedAt = performance.now();
  dom.graceRailWrap.hidden = false;
  dom.graceRailFill.style.transform = "scaleX(1)";
  st.graceTimerId = setTimeout(() => {
    if (activeStage === "stroop" && !st.advancing) {
      finalizeStroopTrial();
    }
  }, graceMs);
}

function checkTrialCompletion() {
  const st = session.stroop;
  const needHand = st.effectiveMode === "dual" || st.effectiveMode === "hand";
  const needVoice = st.effectiveMode === "dual" || st.effectiveMode === "voice";
  const doneHand = !needHand || st.handDone;
  const doneVoice = !needVoice || st.voiceDone;

  if (doneHand && doneVoice) {
    finalizeStroopTrial();
  } else {
    startGraceAdvance();
  }
}

function finalizeStroopTrial() {
  const st = session.stroop;
  if (st.advancing) return;
  st.advancing = true;
  clearTimeout(st.graceTimerId);
  st.graceDurationMs = 0;
  dom.graceRailWrap.hidden = true;
  if (activeVoice) activeVoice.pauseTrial();

  st.trials += 1;
  const bothOk =
    st.effectiveMode === "dual"
      ? st.handDone && st.voiceDone && st.handHit && st.voiceHit
      : st.effectiveMode === "voice"
      ? st.voiceDone && st.voiceHit
      : st.handDone && st.handHit;

  if (st.effectiveMode === "dual" && st.handDone && st.voiceDone && st.handHit && st.voiceHit) {
    st.syncedCorrect += 1;
  }

  if (bothOk) {
    st.streak += 1;
    st.bestStreak = Math.max(st.bestStreak, st.streak);
    dom.stroopCard.classList.add("is-correct");
    popEl(dom.stroopScore);
  } else {
    st.streak = 0;
    dom.stroopCard.classList.add("is-wrong");
  }

  updateStroopHud();
  const delay = st.effectiveMode === "dual" ? 210 : 120;
  schedule(() => {
    if (activeStage === "stroop") showNextStroopTrial();
  }, delay);
}

function onStroopHandInput(colorId) {
  const st = session.stroop;
  if (activeStage !== "stroop" || st.advancing || st.handDone || st.effectiveMode === "voice") return;

  const rt = Math.max(0, performance.now() - st.trialShownAt);
  const hit = colorId === st.current.ink.id;
  st.handDone = true;
  st.handHit = hit;
  st.handAttempts += 1;
  if (hit) {
    st.handCorrect += 1;
    st.handRtSum += rt;
    sfx.tick();
  } else {
    sfx.wrong();
  }

  const btn = dom.stroopButtons.find((b) => b.dataset.color === colorId);
  if (btn) btn.classList.add(hit ? "is-hit" : "is-miss");

  dom.handChannelPill.classList.add(hit ? "is-hit" : "is-miss");
  dom.handChannelState.textContent = `${hit ? "✓" : "✗"} ${colorId.toUpperCase()} (${Math.round(rt)}ms)`;
  updateStroopHud();
  checkTrialCompletion();
}

function onStroopVoiceInput(colorId, spoken) {
  const st = session.stroop;
  if (activeStage !== "stroop" || st.advancing || st.voiceDone) return;
  if (st.effectiveMode !== "dual" && st.effectiveMode !== "voice") return;

  const rt = Math.max(0, performance.now() - st.trialShownAt);
  const hit = colorId === st.current.ink.id;
  st.voiceDone = true;
  st.voiceHit = hit;
  st.voiceAttempts += 1;
  if (hit) {
    st.voiceCorrect += 1;
    st.voiceRtSum += rt;
    if (!st.handDone) sfx.tick();
  } else {
    sfx.wrong();
  }

  dom.voiceChannelPill.classList.remove("is-listening");
  dom.voiceChannelPill.classList.add(hit ? "is-hit" : "is-miss");
  dom.voiceChannelState.textContent = `${hit ? "✓" : "✗"} "${spoken}"`;
  updateStroopHud();
  checkTrialCompletion();
}

function handleStroopKey(e) {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!session.stroop.advancing) finalizeStroopTrial();
    return;
  }
  const color = STROOP_COLORS.find((c) => c.key === e.key);
  if (color) {
    e.preventDefault();
    onStroopHandInput(color.id);
  }
}

dom.stroopButtons.forEach((btn) => {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    onStroopHandInput(btn.dataset.color);
  });
});

async function finishStroop() {
  stopAllActivity();
  const sch = session.schulte;
  const math = session.math;
  const str = session.stroop;

  const handAvgMs = str.handCorrect > 0 ? Math.round(str.handRtSum / str.handCorrect) : null;
  const voiceAvgMs = str.voiceCorrect > 0 ? Math.round(str.voiceRtSum / str.voiceCorrect) : null;
  const primaryCorrect =
    str.effectiveMode === "voice"
      ? str.voiceCorrect
      : str.effectiveMode === "hand"
      ? str.handCorrect
      : str.syncedCorrect;
  const primaryAttempts =
    str.effectiveMode === "voice" ? str.voiceAttempts : Math.max(str.handAttempts, str.voiceAttempts);
  const totalMs = Math.round(sch.elapsedMs + MATH_DURATION_MS + STROOP_DURATION_MS);

  setStage("end");
  setTimer(formatElapsedClock(totalMs), "total", false);

  // Optimistically render current run
  const handAcc = str.handAttempts ? Math.round((str.handCorrect / str.handAttempts) * 100) : 0;
  const voiceAcc = str.voiceAttempts ? Math.round((str.voiceCorrect / str.voiceAttempts) * 100) : 0;
  const syncDenom = str.trials || 0;
  const syncAcc = syncDenom ? Math.round((str.syncedCorrect / syncDenom) * 100) : 0;

  dom.endSchulteMain.textContent = sch.completed ? formatSeconds(sch.elapsedMs) : `${sch.found}/25`;
  dom.endMathMain.textContent = `${math.solved} solved`;
  const mathAcc = math.attempts ? Math.round((math.solved / math.attempts) * 100) : 0;
  dom.endStroopMain.textContent =
    str.effectiveMode === "dual" ? `${str.syncedCorrect} synced` : `${primaryCorrect} hits`;

  dom.endStroopSub.textContent =
    str.effectiveMode === "dual"
      ? `Hand ${handAcc}% · Voice ${voiceAcc}% · Sync ${syncAcc}%`
      : str.effectiveMode === "voice"
      ? `Voice ${voiceAcc}%${voiceAvgMs ? ` · ${voiceAvgMs}ms` : ""}`
      : `Hand ${handAcc}%${handAvgMs ? ` · ${handAvgMs}ms` : ""}`;

  try {
    const res = await api.saveMainRun({
      schulteCompleted: sch.completed,
      schulteTimeMs: Math.round(sch.elapsedMs),
      schulteFound: sch.found,
      mathSolved: math.solved,
      mathAttempts: math.attempts,
      mathBestStreak: math.bestStreak,
      stroopMode: str.effectiveMode,
      stroopCorrect: primaryCorrect,
      stroopAttempts: primaryAttempts,
      stroopHandCorrect: str.handCorrect,
      stroopHandAttempts: str.handAttempts,
      stroopHandAvgMs: handAvgMs,
      stroopVoiceCorrect: str.voiceCorrect,
      stroopVoiceAttempts: str.voiceAttempts,
      stroopVoiceAvgMs: voiceAvgMs,
      stroopSyncedCorrect: str.syncedCorrect,
      stroopBestStreak: str.bestStreak,
      totalMs,
    });

    applyBootstrap(res);
    dom.endRunEyebrow.textContent =
      res.runNumber === 1 ? "WARMUP #1 COMPLETE · DAILY GRAPH" : `WARMUP #${res.runNumber} TODAY · PER-DAY`;
    dom.endStreakNum.textContent = String(res.meta.streak);
    dom.endStreakDelta.textContent = res.streakNote;

    dom.endSchulteBadge.hidden = !res.isNewBest.schulte;
    dom.endMathBadge.hidden = !res.isNewBest.math;
    dom.endStroopBadge.hidden = !res.isNewBest.stroop;

    dom.endSchulteSub.textContent = res.best.schulteTimeMs
      ? `Best: ${formatSeconds(res.best.schulteTimeMs)}`
      : `Best found: ${res.best.schulteFound}/25`;
    dom.endMathSub.textContent = `${mathAcc}% acc · ${math.bestStreak} streak · Best: ${res.best.mathScore}`;
  } catch (err) {
    dom.endStreakDelta.textContent = `Could not save to DB: ${err.message}`;
  }
}

// ─── Side Boosters ───
function launchBooster(gameId) {
  stopAllActivity();
  lastBoosterId = gameId;
  setStage("booster");
  const runners = {
    reaction: runReactionBooster,
    chimp: runChimpBooster,
    nback: runNBackBooster,
  };
  const runner = runners[gameId];
  if (!runner) return goHome();

  boosterCleanup = runner({
    host: dom.boosterHost,
    setTimer,
    sfx,
    onComplete: async (result) => {
      boosterCleanup = null;
      sfx.stageDone();
      setStage("boosterEnd");
      dom.boosterEndEyebrow.textContent = `${result.title.toUpperCase()} COMPLETE`;
      dom.boosterEndMetric.textContent = result.primaryLabel;
      dom.boosterEndSub.textContent = result.secondaryLabel;
      setTimer("Done", "");

      try {
        const saved = await api.saveBoosterRun(result);
        applyBootstrap(saved);
        dom.boosterEndSub.textContent =
          `${result.secondaryLabel} · Run #${saved.runNumber} today` +
          (saved.isNewBest ? " · NEW BEST!" : "");
      } catch (err) {
        dom.boosterEndSub.textContent = `${result.secondaryLabel} (DB error: ${err.message})`;
      }
    },
  });
}

// ─── Graphs View ───
async function openGraphs(initialGame = graphGame) {
  stopAllActivity();
  graphGame = initialGame;
  setStage("graphs");
  setTimer("Graphs", graphScope === "daily" ? "daily" : "today");
  syncGraphButtons();
  await loadAndRenderGraphs();
}

function syncGraphButtons() {
  dom.scopeTabs.forEach((t) => {
    const active = t.dataset.scope === graphScope;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
  });
  dom.graphGamePills.forEach((p) => p.classList.toggle("is-active", p.dataset.game === graphGame));
  dom.graphScopeNote.textContent =
    graphScope === "daily"
      ? "Only your 1st run each day counts here. Extra runs are auto-pruned tomorrow."
      : "Shows every run played today. Extras are cleared automatically when the day rolls over.";
}

async function loadAndRenderGraphs() {
  try {
    cachedGraphs = await api.getGraphs(graphScope);
    renderSelectedChart();
  } catch (err) {
    dom.chartMount.innerHTML = `<div class="chart-empty">Failed to load graphs: ${err.message}</div>`;
  }
}

function renderSelectedChart() {
  if (!cachedGraphs) return;
  dom.chartTooltip.hidden = true;
  const scope = graphScope;
  const mainRows = cachedGraphs.main || [];
  const bRows = cachedGraphs.boosters || {};

  let chartConfig = null;
  let formatStat = (v) => String(Math.round(v));

  if (graphGame === "schulte") {
    dom.chartCardTitle.textContent = "Schulte Table 5×5";
    dom.chartCardSub.textContent = "Completion time in seconds (lower is better)";
    formatStat = (v) => `${v.toFixed(1)}s`;
    chartConfig = {
      labels: buildLabels(mainRows, scope),
      series: [
        {
          name: "Time",
          color: "#D96226",
          values: mainRows.map((r) => +(r.schulte_time_ms / 1000).toFixed(1)),
        },
      ],
      lowerIsBetter: true,
      formatValue: formatStat,
    };
  } else if (graphGame === "math") {
    dom.chartCardTitle.textContent = "Math Sprint (90s)";
    dom.chartCardSub.textContent = "Problems solved (higher is better)";
    formatStat = (v) => `${Math.round(v)}`;
    chartConfig = {
      labels: buildLabels(mainRows, scope),
      series: [
        { name: "Solved", color: "#2563EB", values: mainRows.map((r) => r.math_solved) },
      ],
      formatValue: formatStat,
    };
  } else if (graphGame === "stroop") {
    dom.chartCardTitle.textContent = "Stroop — Brain→Hand vs Brain→Mouth";
    dom.chartCardSub.textContent = "Accuracy % per channel (higher is better)";
    formatStat = (v) => `${Math.round(v)}%`;
    const pct = (c, a) => (a > 0 ? Math.round((c / a) * 100) : null);
    chartConfig = {
      labels: buildLabels(mainRows, scope),
      fixedMax: 100,
      minFloor: 0,
      series: [
        {
          name: "Hand %",
          color: "#2563EB",
          values: mainRows.map((r) => pct(r.stroop_hand_correct, r.stroop_hand_attempts)),
        },
        {
          name: "Voice %",
          color: "#D96226",
          values: mainRows.map((r) => pct(r.stroop_voice_correct, r.stroop_voice_attempts)),
        },
        {
          name: "Synced %",
          color: "#1F7A4C",
          values: mainRows.map((r) => {
            const denom = Math.max(r.stroop_hand_attempts, r.stroop_voice_attempts);
            return r.stroop_mode === "dual" && denom > 0
              ? Math.round((r.stroop_synced_correct / denom) * 100)
              : null;
          }),
        },
      ],
      formatValue: formatStat,
    };
  } else if (graphGame === "reaction") {
    const rows = bRows.reaction || [];
    dom.chartCardTitle.textContent = "Reaction Reflex";
    dom.chartCardSub.textContent = "Average reaction time in ms (lower is better)";
    formatStat = (v) => `${Math.round(v)}ms`;
    chartConfig = {
      labels: buildLabels(rows, scope),
      series: [{ name: "Avg ms", color: "#16A34A", values: rows.map((r) => r.primary_score) }],
      lowerIsBetter: true,
      formatValue: formatStat,
      emptyText: "Unlock & play Reaction Reflex to plot your reflex curve.",
    };
  } else if (graphGame === "chimp") {
    const rows = bRows.chimp || [];
    dom.chartCardTitle.textContent = "Chimp Memory";
    dom.chartCardSub.textContent = "Max spatial span cleared (higher is better)";
    formatStat = (v) => `Lvl ${Math.round(v)}`;
    chartConfig = {
      labels: buildLabels(rows, scope),
      series: [{ name: "Max span", color: "#7C3AED", values: rows.map((r) => r.primary_score) }],
      formatValue: formatStat,
      emptyText: "Unlock & play Chimp Memory to plot your working memory.",
    };
  } else if (graphGame === "nback") {
    const rows = bRows.nback || [];
    dom.chartCardTitle.textContent = "N-Back Focus (2-Back)";
    dom.chartCardSub.textContent = "Overall trial accuracy % (higher is better)";
    formatStat = (v) => `${Math.round(v)}%`;
    chartConfig = {
      labels: buildLabels(rows, scope),
      fixedMax: 100,
      minFloor: 0,
      series: [{ name: "Accuracy %", color: "#D96226", values: rows.map((r) => r.primary_score) }],
      formatValue: formatStat,
      emptyText: "Unlock & play N-Back Focus to plot your focus score.",
    };
  }

  const stats = renderLineChart(dom.chartMount, dom.chartTooltip, chartConfig);
  dom.kpiLatest.textContent = stats?.latest !== null && stats?.latest !== undefined ? formatStat(stats.latest) : "—";
  dom.kpiBest.textContent = stats?.best !== null && stats?.best !== undefined ? formatStat(stats.best) : "—";
  dom.kpiAvg.textContent = stats?.avg !== null && stats?.avg !== undefined ? formatStat(stats.avg) : "—";
  dom.kpiCount.textContent = String(stats?.count || 0);
}

// ─── Settings View ───
function renderSettings() {
  const s = appState.settings;
  dom.settingStroopMode.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.val === s.stroopMode);
  });
  dom.settingVoiceGrace.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("is-active", Number(b.dataset.val) === Number(s.voiceGraceMs));
  });
  dom.settingSoundToggle.classList.toggle("is-on", s.soundEnabled);
  dom.settingSoundToggle.textContent = s.soundEnabled ? "On" : "Off";
  dom.settingSoundToggle.setAttribute("aria-checked", String(s.soundEnabled));

  const user = api.getCurrentUser();
  if (user) {
    dom.accountSummary.textContent = user.displayName
      ? `${user.displayName} (${user.email})`
      : user.email || "Signed in with Google";
    dom.signOutBtn.hidden = false;
  } else {
    dom.accountSummary.textContent = "Local preview";
    dom.signOutBtn.hidden = true;
  }
}

async function patchSetting(patch) {
  try {
    const res = await api.updateSettings(patch);
    appState.settings = res.settings;
    renderSettings();
    renderHome();
  } catch (err) {
    console.error("Failed to save setting:", err);
  }
}

// ─── Wire Events ───
dom.brandHomeBtn.addEventListener("click", goHome);
dom.startWarmupBtn.addEventListener("click", startWarmup);
dom.openGraphsBtn.addEventListener("click", () => openGraphs("schulte"));
dom.openSettingsBtn.addEventListener("click", () => {
  stopAllActivity();
  resetArmed = false;
  dom.resetDataBtn.textContent = "Reset";
  setStage("settings");
  setTimer("Settings", "");
  renderSettings();
});

dom.graphsBackBtn.addEventListener("click", goHome);
dom.settingsBackBtn.addEventListener("click", goHome);
dom.endHomeBtn.addEventListener("click", goHome);
dom.endGraphsBtn.addEventListener("click", () => openGraphs("stroop"));
dom.endAgainBtn.addEventListener("click", startWarmup);

dom.boosterExitBtn.addEventListener("click", goHome);
dom.boosterEndHomeBtn.addEventListener("click", goHome);
dom.boosterEndAgainBtn.addEventListener("click", () => launchBooster(lastBoosterId));
dom.boosterEndGraphBtn.addEventListener("click", () => openGraphs(lastBoosterId));

dom.boosterCards.forEach((card) => {
  card.addEventListener("click", () => launchBooster(card.dataset.booster));
});

dom.scopeTabs.forEach((tab) => {
  tab.addEventListener("click", async () => {
    graphScope = tab.dataset.scope;
    setTimer("Graphs", graphScope === "daily" ? "daily" : "today");
    syncGraphButtons();
    await loadAndRenderGraphs();
  });
});

dom.graphGamePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    graphGame = pill.dataset.game;
    syncGraphButtons();
    renderSelectedChart();
  });
});

dom.settingStroopMode.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (btn) patchSetting({ stroopMode: btn.dataset.val });
});

dom.settingVoiceGrace.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (btn) patchSetting({ voiceGraceMs: Number(btn.dataset.val) });
});

dom.settingSoundToggle.addEventListener("click", () => {
  patchSetting({ soundEnabled: !appState.settings.soundEnabled });
});

dom.testMicBtn.addEventListener("click", () => {
  if (micTester) {
    micTester.stop();
    micTester = null;
    dom.testMicBtn.textContent = "Test Mic";
    dom.micTestStatus.textContent = "Mic test stopped.";
    return;
  }
  if (!isSpeechSupported()) {
    dom.micTestStatus.textContent = "Not supported in this browser — use Chrome or Edge on localhost.";
    return;
  }
  dom.testMicBtn.textContent = "Stop";
  dom.micTestStatus.textContent = "Listening… say Red, Blue, Green, or Yellow.";
  micTester = new StroopVoiceEngine({
    onColor: (color, spoken) => {
      dom.micTestStatus.textContent = `Heard "${spoken}" → matched ${color.toUpperCase()}!`;
    },
    onStatus: (status) => {
      if (status === "denied") {
        dom.micTestStatus.textContent = "Microphone blocked — allow mic access for localhost in browser settings.";
        dom.testMicBtn.textContent = "Test Mic";
        micTester = null;
      }
    },
  });
  micTester.start();
  micTester.beginTrial();
});

dom.googleSignInBtn.addEventListener("click", async () => {
  dom.googleSignInBtn.disabled = true;
  dom.googleSignInLabel.textContent = "Signing in…";
  dom.authErrorMsg.textContent = "";
  try {
    await api.signInWithGoogle();
  } catch (err) {
    dom.authErrorMsg.textContent = err.message || "Sign-in failed.";
  } finally {
    dom.googleSignInBtn.disabled = false;
    dom.googleSignInLabel.textContent = "Continue with Google";
  }
});

dom.signOutBtn.addEventListener("click", async () => {
  stopAllActivity();
  try {
    await api.signOut();
  } catch (err) {
    dom.dataActionMsg.textContent = `Sign out failed: ${err.message}`;
    dom.dataActionMsg.className = "fb-msg settings-data-msg is-error";
  }
});

dom.exportDataBtn.addEventListener("click", async () => {
  try {
    const { filename, json } = await api.exportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    dom.dataActionMsg.textContent = "Backup downloaded.";
    dom.dataActionMsg.className = "fb-msg settings-data-msg is-ok";
  } catch (err) {
    dom.dataActionMsg.textContent = `Export failed: ${err.message}`;
    dom.dataActionMsg.className = "fb-msg settings-data-msg is-error";
  }
});

dom.resetDataBtn.addEventListener("click", async () => {
  if (!resetArmed) {
    resetArmed = true;
    dom.resetDataBtn.textContent = "Confirm Wipe";
    setTimeout(() => {
      if (resetArmed) {
        resetArmed = false;
        dom.resetDataBtn.textContent = "Reset";
      }
    }, 3500);
    return;
  }
  resetArmed = false;
  dom.resetDataBtn.textContent = "Reset";
  try {
    const res = await api.resetData();
    applyBootstrap(res);
    dom.dataActionMsg.textContent = "All saved data cleared.";
    dom.dataActionMsg.className = "fb-msg settings-data-msg";
  } catch (err) {
    dom.dataActionMsg.textContent = `Reset failed: ${err.message}`;
    dom.dataActionMsg.className = "fb-msg settings-data-msg is-error";
  }
});

// Global Keyboard Router
window.addEventListener("keydown", (event) => {
  if (activeStage === "math") handleMathKey(event);
  else if (activeStage === "stroop") handleStroopKey(event);
});

// ─── Boot (Gate behind Google Sign-In when Firebase Auth is active) ───
function boot() {
  if (!api.isAuthRequired()) {
    isSignedIn = true;
    setStage("home");
    setTimer("Ready", "");
    api.bootstrap().then(applyBootstrap).catch((err) => {
      dom.homeStreakNote.textContent = `Database note: ${err.message || "using local mode"}`;
    });
    return;
  }

  setStage("auth");
  setTimer("Sign in", "");
  api.onAuthChange(async (user) => {
    stopAllActivity();
    if (!user) {
      isSignedIn = false;
      appState.meta.streak = 0;
      dom.topbarStreak.textContent = "0";
      setStage("auth");
      setTimer("Sign in", "");
      return;
    }

    isSignedIn = true;
    setStage("home");
    setTimer("Ready", "");
    dom.homeStreakNote.textContent = "Loading your progress…";
    try {
      const data = await api.bootstrap();
      applyBootstrap(data);
    } catch (err) {
      dom.homeStreakNote.textContent = `Could not load progress: ${err.message || "check Firestore rules"}`;
    }
  });
}

boot();
})();

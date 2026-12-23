(() => {
  "use strict";

  window.MBA = window.MBA || {};

  const LOCAL_DB_KEY = "mba_local_db_v1";
  const USER_ID = "default";
  const BOOSTER_IDS = new Set(["reaction", "chimp", "nback"]);

  const DEFAULT_META = {
    streak: 0,
    lastDate: null,
    totalSessions: 0,
    lastPrunedDate: null,
    lastPrunedCount: 0,
  };

  const DEFAULT_SETTINGS = {
    stroopMode: "dual",
    voiceGraceMs: 1800,
    soundEnabled: true,
  };

  // ─── Date Helpers (Local timezone, DST-safe) ───
  function getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function daysBetween(prevKey, currKey) {
    return Math.round((parseDateKey(currKey).getTime() - parseDateKey(prevKey).getTime()) / 86_400_000);
  }

  function safeInt(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback;
  }

  function safeFloat(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function numOrNull(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  function lsGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function lsSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore quota/private mode errors
    }
  }

  // ─── Active Firebase Auth & Firestore Connection (configured via js/firebase-config.js) ───
  let auth = null;
  let firestore = null;
  let activeConfig = null;
  let activeError = null;
  let currentUser = null;

  function initFirebaseIfConfigured() {
    activeError = null;
    auth = null;
    firestore = null;
    const cfg = window.MBA_FIREBASE_CONFIG && window.MBA_FIREBASE_CONFIG.projectId
      ? window.MBA_FIREBASE_CONFIG
      : null;
    if (!cfg) {
      activeConfig = null;
      return false;
    }
    if (!window.firebase || typeof window.firebase.initializeApp !== "function") {
      activeConfig = cfg;
      activeError = "Database SDK unavailable.";
      return false;
    }
    try {
      const appName = "mba-app";
      const existing = window.firebase.apps.find((a) => a.name === appName);
      const app = existing ? existing : window.firebase.initializeApp(cfg, appName);
      auth = typeof app.auth === "function" ? app.auth() : null;
      firestore = app.firestore();
      activeConfig = cfg;
      return true;
    } catch (err) {
      activeConfig = cfg;
      activeError = err.message || "Database initialization failed.";
      return false;
    }
  }

  initFirebaseIfConfigured();

  function activeUid() {
    return currentUser ? currentUser.uid : USER_ID;
  }

  function userDocRef() {
    return firestore.collection("mba_users").doc(activeUid());
  }

  function mainRunsRef() {
    return userDocRef().collection("main_runs");
  }

  function boosterRunsRef() {
    return userDocRef().collection("booster_runs");
  }

  function isCloudReady() {
    return Boolean(firestore && (!auth || currentUser));
  }

  // ─── Shared Stats Calculator ───
  function computeSummaryFromRows(mainRows, boosterRows, meta, settings, today, source, extra = {}) {
    const cleanMeta = { ...DEFAULT_META, ...(meta || {}) };
    const cleanSettings = { ...DEFAULT_SETTINGS, ...(settings || {}) };

    // Streak reconciliation
    let streakWasReset = false;
    let completedToday = false;
    if (cleanMeta.lastDate) {
      const gap = daysBetween(cleanMeta.lastDate, today);
      if (gap === 0) completedToday = true;
      else if (gap >= 2) {
        if (cleanMeta.streak > 0) streakWasReset = true;
        cleanMeta.streak = 0;
      }
    }

    const todayMain = mainRows.filter((r) => r.date_key === today);
    const todayBoosters = boosterRows.filter((r) => r.date_key === today);
    const boosterCounts = { reaction: 0, chimp: 0, nback: 0 };
    for (const r of todayBoosters) {
      if (r.game_id in boosterCounts) boosterCounts[r.game_id] += 1;
    }

    const schulteTimes = mainRows.filter((r) => r.schulte_completed).map((r) => r.schulte_time_ms);
    const schulteFound = mainRows.map((r) => r.schulte_found);
    const mathScores = mainRows.map((r) => r.math_solved);
    const mathStreaks = mainRows.map((r) => r.math_best_streak);
    const stroopScores = mainRows.map((r) => r.stroop_correct);
    const stroopStreaks = mainRows.map((r) => r.stroop_best_streak);

    const rxScores = boosterRows.filter((r) => r.game_id === "reaction").map((r) => r.primary_score);
    const chScores = boosterRows.filter((r) => r.game_id === "chimp").map((r) => r.primary_score);
    const nbScores = boosterRows.filter((r) => r.game_id === "nback").map((r) => r.primary_score);

    const dailyMainCount = mainRows.filter((r) => r.run_number === 1).length;
    const dailyBoosterCount = boosterRows.filter((r) => r.run_number === 1).length;

    return {
      source, // 'firebase' | 'local'
      today,
      meta: cleanMeta,
      streakWasReset,
      completedToday: completedToday || todayMain.length > 0,
      unlockedBoosters: todayMain.length > 0,
      todayMainCount: todayMain.length,
      todayBoosterCounts: boosterCounts,
      settings: cleanSettings,
      best: {
        schulteTimeMs: schulteTimes.length ? Math.min(...schulteTimes) : null,
        schulteFound: schulteFound.length ? Math.max(...schulteFound) : 0,
        mathScore: mathScores.length ? Math.max(...mathScores) : 0,
        mathBestStreak: mathStreaks.length ? Math.max(...mathStreaks) : 0,
        stroopScore: stroopScores.length ? Math.max(...stroopScores) : 0,
        stroopBestStreak: stroopStreaks.length ? Math.max(...stroopStreaks) : 0,
        boosters: {
          reaction: rxScores.length ? Math.min(...rxScores) : null,
          chimp: chScores.length ? Math.max(...chScores) : null,
          nback: nbScores.length ? Math.max(...nbScores) : null,
        },
      },
      dbStats: {
        dailyMainRecords: dailyMainCount,
        dailyBoosterRecords: dailyBoosterCount,
        todayRunsTotal: todayMain.length + todayBoosters.length,
      },
      ...extra,
    };
  }

  // ─── Local Fallback Store (instant zero-config usability) ───
  function loadLocalDb() {
    const empty = {
      meta: { ...DEFAULT_META },
      settings: { ...DEFAULT_SETTINGS },
      mainRuns: [],
      boosterRuns: [],
    };
    const raw = lsGet(LOCAL_DB_KEY);
    if (!raw) return empty;
    try {
      const parsed = JSON.parse(raw);
      return {
        meta: { ...DEFAULT_META, ...(parsed.meta || {}) },
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        mainRuns: Array.isArray(parsed.mainRuns) ? parsed.mainRuns : [],
        boosterRuns: Array.isArray(parsed.boosterRuns) ? parsed.boosterRuns : [],
      };
    } catch {
      return empty;
    }
  }

  function saveLocalDb(db) {
    lsSet(LOCAL_DB_KEY, JSON.stringify(db));
  }

  function pruneLocalDb(db, today) {
    const beforeMain = db.mainRuns.length;
    const beforeBooster = db.boosterRuns.length;
    db.mainRuns = db.mainRuns.filter((r) => !(r.date_key < today && r.run_number > 1));
    db.boosterRuns = db.boosterRuns.filter((r) => !(r.date_key < today && r.run_number > 1));
    const deleted = beforeMain - db.mainRuns.length + (beforeBooster - db.boosterRuns.length);
    if (deleted > 0) {
      db.meta.lastPrunedDate = today;
      db.meta.lastPrunedCount = deleted;
    }
    if (db.meta.lastDate && daysBetween(db.meta.lastDate, today) >= 2 && db.meta.streak > 0) {
      db.meta.streak = 0;
    }
    saveLocalDb(db);
    return deleted;
  }

  // ─── Firestore Operations (zero composite indexes!) ───
  async function pruneFirestoreExtraRuns(today) {
    let deleted = 0;
    const [oldMainSnap, oldBoosterSnap] = await Promise.all([
      mainRunsRef().where("date_key", "<", today).get(),
      boosterRunsRef().where("date_key", "<", today).get(),
    ]);

    const toDelete = [];
    oldMainSnap.forEach((doc) => {
      if ((doc.data().run_number || 1) > 1) toDelete.push(doc.ref);
    });
    oldBoosterSnap.forEach((doc) => {
      if ((doc.data().run_number || 1) > 1) toDelete.push(doc.ref);
    });

    for (let i = 0; i < toDelete.length; i += 450) {
      const batch = firestore.batch();
      toDelete.slice(i, i + 450).forEach((ref) => batch.delete(ref));
      await batch.commit();
      deleted += Math.min(450, toDelete.length - i);
    }

    if (deleted > 0) {
      await userDocRef().set({ lastPrunedDate: today, lastPrunedCount: deleted }, { merge: true });
    }
    return deleted;
  }

  async function fetchCloudState(today) {
    await pruneFirestoreExtraRuns(today);
    const [userSnap, mainSnap, boosterSnap] = await Promise.all([
      userDocRef().get(),
      mainRunsRef().get(),
      boosterRunsRef().get(),
    ]);

    const userData = userSnap.exists ? userSnap.data() : {};
    const meta = {
      streak: safeInt(userData.streak, 0),
      lastDate: userData.lastDate || null,
      totalSessions: safeInt(userData.totalSessions, 0),
      lastPrunedDate: userData.lastPrunedDate || null,
      lastPrunedCount: safeInt(userData.lastPrunedCount, 0),
    };
    const settings = { ...DEFAULT_SETTINGS, ...(userData.settings || {}) };

    // Persist streak reset if a day was skipped
    if (meta.lastDate && daysBetween(meta.lastDate, today) >= 2 && meta.streak > 0) {
      meta.streak = 0;
      await userDocRef().set({ streak: 0 }, { merge: true });
    }

    const mainRows = mainSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const boosterRows = boosterSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return { meta, settings, mainRows, boosterRows };
  }

  // ─── Public API ───
  const api = {
    getLocalDateKey,

    isAuthRequired() {
      return Boolean(auth);
    },

    getCurrentUser() {
      if (!currentUser) return null;
      return {
        uid: currentUser.uid,
        email: currentUser.email || "",
        displayName: currentUser.displayName || "",
        photoURL: currentUser.photoURL || "",
      };
    },

    onAuthChange(callback) {
      if (!auth) {
        currentUser = null;
        callback(null);
        return () => {};
      }
      return auth.onAuthStateChanged((user) => {
        currentUser = user || null;
        callback(api.getCurrentUser());
      });
    },

    async signInWithGoogle() {
      if (!auth) {
        throw new Error("Firebase Auth is not available. Check your internet connection or host over http/https.");
      }
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        const result = await auth.signInWithPopup(provider);
        currentUser = result.user || null;
        return api.getCurrentUser();
      } catch (err) {
        const code = err?.code || "";
        if (code === "auth/operation-not-supported-in-this-environment") {
          throw new Error("Google Sign-In requires http://localhost or https:// (not file://). Deploy to Vercel or run a local server.");
        }
        if (code === "auth/unauthorized-domain") {
          throw new Error("This domain is not authorized yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.");
        }
        if (code === "auth/popup-closed-by-user") {
          throw new Error("Sign-in popup closed.");
        }
        throw err;
      }
    },

    async signOut() {
      if (auth) {
        await auth.signOut();
      }
      currentUser = null;
    },

    async bootstrap() {
      const today = getLocalDateKey();
      if (isCloudReady()) {
        try {
          const { meta, settings, mainRows, boosterRows } = await fetchCloudState(today);
          return computeSummaryFromRows(mainRows, boosterRows, meta, settings, today, "firebase");
        } catch (err) {
          activeError = err.message || "Firestore read failed.";
          const db = loadLocalDb();
          pruneLocalDb(db, today);
          return computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local");
        }
      }
      const db = loadLocalDb();
      pruneLocalDb(db, today);
      return computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local");
    },

    async saveMainRun(payload) {
      const today = getLocalDateKey();
      const recordBase = {
        date_key: today,
        created_at: new Date().toISOString(),
        schulte_completed: payload.schulteCompleted ? 1 : 0,
        schulte_time_ms: safeInt(payload.schulteTimeMs),
        schulte_found: safeInt(payload.schulteFound),
        math_solved: safeInt(payload.mathSolved),
        math_attempts: safeInt(payload.mathAttempts),
        math_best_streak: safeInt(payload.mathBestStreak),
        stroop_mode: ["dual", "hand", "voice"].includes(payload.stroopMode) ? payload.stroopMode : "dual",
        stroop_correct: safeInt(payload.stroopCorrect),
        stroop_attempts: safeInt(payload.stroopAttempts),
        stroop_hand_correct: safeInt(payload.stroopHandCorrect),
        stroop_hand_attempts: safeInt(payload.stroopHandAttempts),
        stroop_hand_avg_ms: numOrNull(payload.stroopHandAvgMs),
        stroop_voice_correct: safeInt(payload.stroopVoiceCorrect),
        stroop_voice_attempts: safeInt(payload.stroopVoiceAttempts),
        stroop_voice_avg_ms: numOrNull(payload.stroopVoiceAvgMs),
        stroop_synced_correct: safeInt(payload.stroopSyncedCorrect),
        stroop_best_streak: safeInt(payload.stroopBestStreak),
        total_ms: safeInt(payload.totalMs),
      };

      const computeStreakUpdate = (meta, runNumber) => {
        let streakNote = `Run #${runNumber} today · saved to per-day graph`;
        let nextStreak = meta.streak || 0;
        let nextLastDate = meta.lastDate || null;

        if (meta.lastDate === today) {
          streakNote = `Run #${runNumber} today · saved to per-day graph`;
        } else if (meta.lastDate && daysBetween(meta.lastDate, today) === 1) {
          nextStreak = (meta.streak || 0) + 1;
          nextLastDate = today;
          streakNote = "+1 day added · counted for daily graph";
        } else {
          nextStreak = 1;
          nextLastDate = today;
          streakNote = "Day 1 started · counted for daily graph";
        }
        return { streak: nextStreak, lastDate: nextLastDate, totalSessions: (meta.totalSessions || 0) + 1, streakNote };
      };

      if (isCloudReady()) {
        const before = await fetchCloudState(today);
        const prevSummary = computeSummaryFromRows(
          before.mainRows,
          before.boosterRows,
          before.meta,
          before.settings,
          today,
          "firebase"
        );
        const todayRuns = before.mainRows.filter((r) => r.date_key === today);
        const runNumber = todayRuns.reduce((m, r) => Math.max(m, r.run_number || 0), 0) + 1;
        const record = { ...recordBase, run_number: runNumber };

        const docRef = await mainRunsRef().add(record);
        const upd = computeStreakUpdate(before.meta, runNumber);
        await userDocRef().set(
          { streak: upd.streak, lastDate: upd.lastDate, totalSessions: upd.totalSessions },
          { merge: true }
        );

        const nextMeta = { ...before.meta, streak: upd.streak, lastDate: upd.lastDate, totalSessions: upd.totalSessions };
        const isNewBest = {
          schulte: Boolean(
            payload.schulteCompleted &&
              (prevSummary.best.schulteTimeMs === null || record.schulte_time_ms < prevSummary.best.schulteTimeMs)
          ),
          math: record.math_solved > prevSummary.best.mathScore,
          stroop: record.stroop_correct > prevSummary.best.stroopScore,
        };

        return computeSummaryFromRows(
          [...before.mainRows, { id: docRef.id, ...record }],
          before.boosterRows,
          nextMeta,
          before.settings,
          today,
          "firebase",
          { runNumber, streakNote: upd.streakNote, isNewBest }
        );
      }

      // Local fallback
      const db = loadLocalDb();
      pruneLocalDb(db, today);
      const prevSummary = computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local");
      const todayRuns = db.mainRuns.filter((r) => r.date_key === today);
      const runNumber = todayRuns.reduce((m, r) => Math.max(m, r.run_number || 0), 0) + 1;
      const record = { id: `loc_${Date.now()}`, ...recordBase, run_number: runNumber };
      db.mainRuns.push(record);

      const upd = computeStreakUpdate(db.meta, runNumber);
      db.meta.streak = upd.streak;
      db.meta.lastDate = upd.lastDate;
      db.meta.totalSessions = upd.totalSessions;
      saveLocalDb(db);

      const isNewBest = {
        schulte: Boolean(
          payload.schulteCompleted &&
            (prevSummary.best.schulteTimeMs === null || record.schulte_time_ms < prevSummary.best.schulteTimeMs)
        ),
        math: record.math_solved > prevSummary.best.mathScore,
        stroop: record.stroop_correct > prevSummary.best.stroopScore,
      };

      return computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local", {
        runNumber,
        streakNote: upd.streakNote,
        isNewBest,
      });
    },

    async saveBoosterRun(payload) {
      if (!BOOSTER_IDS.has(payload.gameId)) throw new Error("Unknown booster gameId");
      const today = getLocalDateKey();
      const base = {
        game_id: payload.gameId,
        date_key: today,
        created_at: new Date().toISOString(),
        primary_score: safeFloat(payload.primaryScore, 0),
        secondary_metric:
          payload.secondaryMetric === null || payload.secondaryMetric === undefined
            ? null
            : safeFloat(payload.secondaryMetric),
        accuracy: payload.accuracy === null || payload.accuracy === undefined ? null : safeFloat(payload.accuracy),
        duration_ms: safeInt(payload.durationMs),
      };

      if (isCloudReady()) {
        const before = await fetchCloudState(today);
        const prevSummary = computeSummaryFromRows(
          before.mainRows,
          before.boosterRows,
          before.meta,
          before.settings,
          today,
          "firebase"
        );
        const prevBest = prevSummary.best.boosters[payload.gameId];
        const sameDay = before.boosterRows.filter(
          (r) => r.game_id === payload.gameId && r.date_key === today
        );
        const runNumber = sameDay.reduce((m, r) => Math.max(m, r.run_number || 0), 0) + 1;
        const record = { ...base, run_number: runNumber };
        const docRef = await boosterRunsRef().add(record);
        const isNewBest =
          payload.gameId === "reaction"
            ? prevBest === null || (record.primary_score > 0 && record.primary_score < prevBest)
            : prevBest === null || record.primary_score > prevBest;

        return computeSummaryFromRows(
          before.mainRows,
          [...before.boosterRows, { id: docRef.id, ...record }],
          before.meta,
          before.settings,
          today,
          "firebase",
          { runNumber, isNewBest }
        );
      }

      const db = loadLocalDb();
      pruneLocalDb(db, today);
      const prevSummary = computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local");
      const prevBest = prevSummary.best.boosters[payload.gameId];
      const sameDay = db.boosterRuns.filter((r) => r.game_id === payload.gameId && r.date_key === today);
      const runNumber = sameDay.reduce((m, r) => Math.max(m, r.run_number || 0), 0) + 1;
      const record = { id: `loc_b_${Date.now()}`, ...base, run_number: runNumber };
      db.boosterRuns.push(record);
      saveLocalDb(db);

      const isNewBest =
        payload.gameId === "reaction"
          ? prevBest === null || (record.primary_score > 0 && record.primary_score < prevBest)
          : prevBest === null || record.primary_score > prevBest;

      return computeSummaryFromRows(db.mainRuns, db.boosterRuns, db.meta, db.settings, today, "local", {
        runNumber,
        isNewBest,
      });
    },

    async getGraphs(scope) {
      const today = getLocalDateKey();
      const safeScope = scope === "today" ? "today" : "daily";
      let mainRows;
      let boosterRows;

      if (isCloudReady()) {
        const state = await fetchCloudState(today);
        mainRows = state.mainRows;
        boosterRows = state.boosterRows;
      } else {
        const db = loadLocalDb();
        pruneLocalDb(db, today);
        mainRows = db.mainRuns;
        boosterRows = db.boosterRuns;
      }

      if (safeScope === "daily") {
        mainRows = mainRows
          .filter((r) => r.run_number === 1)
          .sort((a, b) => a.date_key.localeCompare(b.date_key));
        boosterRows = boosterRows
          .filter((r) => r.run_number === 1)
          .sort((a, b) => a.date_key.localeCompare(b.date_key));
      } else {
        mainRows = mainRows
          .filter((r) => r.date_key === today)
          .sort((a, b) => a.run_number - b.run_number);
        boosterRows = boosterRows
          .filter((r) => r.date_key === today)
          .sort((a, b) => a.run_number - b.run_number);
      }

      const boosters = { reaction: [], chimp: [], nback: [] };
      for (const r of boosterRows) {
        if (r.game_id in boosters) boosters[r.game_id].push(r);
      }
      return { scope: safeScope, today, main: mainRows, boosters };
    },

    async updateSettings(patch) {
      if (isCloudReady()) {
        const snap = await userDocRef().get();
        const prev = snap.exists ? snap.data().settings || {} : {};
        const next = { ...DEFAULT_SETTINGS, ...prev, ...patch };
        if (!["dual", "hand", "voice"].includes(next.stroopMode)) next.stroopMode = "dual";
        next.voiceGraceMs = Math.min(3500, Math.max(800, Number(next.voiceGraceMs) || 1800));
        next.soundEnabled = Boolean(next.soundEnabled);
        await userDocRef().set({ settings: next }, { merge: true });
        return { settings: next };
      }

      const db = loadLocalDb();
      const next = { ...DEFAULT_SETTINGS, ...db.settings, ...patch };
      if (!["dual", "hand", "voice"].includes(next.stroopMode)) next.stroopMode = "dual";
      next.voiceGraceMs = Math.min(3500, Math.max(800, Number(next.voiceGraceMs) || 1800));
      next.soundEnabled = Boolean(next.soundEnabled);
      db.settings = next;
      saveLocalDb(db);
      return { settings: next };
    },

    async exportJson() {
      const today = getLocalDateKey();
      let payload;
      if (isCloudReady()) {
        const state = await fetchCloudState(today);
        payload = {
          source: "firebase",
          projectId: activeConfig?.projectId,
          exportedAt: new Date().toISOString(),
          meta: state.meta,
          settings: state.settings,
          mainRuns: state.mainRows,
          boosterRuns: state.boosterRows,
        };
      } else {
        const db = loadLocalDb();
        pruneLocalDb(db, today);
        payload = {
          source: "local",
          exportedAt: new Date().toISOString(),
          meta: db.meta,
          settings: db.settings,
          mainRuns: db.mainRuns,
          boosterRuns: db.boosterRuns,
        };
      }
      return { filename: `brain-warmup-backup-${today}.json`, json: JSON.stringify(payload, null, 2) };
    },

    async resetData() {
      const today = getLocalDateKey();
      if (isCloudReady()) {
        const [mainSnap, boosterSnap] = await Promise.all([mainRunsRef().get(), boosterRunsRef().get()]);
        const refs = [...mainSnap.docs.map((d) => d.ref), ...boosterSnap.docs.map((d) => d.ref)];
        for (let i = 0; i < refs.length; i += 450) {
          const batch = firestore.batch();
          refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
        await userDocRef().set({ ...DEFAULT_META, settings: DEFAULT_SETTINGS }, { merge: false });
        return computeSummaryFromRows([], [], DEFAULT_META, DEFAULT_SETTINGS, today, "firebase");
      }

      const empty = {
        meta: { ...DEFAULT_META },
        settings: { ...DEFAULT_SETTINGS },
        mainRuns: [],
        boosterRuns: [],
      };
      saveLocalDb(empty);
      return computeSummaryFromRows([], [], empty.meta, empty.settings, today, "local");
    },
  };

  window.MBA.api = api;
})();

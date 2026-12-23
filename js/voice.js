// Web Speech API wrapper tuned for rapid Stroop ink-color recognition.
// Uses per-trial result/token cursors so a word spoken for trial N never
// leaks into trial N+1.

(() => {
  "use strict";
  window.MBA = window.MBA || {};

const COLOR_ALIASES = {
  red: ["red", "read", "rad", "rid", "led", "bed"],
  blue: ["blue", "blew", "boo", "lou"],
  green: ["green", "grin", "grain", "queen", "clean"],
  yellow: ["yellow", "jello", "yella", "yello", "hello"],
};

function matchColorToken(token) {
  const clean = token.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return null;
  // Exact match takes priority
  for (const color of Object.keys(COLOR_ALIASES)) {
    if (clean === color) return color;
  }
  for (const [color, aliases] of Object.entries(COLOR_ALIASES)) {
    if (aliases.includes(clean)) return color;
  }
  return null;
}

function isSpeechSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

class StroopVoiceEngine {
  constructor({ onColor, onHeard, onStatus } = {}) {
    this.onColor = onColor || (() => {});
    this.onHeard = onHeard || (() => {});
    this.onStatus = onStatus || (() => {});

    this.recognition = null;
    this.active = false;
    this.ready = false;
    this.lastError = null;

    // Cursor tracking: ignore any tokens emitted before the current trial began
    this.resultOffsets = new Map();
    this.lastResults = [];
    this.trialAccepting = false;
    this.restartTimer = null;
  }

  start() {
    if (!isSpeechSupported()) {
      this.lastError = "unsupported";
      this.onStatus("unsupported");
      return false;
    }

    if (this.active) return true;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.active = true;
    this.lastError = null;
    this.resultOffsets.clear();
    this.lastResults = [];
    this._createAndLaunch(SR);
    return true;
  }

  _createAndLaunch(SR) {
    if (!this.active) return;
    try {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.lang = "en-US";

      rec.onstart = () => {
        this.ready = true;
        this.onStatus("listening");
      };

      rec.onerror = (event) => {
        const err = event.error;
        if (err === "not-allowed" || err === "service-not-allowed") {
          this.lastError = "denied";
          this.active = false;
          this.ready = false;
          this.onStatus("denied");
          return;
        }
        if (err === "no-speech" || err === "aborted") {
          return; // Normal during pauses
        }
        this.lastError = err;
        this.onStatus("error");
      };

      rec.onend = () => {
        this.ready = false;
        if (!this.active) return;
        // Continuous mode stops occasionally in Chromium — auto-restart cleanly
        this.resultOffsets.clear();
        this.lastResults = [];
        clearTimeout(this.restartTimer);
        this.restartTimer = setTimeout(() => {
          if (this.active) this._createAndLaunch(SR);
        }, 120);
      };

      rec.onresult = (event) => {
        if (!this.active) return;
        this.lastResults = event.results;
        if (!this.trialAccepting) return;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const primaryText = (result[0]?.transcript || "").trim();
          const words = primaryText.split(/\s+/).filter(Boolean);
          const alreadyConsumed = this.resultOffsets.get(i) || 0;
          if (words.length <= alreadyConsumed) continue;

          const freshWords = words.slice(alreadyConsumed);
          const freshPhrase = freshWords.join(" ");
          this.onHeard(freshPhrase);

          // Check fresh tokens from primary transcript first
          let matched = null;
          for (let w = 0; w < freshWords.length; w++) {
            const c = matchColorToken(freshWords[w]);
            if (c) {
              matched = { color: c, spoken: freshWords[w], consumedTo: alreadyConsumed + w + 1 };
              break;
            }
          }

          // Fallback: check alternative hypotheses for final/interim match
          if (!matched && result.length > 1) {
            for (let a = 1; a < result.length; a++) {
              const altWords = (result[a]?.transcript || "").trim().split(/\s+/).filter(Boolean);
              const altFresh = altWords.slice(alreadyConsumed);
              for (const tok of altFresh) {
                const c = matchColorToken(tok);
                if (c) {
                  matched = { color: c, spoken: tok, consumedTo: words.length };
                  break;
                }
              }
              if (matched) break;
            }
          }

          if (matched) {
            this.resultOffsets.set(i, matched.consumedTo);
            this.trialAccepting = false;
            this.onColor(matched.color, matched.spoken);
            return;
          }
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.active = false;
      this.ready = false;
      this.onStatus("error");
    }
  }

  // Called whenever a new Stroop trial appears so old words are marked consumed
  beginTrial() {
    this.trialAccepting = true;
    for (let i = 0; i < this.lastResults.length; i++) {
      const text = (this.lastResults[i]?.[0]?.transcript || "").trim();
      const count = text ? text.split(/\s+/).filter(Boolean).length : 0;
      this.resultOffsets.set(i, count);
    }
  }

  pauseTrial() {
    this.trialAccepting = false;
  }

  stop() {
    this.active = false;
    this.ready = false;
    this.trialAccepting = false;
    clearTimeout(this.restartTimer);
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
    this.onStatus("idle");
  }
}

  window.MBA.voice = { StroopVoiceEngine, isSpeechSupported };
})();

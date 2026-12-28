"use strict";

const { parseShowlocation } = require("./parseShowlocation");

/**
 * Watch the OS clipboard and keep only matching /showlocation coordinates.
 * Non-matching clipboard text is ignored and never stored.
 */
function createClipboardWatcher({ readText, onFix, intervalMs = 400 }) {
  let lastRaw = null;
  let timer = null;
  let lastFix = null;

  function tick() {
    let text;
    try {
      text = readText();
    } catch {
      return;
    }
    if (typeof text !== "string") return;
    if (text === lastRaw) return;
    lastRaw = text;
    const parsed = parseShowlocation(text);
    if (!parsed.ok) {
      // Do not retain unmatched clipboard contents.
      return;
    }
    lastFix = {
      x: parsed.x,
      y: parsed.y,
      z: parsed.z,
      atMs: Date.now(),
      raw: parsed.raw,
    };
    if (onFix) onFix(lastFix);
  }

  return {
    start() {
      if (timer) return;
      tick();
      timer = setInterval(tick, intervalMs);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    getLastFix() {
      return lastFix;
    },
    _tick: tick,
  };
}

module.exports = { createClipboardWatcher };

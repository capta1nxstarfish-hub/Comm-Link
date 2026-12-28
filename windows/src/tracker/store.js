"use strict";

const fs = require("fs");
const path = require("path");

/**
 * Persist only parsed coordinates and non-location settings.
 * Never write unmatched clipboard text.
 */
function createStore(filePath) {
  function read() {
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return {};
    }
  }

  function write(data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const safe = {
      shipMark: data.shipMark
        ? {
            x: data.shipMark.x,
            y: data.shipMark.y,
            z: data.shipMark.z,
            atMs: data.shipMark.atMs,
            system: data.shipMark.system || null,
            bodyName: data.shipMark.bodyName || null,
            altitude: Number.isFinite(data.shipMark.altitude) ? data.shipMark.altitude : null,
          }
        : null,
      lastFix: data.lastFix
        ? {
            x: data.lastFix.x,
            y: data.lastFix.y,
            z: data.lastFix.z,
            atMs: data.lastFix.atMs,
            system: data.lastFix.system || null,
            bodyName: data.lastFix.bodyName || null,
          }
        : null,
      telemetryPassphrase: data.telemetryPassphrase || "",
    };
    fs.writeFileSync(filePath, JSON.stringify(safe, null, 2));
  }

  return { read, write };
}

module.exports = { createStore };

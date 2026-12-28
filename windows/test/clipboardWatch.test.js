"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { createClipboardWatcher } = require("../src/tracker/clipboardWatch");
const { createStore } = require("../src/tracker/store");
const fs = require("fs");
const os = require("os");
const path = require("path");

describe("clipboard privacy", () => {
  it("keeps only matching coordinate readings", () => {
    let clip = "private chat paste";
    const seen = [];
    const watcher = createClipboardWatcher({
      readText: () => clip,
      onFix: (fix) => seen.push(fix),
    });
    watcher._tick();
    assert.equal(seen.length, 0);
    assert.equal(watcher.getLastFix(), null);

    clip = "Coordinates: x:10 y:20 z:30";
    watcher._tick();
    assert.equal(seen.length, 1);
    assert.equal(seen[0].x, 10);
    assert.equal(watcher.getLastFix().y, 20);
  });

  it("does not persist unmatched clipboard contents", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "commlink-"));
    const file = path.join(dir, "store.json");
    const store = createStore(file);
    store.write({
      shipMark: { x: 1, y: 2, z: 3, atMs: 4, system: "stanton", bodyName: "Cellin" },
      lastFix: { x: 5, y: 6, z: 7, atMs: 8 },
      telemetryPassphrase: "local-only",
      clipboardDump: "should never be written",
    });
    const raw = fs.readFileSync(file, "utf8");
    assert.equal(raw.includes("should never be written"), false);
    assert.equal(raw.includes("clipboardDump"), false);
    const saved = JSON.parse(raw);
    assert.equal(saved.shipMark.x, 1);
    assert.equal(saved.lastFix.z, 7);
  });
});

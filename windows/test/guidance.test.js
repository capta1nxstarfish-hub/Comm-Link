"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { computeGuidance } = require("../src/tracker/guidance");
const { bodyByName, solveMoonCenter } = require("../src/tracker/bodies");

const now = 1_700_000_000_000;

function cellinFix(atMs, extra = {}) {
  return {
    x: -18987611118.8531,
    y: -2709009661.656378,
    z: 380537.923757,
    atMs,
    system: "stanton",
    bodyName: "Cellin",
    ...extra,
  };
}

describe("guidance stale and invalid data", () => {
  it("hides guidance when there is no mark or no fix", () => {
    const noMark = computeGuidance({
      nowMs: now,
      playerFix: cellinFix(now),
      shipMark: null,
      telemetry: null,
    });
    assert.equal(noMark.visible, false);
    assert.equal(noMark.reason, "no-mark");

    const noFix = computeGuidance({
      nowMs: now,
      playerFix: null,
      shipMark: cellinFix(now),
      telemetry: null,
    });
    assert.equal(noFix.visible, false);
    assert.equal(noFix.reason, "no-fix");
  });

  it("shows an exact distance when both readings are fresh", () => {
    const ship = cellinFix(now - 1000);
    const player = cellinFix(now - 500, { x: ship.x + 20900 });
    const result = computeGuidance({
      nowMs: now,
      playerFix: player,
      shipMark: ship,
      telemetry: {
        connected: true,
        heading: 90,
        speed: 0,
        altitude: 120000,
        hierarchy: [
          { display_name: "Stanton" },
          { display_name: "Crusader" },
          { display_name: "Cellin" },
        ],
      },
    });
    assert.equal(result.visible, true);
    assert.equal(result.quality, "exact");
    assert.ok(Math.abs(result.distanceMeters - 20900) < 1);
  });

  it("hides guidance when the player fix is stale and cannot be estimated", () => {
    const result = computeGuidance({
      nowMs: now,
      playerFix: cellinFix(now - 20000),
      shipMark: cellinFix(now - 1000),
      telemetry: { connected: false },
    });
    assert.equal(result.visible, false);
    assert.equal(result.reason, "stale-fix");
  });

  it("hides guidance across star systems", () => {
    const result = computeGuidance({
      nowMs: now,
      playerFix: cellinFix(now, { system: "pyro" }),
      shipMark: cellinFix(now, { system: "stanton" }),
      telemetry: {
        connected: true,
        hierarchy: [{ display_name: "Pyro" }],
      },
    });
    assert.equal(result.visible, false);
    assert.equal(result.reason, "wrong-system");
  });

  it("hides guidance during quantum travel", () => {
    const result = computeGuidance({
      nowMs: now,
      playerFix: cellinFix(now),
      shipMark: cellinFix(now),
      telemetry: {
        connected: true,
        quantumState: 4,
        speed: 200,
        heading: 10,
        hierarchy: [{ display_name: "Stanton" }, { display_name: "Cellin" }],
      },
    });
    assert.equal(result.visible, false);
    assert.equal(result.reason, "quantum");
  });

  it("labels a heading-and-speed update as estimated", () => {
    const ship = cellinFix(now - 2000);
    const player = cellinFix(now - 12000);
    const result = computeGuidance({
      nowMs: now,
      playerFix: player,
      shipMark: ship,
      telemetry: {
        connected: true,
        heading: 0,
        speed: 20,
        vsi: 0,
        altitude: 120000,
        hierarchy: [
          { display_name: "Stanton" },
          { display_name: "Crusader" },
          { display_name: "Cellin" },
        ],
      },
    });
    assert.equal(result.visible, true);
    assert.equal(result.quality, "estimated");
  });
});

describe("moon center", () => {
  it("solves a Cellin center near the sample /showlocation", () => {
    const body = bodyByName("Cellin");
    const point = {
      x: -18987611118.8531,
      y: -2709009661.656378,
      z: 380537.923757,
    };
    const catalog = { x: body.x, y: body.y, z: body.z };
    const catalogDist = Math.hypot(point.x - catalog.x, point.y - catalog.y, point.z - catalog.z);
    const altitude = catalogDist - body.radius;
    const center = solveMoonCenter(point, body, altitude);
    assert.ok(center);
    const dist = Math.hypot(point.x - center.x, point.y - center.y, point.z - center.z);
    assert.ok(Math.abs(dist - (body.radius + 120200)) < 30000);
  });
});

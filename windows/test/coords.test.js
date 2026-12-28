"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  distanceMeters,
  compassBearingDeg,
  rotateAroundBodyZ,
  formatDistance,
} = require("../src/tracker/coords");

describe("distance and compass", () => {
  it("measures straight-line meters between two /showlocation points", () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 3000, y: 4000, z: 0 };
    assert.equal(distanceMeters(a, b), 5000);
  });

  it("does not treat a 20.9 km hop as hundreds of kilometers", () => {
    const ship = { x: -18987611118.8531, y: -2709009661.656378, z: 380537.923757 };
    const player = { x: ship.x + 20900, y: ship.y, z: ship.z };
    const meters = distanceMeters(player, ship);
    assert.ok(Math.abs(meters - 20900) < 0.001);
    assert.ok(meters < 30000);
    assert.equal(formatDistance(meters), "20.9 km");
  });

  it("points north when the target is toward +Z on the equator", () => {
    const center = { x: 0, y: 0, z: 0 };
    const from = { x: 100000, y: 0, z: 0 };
    const to = { x: 100000, y: 0, z: 500 };
    const bearing = compassBearingDeg(from, to, center);
    assert.ok(bearing < 1 || bearing > 359);
  });

  it("points east when the target is toward +Y on the +X equator", () => {
    const center = { x: 0, y: 0, z: 0 };
    const from = { x: 100000, y: 0, z: 0 };
    const to = { x: 100000, y: 500, z: 0 };
    const bearing = compassBearingDeg(from, to, center);
    assert.ok(Math.abs(bearing - 90) < 1);
  });

  it("rotates a parked point around the body Z axis", () => {
    const center = { x: 10, y: 20, z: 0 };
    const point = { x: 110, y: 20, z: 5 };
    const rotated = rotateAroundBodyZ(point, center, Math.PI / 2);
    assert.ok(Math.abs(rotated.x - 10) < 1e-9);
    assert.ok(Math.abs(rotated.y - 120) < 1e-9);
    assert.equal(rotated.z, 5);
  });
});

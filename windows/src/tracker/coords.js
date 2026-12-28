"use strict";

function vec(x, y, z) {
  return { x, y, z };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function length(a) {
  return Math.hypot(a.x, a.y, a.z);
}

function normalize(a) {
  const len = length(a);
  if (!(len > 0)) return null;
  return scale(a, 1 / len);
}

function distanceMeters(a, b) {
  return length(sub(a, b));
}

/** Rotate a system-space point around a body center, about the system +Z axis. */
function rotateAroundBodyZ(point, center, angleRad) {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return {
    x: center.x + dx * c - dy * s,
    y: center.y + dx * s + dy * c,
    z: point.z,
  };
}

/**
 * Compass bearing from `from` to `to` in the local tangent plane of `bodyCenter`.
 * 0° is north (system +Z projected onto the tangent plane), 90° is east.
 */
function compassBearingDeg(from, to, bodyCenter) {
  const up = normalize(sub(from, bodyCenter));
  if (!up) return null;
  const zAxis = { x: 0, y: 0, z: 1 };
  let north = sub(zAxis, scale(up, dot(zAxis, up)));
  north = normalize(north);
  if (!north) {
    // At a pole the Z projection vanishes; fall back to system +X.
    const xAxis = { x: 1, y: 0, z: 0 };
    north = normalize(sub(xAxis, scale(up, dot(xAxis, up))));
    if (!north) return null;
  }
  const east = normalize(cross(north, up));
  if (!east) return null;
  const delta = sub(to, from);
  const eastM = dot(delta, east);
  const northM = dot(delta, north);
  const deg = (Math.atan2(eastM, northM) * 180) / Math.PI;
  return (deg + 360) % 360;
}

function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  if (km < 10) return `${km.toFixed(2)} km`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString("en-US")} km`;
}

function formatBearing(deg) {
  if (!Number.isFinite(deg)) return "—";
  return `${String(Math.round(deg) % 360).padStart(3, "0")}°`;
}

module.exports = {
  vec,
  add,
  sub,
  scale,
  dot,
  cross,
  length,
  normalize,
  distanceMeters,
  rotateAroundBodyZ,
  compassBearingDeg,
  formatDistance,
  formatBearing,
};

"use strict";

/**
 * Alpha 5.0 body catalog. Positions are meters from the system origin
 * (the system QT marker). Planets stay put; moons orbit, so moon centers
 * are re-solved from a fresh /showlocation when possible.
 *
 * Day lengths are sidereal spin periods used only after a body center is
 * validated against the player's coordinates. Unknown spin means no
 * rotation correction.
 */

const BODIES = [
  { name: "Hurston", system: "stanton", type: "planet", x: 12850457093, y: 0, z: 0, radius: 1000000, daySeconds: 8928 },
  { name: "Crusader", system: "stanton", type: "planet", x: -18962176000, y: -2664960000, z: 0, radius: 7450000, daySeconds: 18360 },
  { name: "ArcCorp", system: "stanton", type: "planet", x: 18587664739.85602, y: -22151916920.3126, z: 0, radius: 800000, daySeconds: 11196 },
  { name: "microTech", system: "stanton", type: "planet", x: 22462085252.484795, y: 37185744964.8301, z: 0, radius: 1000000, daySeconds: 14832 },
  { name: "Arial", system: "stanton", type: "moon", parent: "Hurston", x: 12892673308.86082, y: -31476128.840109, z: 0, radius: 344500, daySeconds: 19836 },
  { name: "Aberdeen", system: "stanton", type: "moon", parent: "Hurston", x: 12905757636.431002, y: 40955550.560376, z: 0, radius: 274000, daySeconds: 9360 },
  { name: "Magda", system: "stanton", type: "moon", parent: "Hurston", x: 12792686359.418285, y: -74464580.982047, z: 0, radius: 340833, daySeconds: 6984 },
  { name: "Ita", system: "stanton", type: "moon", parent: "Hurston", x: 12830194715.812735, y: 114913608.600053, z: 0, radius: 325000, daySeconds: 17460 },
  { name: "Cellin", system: "stanton", type: "moon", parent: "Crusader", x: -18987611119.23337, y: -2709009660.70514, z: 0, radius: 260333, daySeconds: 16020 },
  { name: "Daymar", system: "stanton", type: "moon", parent: "Crusader", x: -18930539539.53483, y: -2610158765.498556, z: 0, radius: 295167, daySeconds: 8928 },
  { name: "Yela", system: "stanton", type: "moon", parent: "Crusader", x: -19022916798.927376, y: -2613996151.998472, z: 0, radius: 313000, daySeconds: 6552 },
  { name: "Lyria", system: "stanton", type: "moon", parent: "ArcCorp", x: 18703607171.55599, y: -22121650133.86418, z: 0, radius: 223000, daySeconds: 23148 },
  { name: "Wala", system: "stanton", type: "moon", parent: "ArcCorp", x: 18379649309.867424, y: -22000466768.038277, z: 0, radius: 283833.344, daySeconds: 22752 },
  { name: "Calliope", system: "stanton", type: "moon", parent: "microTech", x: 22398369308.247227, y: 37168840679.01129, z: 0, radius: 240333, daySeconds: 16524 },
  { name: "Clio", system: "stanton", type: "moon", parent: "microTech", x: 22476728220.510056, y: 37091020074.37551, z: 0, radius: 337167, daySeconds: 11700 },
  { name: "Euterpe", system: "stanton", type: "moon", parent: "microTech", x: 22488109735.701077, y: 37081123564.67918, z: 0, radius: 212833, daySeconds: 15408 },
  { name: "Pyro I", system: "pyro", type: "planet", x: 1720027320.817066, y: -8091980530.089989, z: 0, radius: 411700, daySeconds: null },
  { name: "Monox", system: "pyro", type: "planet", x: 9198417196.350693, y: 5310746464.426752, z: 0, radius: 529500, daySeconds: null },
  { name: "Bloom", system: "pyro", type: "planet", x: -8900812464.602503, y: -15417125828.262754, z: 0, radius: 413900, daySeconds: null },
  { name: "Pyro IV", system: "pyro", type: "planet", x: 42614452006.5518, y: -7273027174.254219, z: 0, radius: 321400, daySeconds: null },
  { name: "Pyro V", system: "pyro", type: "planet", x: 42285288387.06547, y: -7454572828.421713, z: 0, radius: 7812300, daySeconds: null },
  { name: "Terminus", system: "pyro", type: "planet", x: -52336519522.54081, y: -43918227841.00922, z: 0, radius: 285000, daySeconds: null },
  { name: "Adir", system: "pyro", type: "moon", parent: "Pyro V", x: 42263800416.26546, y: -7355657928.487138, z: 0, radius: 431000, daySeconds: null },
  { name: "Fairo", system: "pyro", type: "moon", parent: "Pyro V", x: 42403147014.11114, y: -7498534198.338449, z: 0, radius: 392240, daySeconds: null },
  { name: "Fuego", system: "pyro", type: "moon", parent: "Pyro V", x: 42364517620.414696, y: -7328409974.584119, z: 0, radius: 465670, daySeconds: null },
  { name: "Ignis", system: "pyro", type: "moon", parent: "Pyro V", x: 42296899150.63396, y: -7508634261.811099, z: 0, radius: 393170, daySeconds: null },
  { name: "Vatra", system: "pyro", type: "moon", parent: "Pyro V", x: 42216747434.77965, y: -7426185291.82689, z: 0, radius: 365810, daySeconds: null },
  { name: "Vuur", system: "pyro", type: "moon", parent: "Pyro V", x: 42164443774.338264, y: -7582532450.719022, z: 0, radius: 452830, daySeconds: null },
  { name: "Nyx I", system: "nyx", type: "planet", x: 6469339219.762925, y: -3794425469.167467, z: 0, radius: 1000000, daySeconds: null },
  { name: "Delamar", system: "nyx", type: "moon", parent: "Nyx I", x: null, y: null, z: null, radius: 75000, daySeconds: null },
];

const BY_NAME = new Map(BODIES.map((b) => [b.name.toLowerCase(), b]));

const SYSTEM_ALIASES = {
  stanton: "stanton",
  pyro: "pyro",
  nyx: "nyx",
};

function bodyByName(name) {
  if (!name) return null;
  return BY_NAME.get(String(name).trim().toLowerCase()) || null;
}

function normalizeSystem(name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase().replace(/ system$/, "");
  return SYSTEM_ALIASES[key] || null;
}

function systemFromHierarchy(hierarchy) {
  if (!Array.isArray(hierarchy) || hierarchy.length === 0) return null;
  for (const entry of hierarchy) {
    const label = entry.display_name || entry.displayName || entry.id || entry;
    const sys = normalizeSystem(label);
    if (sys) return sys;
  }
  return null;
}

function bodyFromHierarchy(hierarchy) {
  if (!Array.isArray(hierarchy)) return null;
  // Prefer the innermost named planet or moon.
  for (let i = hierarchy.length - 1; i >= 0; i -= 1) {
    const entry = hierarchy[i];
    const label = entry.display_name || entry.displayName || entry.id || "";
    const body = bodyByName(label);
    if (body) return body;
    // Telemetry ids can look like "Stanton2b" — match display names first, then aliases.
    const id = String(entry.id || "");
    for (const candidate of BODIES) {
      if (id.toLowerCase().includes(candidate.name.toLowerCase().replace(/\s+/g, ""))) {
        return candidate;
      }
    }
  }
  return null;
}

function catalogCenter(body) {
  if (!body || body.x == null || body.y == null || body.z == null) return null;
  return { x: body.x, y: body.y, z: body.z };
}

function orbitalRadius(body) {
  if (!body || body.type !== "moon") return null;
  const parent = bodyByName(body.parent);
  const moon = catalogCenter(body);
  const planet = catalogCenter(parent);
  if (!moon || !planet) return null;
  return Math.hypot(moon.x - planet.x, moon.y - planet.y, moon.z - planet.z);
}

/**
 * True when a /showlocation point sits near the catalog body, using
 * altitude when telemetry provides it. Used to accept a static planet
 * center or a moon snapshot that is still close enough.
 */
function catalogCenterFits(point, body, altitudeMeters) {
  const center = catalogCenter(body);
  if (!center || !point) return false;
  const dist = Math.hypot(point.x - center.x, point.y - center.y, point.z - center.z);
  const expected = body.radius + (Number.isFinite(altitudeMeters) ? altitudeMeters : 0);
  const slack = Number.isFinite(altitudeMeters) ? 25000 : Math.max(80000, body.radius * 0.35);
  return Math.abs(dist - expected) <= slack || (altitudeMeters == null && dist <= body.radius + 250000);
}

/**
 * Solve a moon center from a surface/near-surface fix.
 * Assumes the moon stays near z = 0 and keeps a constant orbital radius
 * around its parent planet.
 */
function solveMoonCenter(point, body, altitudeMeters) {
  if (!point || !body || body.type !== "moon") return null;
  const parent = bodyByName(body.parent);
  const parentCenter = catalogCenter(parent);
  const orbit = orbitalRadius(body);
  if (!parentCenter || !orbit) return null;
  const radial = body.radius + (Number.isFinite(altitudeMeters) ? Math.max(0, altitudeMeters) : 0);
  const dz = point.z; // moon center z ≈ 0
  const horizSq = radial * radial - dz * dz;
  if (horizSq < -1000) return null;
  const horiz = Math.sqrt(Math.max(0, horizSq));

  // Intersect circle around player (radius horiz) with circle around parent (radius orbit).
  const dx = point.x - parentCenter.x;
  const dy = point.y - parentCenter.y;
  const d = Math.hypot(dx, dy);
  if (!(d > 0)) return null;
  if (d > orbit + horiz || d < Math.abs(orbit - horiz)) return null;
  const a = (orbit * orbit - horiz * horiz + d * d) / (2 * d);
  const hSq = orbit * orbit - a * a;
  if (hSq < -1) return null;
  const h = Math.sqrt(Math.max(0, hSq));
  const xm = parentCenter.x + (a * dx) / d;
  const ym = parentCenter.y + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;
  const candidates = [
    { x: xm + rx, y: ym + ry, z: 0 },
    { x: xm - rx, y: ym - ry, z: 0 },
  ];
  candidates.sort((p, q) => {
    const dp = Math.hypot(point.x - p.x, point.y - p.y, point.z - p.z);
    const dq = Math.hypot(point.x - q.x, point.y - q.y, point.z - q.z);
    return Math.abs(dp - radial) - Math.abs(dq - radial);
  });
  const best = candidates[0];
  const dist = Math.hypot(point.x - best.x, point.y - best.y, point.z - best.z);
  if (Math.abs(dist - radial) > 30000) return null;
  return best;
}

function resolveBodyCenter(point, body, altitudeMeters) {
  if (!body) return { center: null, source: "none" };
  if (body.type === "moon") {
    const solved = solveMoonCenter(point, body, altitudeMeters);
    if (solved) return { center: solved, source: "solved-moon" };
  }
  if (catalogCenterFits(point, body, altitudeMeters)) {
    return { center: catalogCenter(body), source: "catalog" };
  }
  return { center: null, source: "unverified" };
}

module.exports = {
  BODIES,
  bodyByName,
  normalizeSystem,
  systemFromHierarchy,
  bodyFromHierarchy,
  catalogCenter,
  catalogCenterFits,
  orbitalRadius,
  solveMoonCenter,
  resolveBodyCenter,
};

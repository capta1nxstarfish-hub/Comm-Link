"use strict";

const {
  distanceMeters,
  rotateAroundBodyZ,
  compassBearingDeg,
  add,
  sub,
  scale,
  normalize,
  cross,
  dot,
  formatDistance,
  formatBearing,
} = require("./coords");
const {
  bodyFromHierarchy,
  systemFromHierarchy,
  resolveBodyCenter,
  bodyByName,
} = require("./bodies");

const EXACT_FIX_MS = 8000;
const ESTIMATE_MAX_MS = 45000;
const SHORT_MARK_MS = 15000;
const QT_SPEED_MPS = 2500;
const DRIFT_PROMPT_M = 1500;

function spinAngleRad(body, dtSeconds) {
  if (!body || !body.daySeconds || !Number.isFinite(dtSeconds)) return 0;
  // Prograde spin around system +Z.
  return (2 * Math.PI * dtSeconds) / body.daySeconds;
}

function localFrame(player, bodyCenter) {
  const up = normalize(sub(player, bodyCenter));
  if (!up) return null;
  const zAxis = { x: 0, y: 0, z: 1 };
  let north = normalize(sub(zAxis, scale(up, dot(zAxis, up))));
  if (!north) {
    const xAxis = { x: 1, y: 0, z: 0 };
    north = normalize(sub(xAxis, scale(up, dot(xAxis, up))));
  }
  if (!north) return null;
  const east = normalize(cross(north, up));
  if (!east) return null;
  return { up, north, east };
}

function deadReckon(fix, bodyCenter, headingDeg, speedMps, vsiMps, dtSeconds) {
  if (!fix || !bodyCenter || !Number.isFinite(dtSeconds) || dtSeconds < 0) return null;
  if (!Number.isFinite(headingDeg) || !Number.isFinite(speedMps)) return null;
  const frame = localFrame(fix, bodyCenter);
  if (!frame) return null;
  const heading = (headingDeg * Math.PI) / 180;
  const climb = Number.isFinite(vsiMps) ? vsiMps : 0;
  const horiz = Math.sqrt(Math.max(0, speedMps * speedMps - climb * climb));
  const northM = Math.cos(heading) * horiz * dtSeconds;
  const eastM = Math.sin(heading) * horiz * dtSeconds;
  const upM = climb * dtSeconds;
  return add(
    fix,
    add(scale(frame.north, northM), add(scale(frame.east, eastM), scale(frame.up, upM)))
  );
}

function quantumActive(telemetry) {
  if (!telemetry) return false;
  const state = telemetry.quantumState;
  if (state === 4 || state === "TRAVELING" || state === "QUANTUM_TRAVEL_STATE_TRAVELING") {
    return true;
  }
  return Number.isFinite(telemetry.speed) && telemetry.speed >= QT_SPEED_MPS;
}

function hidden(reason, extra = {}) {
  return {
    visible: false,
    quality: "none",
    reason,
    distanceMeters: null,
    bearingDeg: null,
    distanceText: "—",
    bearingText: "—",
    prompt: extra.prompt || reason,
    ...extra,
  };
}

/**
 * Build the return-to-ship readout.
 *
 * playerFix / shipMark: { x, y, z, atMs, system, bodyName }
 * telemetry: { heading, speed, vsi, altitude, quantumState, hierarchy, atMs, connected }
 */
function computeGuidance({ nowMs, playerFix, shipMark, telemetry }) {
  const now = nowMs || Date.now();

  if (!shipMark) {
    return hidden("no-mark", { prompt: "Park the ship, type /showlocation, then press MARK SHIP." });
  }
  if (!playerFix) {
    return hidden("no-fix", { prompt: "Type /showlocation in chat so Comm-Link can read your position." });
  }

  const telSystem = telemetry ? systemFromHierarchy(telemetry.hierarchy) : null;
  const markSystem = shipMark.system || null;
  const fixSystem = playerFix.system || telSystem || markSystem;
  if (markSystem && fixSystem && markSystem !== fixSystem) {
    return hidden("wrong-system", {
      prompt: `Ship is marked in ${markSystem}, you are in ${fixSystem}. Guidance hidden.`,
    });
  }
  if (markSystem && telSystem && markSystem !== telSystem) {
    return hidden("wrong-system", {
      prompt: `Ship is marked in ${markSystem}, telemetry says ${telSystem}. Guidance hidden.`,
    });
  }

  if (quantumActive(telemetry)) {
    return hidden("quantum", {
      prompt: "Quantum travel in progress. After arrival, type /showlocation.",
    });
  }

  const body =
    (telemetry && bodyFromHierarchy(telemetry.hierarchy)) ||
    bodyByName(playerFix.bodyName) ||
    bodyByName(shipMark.bodyName);

  const altitude = telemetry && Number.isFinite(telemetry.altitude) ? telemetry.altitude : null;
  const playerAge = now - playerFix.atMs;
  const markAge = now - shipMark.atMs;

  let playerPos = { x: playerFix.x, y: playerFix.y, z: playerFix.z };
  let quality = "exact";
  let playerCenterInfo = body ? resolveBodyCenter(playerPos, body, altitude) : { center: null };

  if (playerAge > EXACT_FIX_MS) {
    const canEstimate =
      telemetry &&
      telemetry.connected &&
      Number.isFinite(telemetry.heading) &&
      Number.isFinite(telemetry.speed) &&
      playerCenterInfo.center &&
      playerAge <= ESTIMATE_MAX_MS;
    if (!canEstimate) {
      return hidden("stale-fix", {
        prompt: "Position is stale. Type /showlocation for a fresh reading.",
      });
    }
    const estimated = deadReckon(
      playerPos,
      playerCenterInfo.center,
      telemetry.heading,
      telemetry.speed,
      telemetry.vsi,
      playerAge / 1000
    );
    if (!estimated) {
      return hidden("stale-fix", {
        prompt: "Could not estimate movement. Type /showlocation.",
      });
    }
    playerPos = estimated;
    quality = "estimated";
  }

  let shipPos = { x: shipMark.x, y: shipMark.y, z: shipMark.z };
  const markBody = bodyByName(shipMark.bodyName) || body;
  if (markBody && markAge > SHORT_MARK_MS) {
    const markCenterInfo = resolveBodyCenter(
      { x: shipMark.x, y: shipMark.y, z: shipMark.z },
      markBody,
      shipMark.altitude
    );
    const nowCenterInfo = resolveBodyCenter(playerPos, markBody, altitude);
    if (!markBody.daySeconds || !markCenterInfo.center || !nowCenterInfo.center) {
      return hidden("stale-mark", {
        prompt: "Parked-ship position needs a fresh /showlocation at the ship, then MARK SHIP again.",
      });
    }
    const spun = rotateAroundBodyZ(
      shipPos,
      markCenterInfo.center,
      spinAngleRad(markBody, markAge / 1000)
    );
    // If the moon orbited, move the spun point with the new center.
    shipPos = add(spun, sub(nowCenterInfo.center, markCenterInfo.center));
    if (quality === "exact") quality = "exact";
  } else if (markAge > SHORT_MARK_MS && markBody && markBody.daySeconds) {
    return hidden("stale-mark", {
      prompt: "Could not correct planet rotation. Type /showlocation at the ship and MARK SHIP again.",
    });
  }

  const centerForBearing =
    (body && resolveBodyCenter(playerPos, body, altitude).center) ||
    playerCenterInfo.center;

  const dist = distanceMeters(playerPos, shipPos);
  let bearing = null;
  if (centerForBearing) {
    bearing = compassBearingDeg(playerPos, shipPos, centerForBearing);
  } else {
    // Deep space: bearing from system XY, labeled estimated if used.
    const dx = shipPos.x - playerPos.x;
    const dy = shipPos.y - playerPos.y;
    bearing = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
    if (quality === "exact" && playerAge > EXACT_FIX_MS) quality = "estimated";
  }

  if (quality === "estimated") {
    const drift = Math.max(0, (telemetry.speed || 0) * (playerAge / 1000) * 0.15);
    if (drift > DRIFT_PROMPT_M || playerAge > ESTIMATE_MAX_MS) {
      return hidden("estimate-drift", {
        prompt: "Estimated position has drifted. Type /showlocation.",
        distanceMeters: dist,
      });
    }
  }

  return {
    visible: true,
    quality,
    reason: quality === "exact" ? "exact" : "estimated",
    distanceMeters: dist,
    bearingDeg: bearing,
    distanceText: formatDistance(dist),
    bearingText: formatBearing(bearing),
    prompt:
      quality === "exact"
        ? "Exact reading from /showlocation."
        : "Estimated from heading and speed. Type /showlocation to confirm.",
    bodyName: body ? body.name : null,
    system: fixSystem || markSystem,
    playerAgeMs: playerAge,
    markAgeMs: markAge,
  };
}

module.exports = {
  computeGuidance,
  deadReckon,
  spinAngleRad,
  quantumActive,
  EXACT_FIX_MS,
  ESTIMATE_MAX_MS,
  SHORT_MARK_MS,
};

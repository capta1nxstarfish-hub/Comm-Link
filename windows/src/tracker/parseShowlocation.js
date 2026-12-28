"use strict";

/**
 * Parse Star Citizen /showlocation clipboard text.
 * Expected form:
 *   Coordinates: x:-18987611118.853100 y:-2709009661.656378 z:380537.923757
 * Units are meters from the star-system origin.
 */

const COORD_RE =
  /Coordinates:\s*x:\s*([+-]?\d+(?:\.\d+)?)\s*y:\s*([+-]?\d+(?:\.\d+)?)\s*z:\s*([+-]?\d+(?:\.\d+)?)/i;

const MAX_ABS_METERS = 1e12;

function parseShowlocation(text) {
  if (typeof text !== "string") {
    return { ok: false, reason: "not-text" };
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, reason: "empty" };
  }
  const match = COORD_RE.exec(trimmed);
  if (!match) {
    return { ok: false, reason: "no-match" };
  }
  const x = Number(match[1]);
  const y = Number(match[2]);
  const z = Number(match[3]);
  if (![x, y, z].every(Number.isFinite)) {
    return { ok: false, reason: "not-finite" };
  }
  if ([x, y, z].some((n) => Math.abs(n) > MAX_ABS_METERS)) {
    return { ok: false, reason: "out-of-range" };
  }
  return {
    ok: true,
    x,
    y,
    z,
    raw: match[0],
  };
}

function isShowlocationClipboard(text) {
  return parseShowlocation(text).ok;
}

module.exports = {
  parseShowlocation,
  isShowlocationClipboard,
  COORD_RE,
};

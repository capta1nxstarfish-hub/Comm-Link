"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { parseShowlocation } = require("../src/tracker/parseShowlocation");

describe("parseShowlocation", () => {
  it("parses the Alpha 5.0 clipboard form", () => {
    const text =
      "Coordinates: x:-18987611118.853100 y:-2709009661.656378 z:380537.923757";
    const parsed = parseShowlocation(text);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.x, -18987611118.8531);
    assert.equal(parsed.y, -2709009661.656378);
    assert.equal(parsed.z, 380537.923757);
  });

  it("accepts surrounding whitespace and mixed case", () => {
    const parsed = parseShowlocation(
      "  coordinates: X:1.5 Y:-2 Z:3.25  "
    );
    assert.equal(parsed.ok, true);
    assert.equal(parsed.x, 1.5);
    assert.equal(parsed.y, -2);
    assert.equal(parsed.z, 3.25);
  });

  it("rejects unrelated clipboard text", () => {
    assert.equal(parseShowlocation("hello from chat").ok, false);
    assert.equal(parseShowlocation("").ok, false);
    assert.equal(parseShowlocation(null).ok, false);
    assert.equal(parseShowlocation("Coordinates: x:1 y:2").ok, false);
  });

  it("rejects non-finite or absurd values", () => {
    assert.equal(parseShowlocation("Coordinates: x:NaN y:1 z:2").ok, false);
    assert.equal(
      parseShowlocation("Coordinates: x:1e20 y:1 z:2").ok,
      false
    );
  });
});

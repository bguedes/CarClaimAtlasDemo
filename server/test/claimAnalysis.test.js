import test from "node:test";
import assert from "node:assert/strict";
import { isWrongEnd, needsTireCheck } from "../lib/claimAnalysis.js";

const claim = (title, ...parts) => ({
  title: { en: title },
  damage_location: { en: "" },
  estimated_parts: parts.map((part) => ({ part, action: "repair" })),
});

test("the tires are checked again only when it matters", () => {
  assert.ok(needsTireCheck(claim("Close-up of Front Wheel and Tire")));
  assert.ok(needsTireCheck(claim("Vehicle Overview")));
  assert.ok(needsTireCheck(claim("Wheel Arch Damage", "front_fender")));
  assert.ok(!needsTireCheck(claim("Flat Tire", "wheel")));
  assert.ok(!needsTireCheck(claim("Frontal Collision Damage", "hood")));
});

test("only a clear contradiction between front and rear is corrected", () => {
  const hood = { damage_location: { en: "Front", fr: "Avant" }, estimated_parts: [{ part: "hood" }] };
  const door = { damage_location: { en: "Door", fr: "Portière" }, estimated_parts: [{ part: "door" }] };
  assert.ok(isWrongEnd(hood, "rear"));
  for (const end of ["front", "both", "unclear"]) assert.ok(!isWrongEnd(hood, end));
  assert.ok(!isWrongEnd(door, "rear"));
});

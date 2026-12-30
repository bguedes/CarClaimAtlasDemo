import test from "node:test";
import assert from "node:assert/strict";
import { needsTireCheck } from "./claimAnalysis.js";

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

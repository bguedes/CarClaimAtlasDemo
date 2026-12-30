import test from "node:test";
import assert from "node:assert/strict";
import { damageRank, isHeavy, partsInQuery } from "../lib/heavyDamage.js";

test("words of heavy damage", () => {
  for (const q of ["capot défoncé", "ailes enfoncées", "smashed hood", "porte arrachée", "caved in door"]) {
    assert.ok(isHeavy(q), q);
  }
  for (const q of ["capot rayé", "pare-brise brisé", "scratched hood", "Tesla"]) assert.ok(!isHeavy(q), q);
});

test("parts named in a search", () => {
  assert.deepEqual(partsInQuery("Je cherche les véhicules ayant le capot défoncé"), ["hood"]);
  assert.deepEqual(partsInQuery("smashed hood"), ["hood"]);
  assert.deepEqual(partsInQuery("pare-chocs enfoncé"), ["front_bumper", "rear_bumper"]);
  assert.deepEqual(partsInQuery("voiture détruite"), []);
});

test("a part to replace comes before a part to repair", () => {
  const claim = (severity, ...parts) => ({
    severity,
    estimated_parts: parts.map(([part, action]) => ({ part, action })),
  });
  assert.equal(damageRank(claim("low", ["hood", "replace"]), ["hood"]), 2);
  assert.equal(damageRank(claim("high", ["hood", "repair"], ["door", "replace"]), ["hood"]), 1);
  assert.equal(damageRank(claim("high", ["door", "replace"]), ["hood"]), 0);
  assert.equal(damageRank(claim("high"), []), 2);
});

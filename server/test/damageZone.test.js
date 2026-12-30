import test from "node:test";
import assert from "node:assert/strict";
import { damageZone, isOnlyZone, zonesInQuery } from "../lib/damageZone.js";

const QUERIES = {
  "collision arrière": ["rear"],
  "COLLISION ARRIERE": ["rear"],
  "Tesla pare-chocs arrière": ["rear"],
  "sinistres à l'arrière": ["rear"],
  "rear bumper": ["rear"],
  "back bumper": ["rear"],
  "choc avant": ["front"],
  "à l'avant du véhicule": ["front"],
  "aile avant": ["front"],
  "pare-chocs avant": ["front"],
  "collision frontale": ["front"],
  "front fender": ["front"],
  avant: ["front"],
  "chocs avant et arrière": ["front", "rear"],
  "sinistres avant mardi": [],
  "dégâts avant mardi": [],
  "dégâts avant le 12 mars": [],
  "choc en marche arrière": [],
  "parked in front of a house": [],
  "give me back the claims": [],
  "pare-brise brisé": [],
};
for (const [query, zones] of Object.entries(QUERIES)) {
  test(`zone in search: ${query}`, () => assert.deepEqual(zonesInQuery(query), zones));
}

test("zone of a claim, from its location or its parts", () => {
  const claim = (en, fr, ...parts) => ({
    damage_location: { en, fr },
    estimated_parts: parts.map((part) => ({ part, action: "repair" })),
  });
  assert.deepEqual(damageZone(claim("Rear bumper", "Pare-chocs arrière")), ["rear"]);
  assert.deepEqual(damageZone(claim("Windshield", "Pare-brise", "windshield")), ["front"]);
  assert.deepEqual(damageZone(claim("Fender", "Aile", "front_fender", "rear_quarter_panel")), ["front", "rear"]);
  assert.deepEqual(damageZone(claim("Door", "Portière", "door")), []);
  assert.deepEqual(damageZone({}), []);
});

test("a side alone is not a damage", () => {
  assert.ok(isOnlyZone("arrière"));
  assert.ok(!isOnlyZone("collision arrière"));
});

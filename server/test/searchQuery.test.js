import test from "node:test";
import assert from "node:assert/strict";
import { mentions, parseSearch } from "../lib/searchQuery.js";
import { CUSTOMERS } from "../data/demoData.js";

const parse = (query) => {
  const { people, ...rest } = parseSearch(query, CUSTOMERS);
  return { people: people.map((p) => p.name), ...rest };
};
const expected = (fields) => ({ people: [], brands: [], models: [], damage: "", ...fields });

const CASES = {
  "donne moi les sinistres concernant les modèles de voiture Teslas": { brands: ["Tesla"] },
  "show me all the claims about Tesla cars": { brands: ["Tesla"] },
  "TESLA pare-chocs arrière": { brands: ["Tesla"], damage: "pare chocs arrière" },
  "Model Y": { models: ["Model Y"] },
  "les Clio": { models: ["Clio 5"] },
  "BMW Série 3": { brands: ["BMW"], models: ["Série 3"] },
  "sinistres VW": { brands: ["Volkswagen"] },
  Ferrari: { brands: ["Ferrari"] },
  "les sinistres de Morgan Dubois": { people: ["Morgan Dubois"] },
  "sinistres de Dubois": { people: ["Morgan Dubois"] },
  "Petit choc à l'avant": { damage: "Petit choc avant" },
  "sinistres de Petit": { people: ["Sacha Petit"] },
  "pare-brise brisé": { damage: "pare brise brisé" },
  "Land Rover rayée": { brands: ["Land Rover"], damage: "rayée" },
  "Je cherche les véhicules ayant le capot défoncé": { damage: "capot défoncé" },
  "?": {},
  "tous les sinistres": {},
};
for (const [query, fields] of Object.entries(CASES)) {
  test(`search: ${query}`, () => assert.deepEqual(parse(query), expected(fields)));
}

test("mentions matches whole words only", () => {
  assert.ok(mentions("Dommages sur une Toyota Camry", "Toyota"));
  assert.ok(!mentions("Affordable", "Ford"));
});

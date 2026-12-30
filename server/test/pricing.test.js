import test from "node:test";
import assert from "node:assert/strict";
import { estimateRepair } from "../lib/pricing.js";
import { BRAND_RATES, CUSTOMERS, PART_PRICES, partsOfBrand } from "../data/demoData.js";

const estimate = (parts, coefficient) => estimateRepair(parts, PART_PRICES, coefficient);
const coefficientOf = (brand) => BRAND_RATES.find((b) => b._id === brand).coefficient;

// Fitted windshield, euromotor.fr, 2026
const RANGES = {
  "Clio 5": [350, 500],
  208: [400, 600],
  "Yaris Cross": [450, 700],
  "Golf 8": [550, 900],
  "Série 3": [700, 1200],
  "Model Y": [900, 1600],
};

for (const { vehicle } of CUSTOMERS) {
  test(`windshield of a ${vehicle.brand} ${vehicle.model} is in the published range`, () => {
    const { cost_estimate } = estimate(
      [{ part: "windshield", action: "replace" }],
      coefficientOf(vehicle.brand)
    );
    const [min, max] = RANGES[vehicle.model];
    assert.ok(cost_estimate >= min && cost_estimate <= max, `${cost_estimate} €`);
  });
}

test("glass is always replaced", () => {
  const { cost_breakdown } = estimate([{ part: "windshield", action: "repair" }]);
  assert.equal(cost_breakdown[0].action, "replace");
});

test("the brand changes the parts, not the labour", () => {
  const parts = [{ part: "hood", action: "repair" }];
  assert.equal(estimate(parts, 2.3).cost_estimate, estimate(parts).cost_estimate);
});

test("a part listed twice is counted once, and replaced if either says so", () => {
  const { cost_breakdown } = estimate([
    { part: "door", action: "replace" },
    { part: "door", action: "repair" },
  ]);
  assert.equal(cost_breakdown.length, 1);
  assert.equal(cost_breakdown[0].action, "replace");
});

test("repairing a repairable part never costs more than replacing it", () => {
  for (const { _id, repair_hours } of PART_PRICES) {
    if (repair_hours === null) continue;
    const cost = (action) => estimate([{ part: _id, action }]).cost_estimate;
    assert.ok(cost("repair") < cost("replace"), _id);
  }
});

test("a Tesla has no grille to replace, other brands do", () => {
  const parts = [{ part: "hood", action: "replace" }, { part: "grille", action: "replace" }];
  assert.deepEqual(partsOfBrand(parts, "Tesla"), [parts[0]]);
  assert.deepEqual(partsOfBrand(parts, "BMW"), parts);
});

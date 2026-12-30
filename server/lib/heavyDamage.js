// "capot défoncé", "smashed bumper": the worst damage must come first. Similarity
// between texts ignores it, but the verdict on each part (repair or replace) tells it.

import { PART_PRICES } from "../data/demoData.js";
import { mentions, normalize } from "./searchQuery.js";

const HEAVY =
  /\b(?:(?:defonc|enfonc|detrui|ecras|broy|arrach|pulveris|demoli|smash|crush|destroy|wreck|crumpl)\w*|caved in)\b/;

export const isHeavy = (query) => HEAVY.test(normalize(query));

// Everyday words that are not the label of a part in the price list
const ALIASES = {
  aile: ["front_fender", "rear_quarter_panel"],
  "pare-chocs": ["front_bumper", "rear_bumper"],
  "pare-choc": ["front_bumper", "rear_bumper"],
  bumper: ["front_bumper", "rear_bumper"],
  fender: ["front_fender"],
  "quarter panel": ["rear_quarter_panel"],
  coffre: ["trunk_lid"],
  hayon: ["trunk_lid"],
  trunk: ["trunk_lid"],
  tailgate: ["trunk_lid"],
  porte: ["door"],
  toit: ["roof"],
  vitre: ["side_window"],
  jante: ["wheel"],
};

export function partsInQuery(query) {
  const parts = PART_PRICES.filter(({ label }) =>
    Object.values(label).some((name) => mentions(query, name))
  ).map(({ _id }) => _id);
  for (const [word, codes] of Object.entries(ALIASES)) {
    if (mentions(query, word)) parts.push(...codes);
  }
  return [...new Set(parts)];
}

const SEVERITY = { low: 0, medium: 1, high: 2 };

// Higher = worse. With parts in the search, only those parts count: a smashed door
// does not make the scratched hood of the same car a better answer.
export function damageRank(claim, parts) {
  if (parts.length === 0) return SEVERITY[claim.severity] ?? 0;
  const actions = (claim.estimated_parts ?? [])
    .filter(({ part }) => parts.includes(part))
    .map(({ action }) => action);
  return actions.includes("replace") ? 2 : actions.length > 0 ? 1 : 0;
}

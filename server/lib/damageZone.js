// Front or rear of the vehicle. Vectors cannot tell them apart ("front collision" and
// "rear collision" mean nearly the same), so the search filters on this exact value.
// No npm dependency on purpose: init/ imports this file too.

const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const FRONT_PARTS = [
  "front_bumper", "front_fender", "front_structure", "hood", "headlight", "fog_light", "grille", "windshield",
];
const REAR_PARTS = [
  "rear_bumper", "rear_quarter_panel", "rear_structure", "rear_window", "trunk_lid", "tail_light",
];

// ["front"], ["rear"], both, or [] when nothing says it (a door, a side window...)
export function damageZone({ damage_location, estimated_parts = [] }) {
  const location = plain(`${damage_location?.en ?? ""} ${damage_location?.fr ?? ""}`);
  const damaged = (parts) => estimated_parts.some(({ part }) => parts.includes(part));
  const zones = [];
  if (/\b(front|frontal\w*|avant)\b/.test(location) || damaged(FRONT_PARTS)) zones.push("front");
  if (/\b(rear|back|arrieres?)\b/.test(location) || damaged(REAR_PARTS)) zones.push("rear");
  return zones;
}

// "avant" also means "before": it is a side only after a part or an impact ("aile avant",
// "à l'avant"), or alone, and never in front of a date ("dégâts avant mardi").
const BEFORE_AVANT =
  "l|d|en|chocs?|collisions?|impacts?|accidents?|accrochages?|degats?|dommages?|rayures?|ailes?|phares?|feux?|" +
  "portieres?|portes?|roues?|pneus?|jantes?|vitres?|parties?|zones?|cotes?|faces?|structures?|antibrouillards?|et|ou";
const DATE =
  "\\d+|le|la|les|l|ce|cette|hier|aujourd|demain|midi|minuit|que|qu|de|d|lundi|mardi|mercredi|jeudi|vendredi|" +
  "samedi|dimanche|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|noel";

const FRONT = new RegExp(
  `\\bfrontal\\w*\\b|(?<!\\bin )\\bfront\\b|^avant$|\\b(?:${BEFORE_AVANT}) avant\\b(?! (?:${DATE})\\b)`
);
// Not "marche arrière" (reversing), nor "come back"
const REAR = /(?<!\bmarche )\barrieres?\b|\brear\b|\bback (?:bumper|door|window|wheel|tire|tyre|light|end|side|of)\b/;

export function zonesInQuery(query) {
  const text = plain(query);
  const zones = [];
  if (FRONT.test(text)) zones.push("front");
  if (REAR.test(text)) zones.push("rear");
  return zones;
}

// "sinistres à l'arrière": a side, but no damage to compare
export const isOnlyZone = (damage) =>
  plain(damage).split(" ").every((word) => /^(avant|arrieres?|front|rear|frontal\w*)$/.test(word));

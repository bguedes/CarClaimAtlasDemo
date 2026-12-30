// Shared by the API (server/) and the dataset scripts (init/).
// No npm dependency on purpose: init/ imports this file without server/node_modules.

import { damageZone } from "./damageZone.js";
import { PART_PRICES } from "../data/demoData.js";

const OLLAMA_BASE_URL = () => process.env.OLLAMA_BASE_URL || "http://localhost:11434";
export const LLM_MODEL = () => process.env.LLM_MODEL || "gemma4:12b";
export const EMBEDDING_MODEL = () => process.env.EMBEDDING_MODEL || "bge-m3";

const text = { type: "string" };
const bilingual = {
  type: "object",
  properties: { en: text, fr: text },
  required: ["en", "fr"],
};

const VERDICTS = ["not_visible", "intact", "repair", "replace"];

const CLAIM_SCHEMA = {
  type: "object",
  properties: {
    title: bilingual,
    description: bilingual,
    severity: { type: "string", enum: ["low", "medium", "high"] },
    damage_location: bilingual,
    // A verdict on every part, instead of a free list from which the model
    // sometimes forgets a part: the cost would change between two analyses
    parts: {
      type: "object",
      properties: Object.fromEntries(
        PART_PRICES.map((p) => [p._id, { type: "string", enum: VERDICTS }])
      ),
      required: PART_PRICES.map((p) => p._id),
    },
  },
  required: ["title", "description", "severity", "damage_location", "parts"],
};

// The model is unreliable on left/right, so it must not state a side:
// the photo shows it to the claims handler.
const PROMPT = `You are an automotive damage assessment expert. Analyze this vehicle accident image and respond in JSON.

Give title, description and damage_location in both English ("en") and French ("fr"). Both versions state the same facts. The French must be natural and use the vocabulary of a French insurance adjuster: fender = aile avant, quarter panel = aile arrière, bumper = pare-chocs, headlight = phare, tail light = feu arrière, hood = capot, windshield = pare-brise, rear window = lunette arrière, trunk lid = coffre, tailgate = hayon, grille = calandre, wheel arch = passage de roue, side mirror = rétroviseur, door = portière.

First decide whether the photo shows the front or the rear of the vehicle. A spoiler, a trunk lid, red lights or a third brake light mean the rear: the glass is then the rear window, not the windshield, and the panel below it is the trunk lid, not the hood. A steering wheel or dashboard close behind the glass, or two wipers at its base, mean the front: the glass is then the windshield.

The description (3 to 5 sentences) covers: damaged area (front/rear, upper/lower), type of damage (deformation, scratches, cracks, breakage, detachment), extent, affected parts, structural vs cosmetic damage, and impact on safety or functionality. Describe only what is visible; if something cannot be determined from the photo, say so instead of guessing.

Never mention left, right, driver side or passenger side, in either language.

parts gives a verdict on every part. Check them one by one on the photo:
- not_visible: outside the photo, hidden, or impossible to judge. This is the usual answer for most parts
- intact: visible and undamaged
- repair: scratches, paint damage or a light dent
- replace: broken, torn, cracked or heavily deformed part
front_structure and rear_structure are not_visible unless you clearly see a bent metal beam or frame rail. Torn panels, dark gaps, exposed plastic and hanging trim are not structure.
grille is not_visible unless the car has a separate grille and that grille itself is broken: an opening in the bumper is part of the bumper. fog_light is not_visible unless you see a broken lamp. Do not guess hidden damage. Every part described as damaged must be repair or replace here.

Severity:
- low: superficial cosmetic damage, vehicle drivable
- medium: moderate damage affecting aesthetics or minor functionalities
- high: structural damage, safety concerns, vehicle potentially immobilized`;

async function ollama(path, body) {
  const response = await fetch(`${OLLAMA_BASE_URL()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Ollama ${path} failed (${response.status}): ${data.error || "unknown error"}`);
  }
  return data;
}

// The main analysis sometimes takes the rear for the front: a dented quarter panel
// becomes a hood. Listing the clues before answering avoids it.
const END_PROMPT = `Which end of the vehicle does this photo show? Look for these clues before answering:
- front: headlight (clear glass with a bulb or reflector inside), grille, hood, windshield with wipers, side mirror, steering wheel
- rear: tail light (red glass, sometimes with a white or orange part), fuel filler flap (round or square outline on a side panel), trunk lid, spoiler, exhaust pipe, rear window
A panel next to a red light or to a fuel filler flap is a rear quarter panel, never a hood or a front fender.
clues: list the clues you actually see, and where. end: front, rear, both if there are clues of the two ends, or unclear if there is no clue.`;

// Asked only when the first answer contradicts the claim: the first question often takes
// a fog light for a fuel flap. Of its 21 contradictions on the example photos, 16 could be
// judged by eye: the claim was wrong in 7. This question confirmed 5 of them, and none of
// the 9 others.
const END_CONFIRMATION = `Which end of the vehicle does this photo show? Look at the lamps first, even those cut off by the edge of the photo:
- front: headlight (large lamp with clear glass), fog light (small round lamp or its dark recess in the bumper), separate all-orange turn signal at the corner, grille, windshield with wipers, side mirror
- rear: lamp or reflector with red or red-orange glass, often around a clear part, trunk lid, spoiler, exhaust pipe, tow bar
clues: describe each lamp of the vehicle (color of the glass, shape, position in the photo), then the other clues you actually see. Red body paint is not a lamp, and a line between two panels is not a clue.
end: front, rear, both if there are clues of the two ends, or unclear if there is no clue.`;

const END_SCHEMA = {
  type: "object",
  properties: { clues: text, end: { type: "string", enum: ["front", "rear", "both", "unclear"] } },
  required: ["clues", "end"],
};

export const END_FACTS = {
  front:
    "this photo shows the front of the vehicle. Its panels are the hood, the front fender or the front bumper, never the trunk lid, the rear quarter panel or the rear bumper; its large glass is the windshield, its lights are headlights",
  rear:
    "this photo shows the rear of the vehicle. Its panels are the trunk lid, the rear quarter panel or the rear bumper, never the hood, the front fender or the front bumper; its large glass is the rear window, its lights are tail lights",
};

// The end shown in the photo when the claim is about the other one, otherwise null
async function findWrongEnd(base64Image, analysis) {
  let end = null;
  for (const prompt of [END_PROMPT, END_CONFIRMATION]) {
    ({ end } = await askAboutImage(base64Image, prompt, END_SCHEMA));
    if (!isWrongEnd(analysis, end)) return null;
  }
  return end;
}

// Only a clear contradiction: the claim is all at one end, the photo shows the other
export const isWrongEnd = (analysis, end) => {
  const zones = damageZone(analysis);
  return zones.length === 1 && end in END_FACTS && zones[0] !== end;
};

// The main analysis often calls a flat tire normal. Asked about the tires only, the
// model sees it, as long as it first says whether the ground contact is in the photo.
const TIRE_PROMPT = `Look only at the tires of the vehicle in this photo.
A tire is flat when its lower part is squashed on the ground: the sidewall bulges or folds at the bottom, and the rim is much closer to the ground than to the top of the tire. A tire that is round down to the ground is normal.
ground_contact: is the place where a tire touches the ground clearly visible in the photo? If it is cut off by the edge of the photo, hidden or in the dark, answer false.
observation: one sentence comparing the height of rubber below the rim with the height above or beside it.
tire: not_visible if ground_contact is false, otherwise normal or flat. If in doubt, normal.`;

const TIRE_SCHEMA = {
  type: "object",
  properties: {
    ground_contact: { type: "boolean" },
    observation: text,
    tire: { type: "string", enum: ["not_visible", "normal", "flat"] },
  },
  required: ["ground_contact", "observation", "tire"],
};

export const FLAT_TIRE =
  "a tire is flat. Say it in the title and the description (flat tire = pneu à plat), never call that tire normal, and give wheel the verdict replace. Severity is at least medium, as the vehicle cannot be driven";

const isDamaged = ({ estimated_parts }, part) => estimated_parts.some((p) => p.part === part);

// Only when it matters, as this second look takes a few seconds and can be wrong too
export const needsTireCheck = (analysis) =>
  !isDamaged(analysis, "wheel") &&
  (analysis.estimated_parts.length === 0 ||
    /\b(wheel|tire|tyre)/i.test(`${analysis.title.en} ${analysis.damage_location.en}`));

export async function analyzeImage(base64Image) {
  const analysis = await describeClaim(base64Image, PROMPT);

  const facts = [];
  const end = await findWrongEnd(base64Image, analysis);
  if (end) facts.push(END_FACTS[end]);
  let isFlat = false;
  if (needsTireCheck(analysis)) {
    isFlat = (await askAboutImage(base64Image, TIRE_PROMPT, TIRE_SCHEMA)).tire === "flat";
    if (isFlat) facts.push(FLAT_TIRE);
  }
  if (facts.length === 0) return analysis;

  const corrected = await describeWithFacts(base64Image, facts);
  if (isFlat && !isDamaged(corrected, "wheel")) {
    corrected.estimated_parts.push({ part: "wheel", action: "replace" });
  }
  return corrected;
}

export const describeWithFacts = (base64Image, facts) =>
  describeClaim(
    base64Image,
    `${PROMPT}\n\nA close check of this photo has established what follows. Take it as a fact:\n${facts
      .map((fact) => `- ${fact}.`)
      .join("\n")}`
  );

async function describeClaim(base64Image, prompt) {
  const { parts, ...analysis } = await askAboutImage(base64Image, prompt, CLAIM_SCHEMA);
  const estimated_parts = Object.entries(parts)
    .filter(([, verdict]) => verdict === "repair" || verdict === "replace")
    .map(([part, action]) => ({ part, action }));
  return { ...analysis, estimated_parts };
}

async function askAboutImage(base64Image, prompt, format) {
  const data = await ollama("/api/generate", {
    model: LLM_MODEL(),
    prompt,
    images: [base64Image],
    format,
    think: false,
    stream: false,
    keep_alive: "10m",
    // As repeatable as possible: the same photo should give the same parts and cost
    options: { temperature: 0, seed: 1, num_ctx: 4096, num_predict: 1500 },
  });
  if (data.done_reason === "length") {
    throw new Error("The model answer was truncated");
  }
  return JSON.parse(data.response);
}

export async function embedText(input) {
  const data = await ollama("/api/embed", {
    model: EMBEDDING_MODEL(),
    input,
    keep_alive: "10m",
  });
  return data.embeddings[0];
}

// One vector per claim, covering both languages.
export const embedDescription = (description) =>
  embedText(`${description.en}\n${description.fr}`);

export const VECTOR_INDEX = {
  name: "semantic_search_description",
  type: "vectorSearch",
  definition: {
    fields: [
      { type: "vector", path: "embedding", numDimensions: 1024, similarity: "dotProduct" },
      { type: "filter", path: "damage_zone" }, // see damageZone.js
    ],
  },
};

export const TEXT_INDEX = {
  name: "description_index",
  definition: {
    mappings: {
      dynamic: false,
      fields: {
        damage_zone: { type: "token" },
        description: {
          type: "document",
          fields: {
            en: { type: "string", analyzer: "lucene.english" },
            fr: { type: "string", analyzer: "lucene.french" },
          },
        },
      },
    },
  },
};

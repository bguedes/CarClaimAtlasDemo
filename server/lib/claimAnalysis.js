// Shared by the API (server/) and the dataset scripts (init/).
// No npm dependency on purpose: init/ imports this file without server/node_modules.

import { PART_PRICES } from "./demoData.js";

const OLLAMA_BASE_URL = () => process.env.OLLAMA_BASE_URL || "http://localhost:11434";
export const LLM_MODEL = () => process.env.LLM_MODEL || "gemma4:12b";
export const EMBEDDING_MODEL = () => process.env.EMBEDDING_MODEL || "bge-m3";

export const DAMAGE_SIDES = ["left", "right", "center"];

const text = { type: "string" };
const bilingual = {
  type: "object",
  properties: { en: text, fr: text },
  required: ["en", "fr"],
};

const CLAIM_SCHEMA = {
  type: "object",
  properties: {
    title: bilingual,
    description: bilingual,
    severity: { type: "string", enum: ["low", "medium", "high"] },
    damage_location: bilingual,
    estimated_parts: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          part: { type: "string", enum: PART_PRICES.map((p) => p._id) },
          action: { type: "string", enum: ["repair", "replace"] },
        },
        required: ["part", "action"],
      },
    },
  },
  required: ["title", "description", "severity", "damage_location", "estimated_parts"],
};

// The model is unreliable on left/right, so it must not state a side:
// the claimant picks it in the UI (damage_side).
const PROMPT = `You are an automotive damage assessment expert. Analyze this vehicle accident image and respond in JSON.

Give title, description and damage_location in both English ("en") and French ("fr"). Both versions state the same facts. The French must be natural and use the vocabulary of a French insurance adjuster: fender = aile avant, quarter panel = aile arrière, bumper = pare-chocs, headlight = phare, tail light = feu arrière, hood = capot, windshield = pare-brise, rear window = lunette arrière, trunk lid = coffre, tailgate = hayon, grille = calandre, wheel arch = passage de roue, side mirror = rétroviseur, door = portière.

First decide whether the photo shows the front or the rear of the vehicle. A spoiler, a trunk lid, red lights or a third brake light mean the rear: the glass is then the rear window, not the windshield, and the panel below it is the trunk lid, not the hood. A steering wheel or dashboard close behind the glass, or two wipers at its base, mean the front: the glass is then the windshield.

The description (3 to 5 sentences) covers: damaged area (front/rear, upper/lower), type of damage (deformation, scratches, cracks, breakage, detachment), extent, affected parts, structural vs cosmetic damage, and impact on safety or functionality. Describe only what is visible; if something cannot be determined from the photo, say so instead of guessing.

Never mention left, right, driver side or passenger side, in either language.

estimated_parts lists each part that is visibly damaged, once, with the action:
- repair: scratches, paint damage or a light dent
- replace: broken, torn, cracked or heavily deformed part
Use front_structure or rear_structure only if deformation behind the body panels is visible. Do not list undamaged parts, and do not guess hidden damage. These parts must match the description.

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

export async function analyzeImage(base64Image) {
  const data = await ollama("/api/generate", {
    model: LLM_MODEL(),
    prompt: PROMPT,
    images: [base64Image],
    format: CLAIM_SCHEMA,
    think: false,
    stream: false,
    keep_alive: "10m",
    options: { temperature: 0.2, num_ctx: 4096, num_predict: 1500 },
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
    ],
  },
};

export const TEXT_INDEX = {
  name: "description_index",
  definition: {
    mappings: {
      dynamic: false,
      fields: {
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

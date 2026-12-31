import asyncHandler from "../middleware/asyncHandler.js";
import { ObjectId } from "mongodb";
import {
  TEXT_INDEX,
  VECTOR_INDEX,
  analyzeImage,
  embedDescription,
  embedText,
} from "../lib/claimAnalysis.js";
import { damageZone, isOnlyZone, zonesInQuery } from "../lib/damageZone.js";
import { fusionScore, placeAmong, ranksOf } from "../lib/fusion.js";
import { damageRank, isHeavy, partsInQuery } from "../lib/heavyDamage.js";
import { estimateRepair } from "../lib/pricing.js";
import { mentions, parseSearch } from "../lib/searchQuery.js";
import { BRAND_RATES, CUSTOMERS, PART_PRICES, partsOfBrand } from "../data/demoData.js";

// Import de la configuration de la base de données
let db, customersCollection, partPricesCollection, brandRatesCollection;
let vehicleDamageCollection, unhandledClaimsCollection;

// Fonction d'initialisation des collections (appelée depuis db.js)
export const initializeCollections = async (
  database,
  vehicleCollection,
  claimsCollection
) => {
  db = database;
  vehicleDamageCollection = vehicleCollection;
  unhandledClaimsCollection = claimsCollection;
  customersCollection = db.collection("customers");
  partPricesCollection = db.collection("part_prices");
  brandRatesCollection = db.collection("brand_rates");

  // Ajoute les données de démo manquantes, sans écraser les valeurs modifiées
  await addMissing(customersCollection, CUSTOMERS);
  await addMissing(partPricesCollection, PART_PRICES);
  await addMissing(brandRatesCollection, BRAND_RATES);
  await addMissingZones(vehicleDamageCollection);
  await addMissingZones(unhandledClaimsCollection);
  await updateOldIndexes();
};

const addMissing = (collection, documents) =>
  collection.bulkWrite(
    documents.map(({ _id, ...fields }) => ({
      updateOne: { filter: { _id }, update: { $setOnInsert: fields }, upsert: true },
    }))
  );

// Coût calculé à partir du catalogue et de la marque du véhicule assuré
async function estimateForCustomer(customer, estimatedParts) {
  const [partPrices, brandRate] = await Promise.all([
    partPricesCollection.find().toArray(),
    brandRatesCollection.findOne({ _id: customer.vehicle.brand }),
  ]);
  return estimateRepair(estimatedParts, partPrices, brandRate?.coefficient);
}

// Sinistres enregistrés avant l'ajout du côté : le compléter, sinon le filtre les cacherait
const addMissingZones = async (collection) => {
  const claims = await collection
    .find({ damage_zone: { $exists: false } }, { projection: { damage_location: 1, estimated_parts: 1 } })
    .toArray();
  if (claims.length === 0) return;
  await collection.bulkWrite(
    claims.map((claim) => ({
      updateOne: { filter: { _id: claim._id }, update: { $set: { damage_zone: damageZone(claim) } } },
    }))
  );
  console.log(`Front/rear side added to ${claims.length} claims`);
};

// Index créés avant l'ajout du côté : le filtre y échouerait. Un index absent reste absent (README).
const updateOldIndexes = async () => {
  try {
    const existing = await vehicleDamageCollection.listSearchIndexes().toArray();
    for (const { name, definition } of [VECTOR_INDEX, TEXT_INDEX]) {
      const old = existing.find((index) => index.name === name);
      if (!old || JSON.stringify(old.latestDefinition).includes("damage_zone")) continue;
      await vehicleDamageCollection.updateSearchIndex(name, definition);
      console.log(`Search index ${name} updated with the front/rear filter`);
    }
  } catch (error) {
    console.warn("Could not check the search indexes:", error.message);
  }
};

const findCustomer = (id) =>
  typeof id === "string" ? customersCollection.findOne({ _id: id }) : null;

// @desc List the demo policyholders
// @route GET /api/customers
// @access Public
const getCustomers = asyncHandler(async (req, res) => {
  const result = await customersCollection.find().sort({ _id: 1 }).toArray();
  res.status(200).json({ success: true, result });
});

// @desc Create a car claim with image analysis
// @route POST /api/createClaim
// @access Public
const createClaim = asyncHandler(async (req, res) => {
  try {
    // Vérification de la connexion à la base de données
    if (!vehicleDamageCollection) {
      return res.status(503).json({ 
        success: false,
        error: 'Database not connected' 
      });
    }

    const customer = await findCustomer(req.body.customer_id);
    if (!customer) {
      return res.status(400).json({ success: false, error: "Unknown customer_id" });
    }
    if (typeof req.body.image !== "string") {
      return res.status(400).json({ success: false, error: "Missing image" });
    }
    const base64Image = req.body.image.replace(/^data:[^,]*,/, "");

    // 1. Analyser l'image (titre et description en anglais et en français)
    const imageAnalysis = await analyzeImage(base64Image);
    const { description, severity, title, damage_location } = imageAnalysis;
    const estimated_parts = partsOfBrand(imageAnalysis.estimated_parts, customer.vehicle.brand);

    console.log('Image analysis completed:', { description, severity, title });

    // 2. Générer l'embedding pour la description
    const embedding = await embedDescription(description);
    console.log('Generated embedding for description');

    // 3. Recherche vectorielle pour trouver des réclamations similaires
    const pipeline = [
      {
        $vectorSearch: {
          index: "semantic_search_description",
          path: "embedding",
          queryVector: embedding,
          numCandidates: 200,
          limit: 3,
        },
      },
      {
        $project: {
          _id: 0,
          description: 1,
          severity: 1,
          score: { $meta: "vectorSearchScore" },
          cost_estimate: 1,
        },
      },
    ];

    let searchResult = [];
    try {
      searchResult = await vehicleDamageCollection.aggregate(pipeline).toArray();
      console.log(`Found ${searchResult.length} similar claims`);
    } catch (err) {
      console.log("Error occurred while executing vector search:", err.message);
      // Continue sans les résultats similaires
    }

    // 4. Calculer le coût
    const estimate = await estimateForCustomer(customer, estimated_parts);

    // 5. Réponse de succès (format compatible avec votre frontend)
    res.status(200).json({
      title,
      description,
      severity,
      damage_location,
      estimated_parts,
      ...estimate,
      customer,
      embedding,
      similar_claims: searchResult
    });

  } catch (error) {
    console.error("Error in createClaim:", error);
    
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
});


// @desc Get similar claims based on embedding
// @route POST /api/getSimilarClaims
// @access Public
const getSimilarClaims = asyncHandler(async (req, res) => {
  try {
    if (!vehicleDamageCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    console.log(`getSimilarClaims - req.body : ${req.body} `);

    const { embedding, skip = 0, limit = 3 } = req.body;

    const pipeline = [
      {
        $vectorSearch: {
          index: "semantic_search_description",
          path: "embedding",
          queryVector: embedding,
          numCandidates: 200,
          limit: limit,
        },
      },
      {
        $project: {
          _id: 0,
          description: 1,
          severity: 1,
          title: 1,
          cost_estimate: 1,
          image_base64: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
      { $skip: skip },
    ];

    const searchResult = await vehicleDamageCollection
      .aggregate(pipeline)
      .toArray();

    console.log(`getSimilarClaims - searchResult : ${searchResult} similar claims`);

    res.status(200).json({
      success: true,
      result: searchResult,
    });
  } catch (error) {
    console.error("Error in getSimilarClaims:", error);
    res.status(500).json({ error: error.message });
  }
});



// En dessous, la ressemblance ne veut rien dire : la recherche vectorielle renvoie
// toujours les documents les plus proches, même pour "ordinateur" (0,45 avec bge-m3)
const MIN_SIMILARITY = 0.5;
const MAX_RESULTS = 10;
// "capot défoncé" : plus de candidats, car les dégâts les plus lourds passent ensuite devant
const HEAVY_CANDIDATES = 30;

const similarity = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

const claimText = ({ title, description }) =>
  [title.en, title.fr, description.en, description.fr].join(" ");

// La pièce demandée est abîmée dans ce sinistre : "capot rayé" ressemble trop peu aux
// longues descriptions pour atteindre MIN_SIMILARITY
const hasDamagedPart = (claim, damage) => {
  const parts = partsInQuery(damage);
  return parts.length > 0 && damageRank(claim, parts) > 0;
};

// Recherche hybride dans l'historique : sens (vecteurs) et mots (texte)
// Le côté (avant/arrière) est un filtre exact, appliqué pendant les deux recherches
async function searchHistory(damage, embedding, zones, limit) {
  const bySide = zones.length > 0;
  const text = {
    query: damage,
    path: ["description.en", "description.fr"],
    matchCriteria: "all",
  };
  const claims = await vehicleDamageCollection
    .aggregate([
      {
        $rankFusion: {
          input: {
            pipelines: {
              meaning: [
                {
                  $vectorSearch: {
                    index: "semantic_search_description",
                    path: "embedding",
                    queryVector: embedding,
                    numCandidates: 200,
                    limit,
                    ...(bySide && { filter: { damage_zone: { $in: zones } } }),
                  },
                },
              ],
              words: [
                {
                  $search: {
                    index: "description_index",
                    ...(bySide
                      ? {
                          compound: {
                            must: [{ text }],
                            filter: [{ in: { path: "damage_zone", value: zones } }],
                          },
                        }
                      : { text }),
                  },
                },
                { $match: { embedding: { $exists: true } } },
                { $limit: limit },
              ],
            },
          },
          scoreDetails: true,
        },
      },
      { $addFields: { details: { $meta: "scoreDetails" } } },
    ])
    .toArray();

  return claims.map(({ details, ...claim }) => ({ ...claim, match: ranksOf(details) }));
}

const isRelevant = (claim, damage, embedding) =>
  isOnlyZone(damage) ||
  hasDamagedPart(claim, damage) ||
  claim.match.words > 0 ||
  similarity(claim.embedding, embedding) >= MIN_SIMILARITY;

const hasAllWords = (claim, damage) =>
  damage.split(" ").every((word) => mentions(claimText(claim), word));

const keepRelevant = (claims, damage, embedding) =>
  claims.filter(
    (claim) =>
      isOnlyZone(damage) ||
      hasDamagedPart(claim, damage) ||
      similarity(claim.embedding, embedding) >= MIN_SIMILARITY ||
      hasAllWords(claim, damage)
  );

// @desc Find claims by policyholder, vehicle and damage
// @route POST /api/findClaim
// @access Public
const findClaim = asyncHandler(async (req, res) => {
  try {
    if (!vehicleDamageCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    const { searchTerm } = req.body;
    if (typeof searchTerm !== "string" || !searchTerm.trim()) {
      return res.status(400).json({ success: false, error: "Missing searchTerm" });
    }

    const customers = await customersCollection.find().toArray();
    const { people, brands, models, damage } = parseSearch(searchTerm, customers);
    // "Tesla avant" : une fois la marque retirée, il ne reste que le côté
    const zones = zonesInQuery(isOnlyZone(damage) ? damage : searchTerm);
    const heavyFirst = isHeavy(damage);
    const embedding = damage ? await embedText(damage) : null;
    const byVehicle = brands.length > 0 || models.length > 0;
    const criteria = [...people.map(({ name }) => name), ...brands, ...models];

    // Sinistres déclarés dans l'application : assuré et véhicule sont connus
    const filter = {};
    if (people.length > 0) filter["customer._id"] = { $in: people.map(({ _id }) => _id) };
    if (brands.length > 0) filter["customer.vehicle.brand"] = { $in: brands };
    if (models.length > 0) filter["customer.vehicle.model"] = { $in: models };
    const inZone = zones.length > 0 ? { damage_zone: { $in: zones } } : {};
    Object.assign(filter, inZone);
    let declared = await unhandledClaimsCollection.find(filter).sort({ _id: -1 }).toArray();
    if (damage) declared = keepRelevant(declared, damage, embedding);

    // Historique : ni assuré ni véhicule, sauf si le texte cite la marque
    let history = [];
    let found = []; // par la recherche hybride, même trop peu ressemblants : ils comptent dans les rangs
    const isHybrid = !byVehicle && people.length === 0 && Boolean(damage);
    if (byVehicle && people.length === 0) {
      const names = [...brands, ...models];
      const texts = await vehicleDamageCollection
        .find(inZone, { projection: { title: 1, description: 1 } })
        .toArray();
      const ids = texts
        .filter((claim) => names.every((name) => mentions(claimText(claim), name)))
        .map(({ _id }) => _id);
      history = await vehicleDamageCollection.find({ _id: { $in: ids } }).toArray();
      if (damage) history = keepRelevant(history, damage, embedding);
    } else if (isHybrid) {
      found = await searchHistory(
        damage,
        embedding,
        zones,
        heavyFirst ? HEAVY_CANDIDATES : MAX_RESULTS
      );
      history = found.filter((claim) => isRelevant(claim, damage, embedding));
    }

    // Recherche hybride : ordre de la fusion des deux classements (RRF). Sinon, les plus
    // ressemblants d'abord. Dans les deux cas, après les plus abîmés si la demande parle de gros dégâts
    const result = [...declared, ...history];
    if (damage) {
      const likeness = (claim) => similarity(claim.embedding, embedding);
      const score = (claim) =>
        isHybrid
          ? fusionScore(claim.match ?? placeAmong(claim, found, likeness, hasAllWords(claim, damage)))
          : likeness(claim);
      const scores = new Map(result.map((claim) => [claim, score(claim)]));
      const parts = partsInQuery(damage);
      const rank = (claim) => (heavyFirst ? damageRank(claim, parts) : 0);
      result.sort((a, b) => rank(b) - rank(a) || scores.get(b) - scores.get(a) || likeness(b) - likeness(a));
    }

    res.status(200).json({
      success: true,
      criteria,
      zones,
      heavyFirst,
      result: result.slice(0, MAX_RESULTS),
    });
  } catch (error) {
    console.error("Error in findClaim:", error);
    res.status(500).json({ error: error.message });
  }
});



// @desc Submit a new claim for review
// @route POST /api/submitClaim
// @access Public
const submitClaim = asyncHandler(async (req, res) => {
  try {
    if (!unhandledClaimsCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    const claimData = req.body;
    const customer = await findCustomer(claimData.customer?._id);
    if (!customer || !Array.isArray(claimData.estimated_parts)) {
      return res.status(400).json({
        success: false,
        error: "Unknown customer or missing estimated_parts",
      });
    }
    // Le client et les montants viennent de la base, pas du navigateur
    claimData.customer = customer;
    Object.assign(claimData, await estimateForCustomer(customer, claimData.estimated_parts));
    claimData.damage_zone = damageZone(claimData);
    claimData.handled = false;
    claimData.createdAt = new Date();
    claimData.status = "pending";

    const result = await unhandledClaimsCollection.insertOne(claimData);
    console.log('Claim saved with ID:', result.insertedId);

    res.status(200).json({
      success: true,
      message: "Claim submitted successfully",
      insertedId: result.insertedId,
    });
  } catch (error) {
    console.error("Error in submitClaim:", error);
    res.status(500).json({ error: error.message });
  }
});



// @desc Get the submitted claims, all or those of one policyholder
// @route GET /api/unhandledClaims?customer_id=
// @access Public
const getUnhandledClaims = asyncHandler(async (req, res) => {
  try {
    if (!unhandledClaimsCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    // Avec customer_id : seulement les sinistres de cet assuré ; sans : tous (gestionnaire)
    const { customer_id } = req.query;
    const filter = customer_id === undefined ? {} : { "customer._id": String(customer_id) };
    const result = await unhandledClaimsCollection.find(filter).toArray();

    console.error("getUnhandledClaims - result : ", result);

    res.status(200).json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("Error in getUnhandledClaims:", error);
    res.status(500).json({ error: error.message });
  }
});


// @desc Update claim status to handled
// @route PUT /api/ 
// @access Public
const updateClaim = asyncHandler(async (req, res) => {
  try {
    if (!unhandledClaimsCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    console.error("updateClaim - req.body : ", req.body);

    const { id } = req.body;

    console.error("updateClaim - id : ", id);

    if(!id || !ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, error: "Invalid or missing 'id'." });
    }
    const filter = { _id: new ObjectId(id) };
    console.error("updateClaim - filter : ", filter);
    const update = {
      $set: {
        handled: true,
        updatedAt: new Date(),
        status: "processed",
      },
    };

    const result = await unhandledClaimsCollection.updateOne(filter, update);

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: "Claim not found" });
    }

    res.status(200).json({
      success: true,
      message: "Claim updated successfully",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Error in updateClaim:", error);
    res.status(500).json({ error: error.message });
  }
});

export {
  getCustomers,
  createClaim,
  getSimilarClaims,
  findClaim,
  submitClaim,
  getUnhandledClaims,
  updateClaim,
};

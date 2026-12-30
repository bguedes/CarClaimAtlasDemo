import asyncHandler from "../middleware/asyncHandler.js";
import { ObjectId } from "mongodb";
import {
  DAMAGE_SIDES,
  analyzeImage,
  embedDescription,
  embedText,
} from "../lib/claimAnalysis.js";
import { estimateRepair } from "../lib/pricing.js";
import { BRAND_RATES, CUSTOMERS, PART_PRICES } from "../lib/demoData.js";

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
    const { description, severity, title, damage_location, estimated_parts } = imageAnalysis;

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

    // 4. Calculer le coût ; la moyenne des sinistres similaires sert de comparaison
    const estimate = await estimateForCustomer(customer, estimated_parts);
    const similarAverage =
      searchResult.length > 0
        ? Math.round(
            searchResult.reduce((sum, claim) => sum + claim.cost_estimate, 0) /
              searchResult.length
          )
        : null;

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
      similar_claims: searchResult,
      similar_average: similarAverage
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



// @desc Find claim by text search
// @route POST /api/similarClaims
// @access Public
const findClaim = asyncHandler(async (req, res) => {
  try {
    if (!vehicleDamageCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    const searchTerm = req.body.searchTerm || req.body;

    const embedding = await embedText(searchTerm);

    const pipeline = [
      {
        $rankFusion: {
            input: {
              pipelines: {
                  searchOne: [
                      {
                        $vectorSearch: {
                          index: "semantic_search_description",
                          path: "embedding",
                          queryVector: embedding,
                          numCandidates: 200,
                          limit: 5,
                        }
                      }
                  ],
                  searchTwo: [
                      {
                        $search: {
                          index: "description_index",
                          text: {
                            query: searchTerm,
                            path: ["description.en", "description.fr"],
                          },
                        },
                      },
                      {
                        $match: {
                          embedding: { $exists: true },
                        },
                      }
                  ],
              }
            }
        }
      },
      { $limit: 7 }
    ];


    const result = await vehicleDamageCollection.aggregate(pipeline).toArray();

    res.status(200).json({
      success: true,
      result,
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
    if (!DAMAGE_SIDES.includes(claimData.damage_side)) {
      return res.status(400).json({
        success: false,
        error: `damage_side must be one of: ${DAMAGE_SIDES.join(", ")}`,
      });
    }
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



// @desc Get all unhandled claims
// @route GET /api/unhandledClaims
// @access Public
const getUnhandledClaims = asyncHandler(async (req, res) => {
  try {
    if (!unhandledClaimsCollection) {
      return res.status(503).json({ error: "Database not connected" });
    }

    const result = await unhandledClaimsCollection.find({}).toArray();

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

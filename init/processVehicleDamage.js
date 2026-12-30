// Describe every image of ./dataset with the local LLM and load the result into MongoDB.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");
const { dbConnectionString } = require("./db_config");

const DATASET = path.join(__dirname, "dataset");

// The dataset folder also holds the exported JSON file.
const listImages = (folder) =>
  fs.readdirSync(folder).filter((file) => /\.(jpe?g|png|webp)$/i.test(file));

async function ensureIndexes(db, collection, indexes) {
  const found = await db.listCollections({ name: collection.collectionName }).toArray();
  if (found.length === 0) await db.createCollection(collection.collectionName);

  const existing = (await collection.listSearchIndexes().toArray()).map((i) => i.name);
  for (const index of indexes) {
    if (existing.includes(index.name)) {
      await collection.updateSearchIndex(index.name, index.definition);
      console.log(`Search index ${index.name} updated`);
    } else {
      await collection.createSearchIndex(index);
      console.log(`Search index ${index.name} created`);
    }
  }
}

async function main() {
  const { analyzeImage, embedDescription, EMBEDDING_MODEL, VECTOR_INDEX, TEXT_INDEX } =
    await import("../server/lib/claimAnalysis.js");
  const { estimateRepair } = await import("../server/lib/pricing.js");
  const { damageZone } = await import("../server/lib/damageZone.js");
  const { PART_PRICES } = await import("../server/data/demoData.js");

  const client = await MongoClient.connect(dbConnectionString);
  try {
    const db = client.db(process.env.DB_NAME);
    const collection = db.collection(process.env.COLLECTION_NAME);
    await ensureIndexes(db, collection, [VECTOR_INDEX, TEXT_INDEX]);

    for (const image of listImages(DATASET)) {
      if (await collection.findOne({ image_path: image }, { projection: { _id: 1 } })) {
        console.log(`⏭️  ${image} already in the database`);
        continue;
      }
      const base64Image = fs.readFileSync(path.join(DATASET, image), "base64");
      const claim = await analyzeImage(base64Image);
      await collection.insertOne({
        ...claim,
        damage_zone: damageZone(claim),
        ...estimateRepair(claim.estimated_parts, PART_PRICES), // brand unknown
        embedding: await embedDescription(claim.description),
        embedding_model: EMBEDDING_MODEL(),
        image_path: image,
        image_base64: base64Image,
      });
      console.log(`✅ ${image}: ${claim.title.en} / ${claim.title.fr} (${claim.severity})`);
    }
    console.log("🎉 All images processed");
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("❌", error);
  process.exitCode = 1;
});

import { TEXT_INDEX, VECTOR_INDEX } from "./claimAnalysis.js";

// Create the two search indexes, or update them if they already exist.
export const ensureIndexes = async (db, collection) => {
  const found = await db.listCollections({ name: collection.collectionName }).toArray();
  if (found.length === 0) await db.createCollection(collection.collectionName);

  const existing = (await collection.listSearchIndexes().toArray()).map((i) => i.name);
  for (const index of [VECTOR_INDEX, TEXT_INDEX]) {
    if (existing.includes(index.name)) {
      await collection.updateSearchIndex(index.name, index.definition);
      console.log(`Search index ${index.name} updated`);
    } else {
      await collection.createSearchIndex(index);
      console.log(`Search index ${index.name} created`);
    }
  }
};

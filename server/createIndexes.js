// Create the search indexes and wait until they can be used.
// Run by the setup scripts: docker compose exec car-claim-server node createIndexes.js
import "dotenv/config";
import { setTimeout as sleep } from "node:timers/promises";
import { MongoClient } from "mongodb";
import { ensureIndexes } from "./lib/searchIndexes.js";

const TIMEOUT_MS = 3 * 60 * 1000;

const client = await MongoClient.connect(process.env.MONGODB_ATLAS_URI);
try {
  const db = client.db(process.env.DB_NAME);
  const collection = db.collection(process.env.VEHICLE_DAMAGE_COLLECTION_NAME);
  await ensureIndexes(db, collection);

  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const indexes = await collection.listSearchIndexes().toArray();
    if (indexes.every((index) => index.status === "READY")) break;
    if (Date.now() > deadline) {
      throw new Error(`Search indexes not ready: ${indexes.map((i) => `${i.name} ${i.status}`).join(", ")}`);
    }
    await sleep(2000);
  }
  console.log("Search indexes ready");
} finally {
  await client.close();
}

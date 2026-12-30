// Rebuild the exported dataset with the current models: new bilingual descriptions
// and embeddings, same ids and images.
// Costs come from the demo price list, without brand coefficient (brand unknown). No database needed.
//
//   node regenerateDataset.js [output.json] [--limit=N]
//
// Progress is saved after each claim: run it again to resume.
require("dotenv").config();
const fs = require("fs");
const path = require("path");

const SOURCE = path.join(__dirname, "dataset", "CarClaims.vehicle_damage.json");

async function main() {
  const { analyzeImage, embedDescription, EMBEDDING_MODEL } = await import(
    "../server/lib/claimAnalysis.js"
  );
  const { estimateRepair } = await import("../server/lib/pricing.js");
  const { damageZone } = await import("../server/lib/damageZone.js");
  const { PART_PRICES } = await import("../server/data/demoData.js");
  const args = process.argv.slice(2);
  const limit = Number(args.find((a) => a.startsWith("--limit="))?.split("=")[1] ?? Infinity);
  const output = args.find((a) => !a.startsWith("--")) ?? "CarClaims.vehicle_damage.new.json";
  if (path.resolve(output) === SOURCE) throw new Error("Write to another file than the source");

  const progress = `${output}.progress.jsonl`; // one claim per line
  const done = new Map();
  if (fs.existsSync(progress)) {
    for (const line of fs.readFileSync(progress, "utf8").split("\n").filter(Boolean)) {
      const claim = JSON.parse(line);
      done.set(claim.image_path, claim);
    }
  }

  const source = JSON.parse(fs.readFileSync(SOURCE, "utf8")).slice(0, limit);
  const failed = [];
  for (const [i, old] of source.entries()) {
    if (done.has(old.image_path)) continue;
    try {
      const analysis = await analyzeImage(old.image_base64);
      const claim = {
        _id: old._id,
        ...analysis,
        damage_zone: damageZone(analysis),
        ...estimateRepair(analysis.estimated_parts, PART_PRICES),
        embedding: await embedDescription(analysis.description),
        embedding_model: EMBEDDING_MODEL(),
        image_path: old.image_path,
        image_base64: old.image_base64,
      };
      fs.appendFileSync(progress, JSON.stringify(claim) + "\n");
      done.set(claim.image_path, claim);
      console.log(`${i + 1}/${source.length} ${old.image_path}: ${claim.title.fr} (${claim.severity})`);
    } catch (error) {
      failed.push(old.image_path);
      console.error(`${i + 1}/${source.length} ${old.image_path} FAILED: ${error.message}`);
    }
  }

  if (failed.length > 0) {
    throw new Error(`${failed.length} failed (${failed.join(", ")}). Run again to retry.`);
  }
  fs.writeFileSync(output, JSON.stringify(source.map((c) => done.get(c.image_path)), null, 1));
  console.log(`Written: ${output}`);
}

main().catch((error) => {
  console.error("❌", error.message);
  process.exitCode = 1;
});

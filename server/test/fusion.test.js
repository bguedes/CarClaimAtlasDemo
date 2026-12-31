import test from "node:test";
import assert from "node:assert/strict";
import { fusionScore, placeAmong, ranksOf } from "../lib/fusion.js";

const similarity = (claim) => claim.similarity;

test("ranks are read from the $rankFusion details, 0 when a search missed the claim", () => {
  const details = {
    value: 0.03,
    details: [{ inputPipelineName: "meaning", rank: "NA" }, { inputPipelineName: "words", rank: 2 }],
  };
  assert.deepEqual(ranksOf(details), { meaning: 0, words: 2 });
});

test("a claim found by both searches comes before the first of a single one", () => {
  assert.ok(fusionScore({ meaning: 8, words: 5 }) > fusionScore({ meaning: 1, words: 0 }));
  assert.equal(fusionScore({ meaning: 0, words: 0 }), 0);
  assert.equal(fusionScore({ meaning: 1, words: 1 }), 2 / 61);
});

test("a submitted claim takes its place among the older ones", () => {
  const history = [
    { similarity: 0.7, match: { meaning: 1, words: 0 } },
    { similarity: 0.6, match: { meaning: 2, words: 1 } },
    { similarity: 0.4, match: { meaning: 0, words: 2 } },
  ];
  assert.deepEqual(placeAmong({ similarity: 0.65 }, history, similarity, true), { meaning: 2, words: 1 });
  assert.deepEqual(placeAmong({ similarity: 0.5 }, history, similarity, false), { meaning: 3, words: 0 });
  assert.deepEqual(placeAmong({ similarity: 0.5 }, [], similarity, true), { meaning: 1, words: 1 });
});

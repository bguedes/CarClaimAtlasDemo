// Reciprocal Rank Fusion: a claim is worth 1 / (60 + its rank) in each search that found it.
// Ranks are compared, not scores: a similarity and a text score have no common scale.
// Same formula as $rankFusion, needed here to place the submitted claims, which are not indexed.

const RANK_CONSTANT = 60;

// { meaning: 3, words: 1 }, with 0 when that search did not find the claim (MongoDB says "NA")
export const ranksOf = ({ details }) =>
  Object.fromEntries(details.map(({ inputPipelineName, rank }) => [inputPipelineName, rank > 0 ? rank : 0]));

export const fusionScore = (ranks) =>
  Object.values(ranks).reduce((sum, rank) => sum + (rank > 0 ? 1 / (RANK_CONSTANT + rank) : 0), 0);

// Ranks of a submitted claim: just after the older claims that are more similar to the search
export function placeAmong(claim, history, similarity, hasWords) {
  const rankIn = (search) =>
    1 + history.filter((older) => older.match[search] > 0 && similarity(older) > similarity(claim)).length;
  return { meaning: rankIn("meaning"), words: hasWords ? rankIn("words") : 0 };
}

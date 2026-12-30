export const LABOUR_RATE = 85; // euros per hour, VAT included (demo value)

// The model only names the parts and the action: every amount is computed here.
// coefficient 1 = unknown brand.
export function estimateRepair(estimatedParts, partPrices, coefficient = 1) {
  const prices = new Map(partPrices.map((p) => [p._id, p]));
  const actions = new Map();
  for (const { part, action } of estimatedParts) {
    if (!prices.has(part)) throw new Error(`Unknown part: ${part}`);
    // Listed twice: replacing wins over repairing
    if (actions.get(part) !== "replace") actions.set(part, action);
  }

  const cost_breakdown = [...actions].map(([code, wanted]) => {
    const price = prices.get(code);
    const action = price.repair_hours === null ? "replace" : wanted;
    const replace = action === "replace";
    const part_cost = replace ? Math.round(price.part_price * coefficient) : 0;
    const labour_cost = Math.round(
      (replace ? price.replace_hours : price.repair_hours) * LABOUR_RATE
    );
    return {
      part: code,
      label: price.label,
      action,
      part_cost,
      labour_cost,
      paint_cost: price.paint,
      total: part_cost + labour_cost + price.paint,
    };
  });

  return {
    cost_breakdown,
    cost_estimate: cost_breakdown.reduce((sum, line) => sum + line.total, 0),
    currency: "EUR",
  };
}

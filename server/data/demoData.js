// DEMO DATA, not a real price list. Prices are in euros, VAT included.
// The windshield price and the coefficients are set so that a fitted windshield falls
// within the 2026 ranges published by euromotor.fr; every other amount is an estimate.
// Loaded into MongoDB when missing: edit the collections there to change a price.

// part_price and paint: euros. Hours: labour. repair_hours null = always replaced.
const part = (_id, en, fr, part_price, replace_hours, repair_hours, paint) => ({
  _id,
  label: { en, fr },
  part_price,
  replace_hours,
  repair_hours,
  paint,
});

export const PART_PRICES = [
  part("windshield", "Windshield", "Pare-brise", 350, 2, null, 0),
  part("rear_window", "Rear window", "Lunette arrière", 300, 2, null, 0),
  part("side_window", "Side window", "Vitre latérale", 150, 1.5, null, 0),
  part("front_bumper", "Front bumper", "Pare-chocs avant", 380, 2, 2, 180),
  part("rear_bumper", "Rear bumper", "Pare-chocs arrière", 360, 2, 2, 180),
  part("front_fender", "Front fender", "Aile avant", 220, 2.5, 3, 160),
  part("rear_quarter_panel", "Rear quarter panel", "Aile arrière", 450, 10, 4.5, 200),
  part("hood", "Hood", "Capot", 420, 2, 4, 220),
  part("trunk_lid", "Trunk lid / tailgate", "Coffre / hayon", 520, 3, 4, 220),
  part("door", "Door", "Portière", 550, 4, 4, 200),
  part("rocker_panel", "Rocker panel", "Bas de caisse", 280, 8, 4, 150),
  part("roof", "Roof", "Pavillon", 700, 14, 6, 280),
  part("headlight", "Headlight", "Phare", 380, 1, null, 0),
  part("tail_light", "Tail light", "Feu arrière", 160, 0.5, null, 0),
  part("fog_light", "Fog light", "Antibrouillard", 80, 0.5, null, 0),
  part("grille", "Grille", "Calandre", 160, 0.8, null, 0),
  part("side_mirror", "Side mirror", "Rétroviseur", 220, 0.8, null, 0),
  part("wheel", "Wheel", "Roue", 280, 0.5, null, 0),
  part("front_structure", "Front structure", "Structure avant", 900, 12, 8, 150),
  part("rear_structure", "Rear structure", "Structure arrière", 800, 12, 8, 150),
];

// Multiplies the price of the parts, not the labour.
export const BRAND_RATES = [
  { _id: "Renault", coefficient: 0.85 },
  { _id: "Peugeot", coefficient: 1 },
  { _id: "Toyota", coefficient: 1.1 },
  { _id: "Volkswagen", coefficient: 1.35 },
  { _id: "BMW", coefficient: 1.7 },
  { _id: "Tesla", coefficient: 2.3 },
];

// Fictitious policyholders; _id is the policy number.
export const CUSTOMERS = [
  { _id: "DEMO-001", name: "Camille Martin", vehicle: { brand: "Renault", model: "Clio 5", year: 2021 } },
  { _id: "DEMO-002", name: "Alex Bernard", vehicle: { brand: "Peugeot", model: "208", year: 2022 } },
  { _id: "DEMO-003", name: "Sacha Petit", vehicle: { brand: "Toyota", model: "Yaris Cross", year: 2023 } },
  { _id: "DEMO-004", name: "Dominique Leroy", vehicle: { brand: "Volkswagen", model: "Golf 8", year: 2021 } },
  { _id: "DEMO-005", name: "Charlie Moreau", vehicle: { brand: "BMW", model: "Série 3", year: 2020 } },
  { _id: "DEMO-006", name: "Morgan Dubois", vehicle: { brand: "Tesla", model: "Model Y", year: 2023 } },
];

// Parts that the vehicles of a brand do not have. The model may still report
// them, e.g. the opening at the front of a Tesla as a grille.
export const ABSENT_PARTS = { Tesla: ["grille"] };

export const partsOfBrand = (estimatedParts, brand) =>
  estimatedParts.filter(({ part }) => !ABSENT_PARTS[brand]?.includes(part));

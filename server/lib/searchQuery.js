// Splits a claims search into what the database knows for certain (brand, model,
// policyholder) and what describes the damage. Only the latter goes to the
// vector and text searches, which cannot tell a Tesla from a Renault.

// Brands without a demo policyholder, so that "Ferrari" finds nothing instead of
// the least different claims. Seat, Mini and Smart are left out: also common words.
const OTHER_BRANDS = [
  "Alfa Romeo", "Audi", "BYD", "Chevrolet", "Citroën", "Cupra", "Dacia", "DS", "Ferrari", "Fiat",
  "Ford", "Honda", "Hyundai", "Jaguar", "Jeep", "Kia", "Lamborghini", "Land Rover", "Lexus",
  "Maserati", "Mazda", "Mercedes", "MG", "Mitsubishi", "Nissan", "Opel", "Porsche", "Skoda",
  "Subaru", "Suzuki", "Volvo",
];
const ALIASES = { vw: "Volkswagen" };

// Words that say nothing about the damage
const FILLERS = new Set(
  `a à ai au aux avec ce ces cette ayant cherche chercher cherchez concernant concerne concernent dans de des donne donner donnez du elle en est
  et il ils j je la le les leur liste lister ma me mes moi mon montre montrer montrez ou par pour qu que quel
  quelle quelles quels qui recherche rechercher sa ses son sont sur trouve trouver trouvez tous tout toute toutes
  un une veux voudrais vous d l s n
  about all an and any having looking are by car cars claim claims find for from get give have i in insured involving is list
  me my of on or please search show that the their to vehicle vehicles want was were what where which with
  assuré assurée assurés auto automobile automobiles client déclaration déclarations dossier dossiers marque
  marques modèle modèles sinistre sinistres véhicule véhicules voiture voitures brand brands model models make
  policyholder policyholders customer`
    .split(/\s+/)
    .map(normalize)
);

export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Whole words, with an optional plural: "Teslas" is Tesla, "Fordham" is not Ford
const wordPattern = (name) => new RegExp(`(?<![\\p{L}\\p{N}])${normalize(name)}s?(?![\\p{L}\\p{N}])`, "u");

export const mentions = (text, name) => wordPattern(name).test(normalize(text));

// "Clio" is enough for "Clio 5", but "Model" or "Série" alone is not a model
const modelNames = (model) => {
  const [first] = model.split(" ");
  return ["model", "serie"].includes(normalize(first)) ? [model] : [model, first];
};

// First name or full name. A surname alone needs its capital letter, and not only
// because it starts the sentence: "Petit choc" is not Sacha Petit.
const isNamed = (query, name) => {
  const [first, ...rest] = name.split(" ");
  const surname = rest.join(" ");
  return (
    mentions(query, first) ||
    query.trim() === surname ||
    new RegExp(`\\S\\s+${surname}(?![\\p{L}\\p{N}])`, "u").test(query)
  );
};

export function parseSearch(query, customers) {
  // Compared without accents, but kept as typed: "arriere" gives worse results
  const words = query.normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? [];
  const mentioned = (name) => mentions(words.join(" "), name);
  const remove = (name) => {
    const { length } = name.split(" ");
    for (let i = 0; i + length <= words.length; ) {
      const found = normalize(words.slice(i, i + length).join(" "));
      if (found === normalize(name) || found === `${normalize(name)}s`) words.splice(i, length);
      else i++;
    }
  };

  const people = customers.filter(({ name }) => isNamed(query, name));
  people.forEach(({ name }) => name.split(" ").forEach(remove));

  const vehicles = customers.map(({ vehicle }) => vehicle);
  const models = [...new Set(vehicles.map(({ model }) => model))].filter((model) =>
    modelNames(model).some((name) => mentioned(name))
  );
  models.forEach((model) => modelNames(model).forEach(remove));

  const brands = [...new Set([...vehicles.map(({ brand }) => brand), ...OTHER_BRANDS])].filter(
    (brand) => mentioned(brand)
  );
  for (const [alias, brand] of Object.entries(ALIASES)) {
    if (mentioned(alias) && !brands.includes(brand)) brands.push(brand);
    remove(alias);
  }
  brands.forEach(remove);

  return {
    people,
    brands,
    models,
    damage: words.filter((word) => !FILLERS.has(normalize(word))).join(" "),
  };
}

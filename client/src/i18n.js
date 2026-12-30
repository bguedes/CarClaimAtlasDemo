import { createContext, useContext } from "react";
import { LANGUAGES, translations } from "./translations";

export const LanguageContext = createContext(null);

export const initialLanguage = () => {
  const saved = localStorage.getItem("lang");
  if (LANGUAGES.includes(saved)) return saved;
  return navigator.language.startsWith("fr") ? "fr" : "en";
};

export const createI18n = (lang, setLang) => ({
  lang,
  setLang,
  // Interface text
  t: (key, params = {}) =>
    Object.entries(params).reduce(
      (text, [name, value]) => text.replace(`{${name}}`, () => value),
      translations[lang][key] ?? key
    ),
  // Claim text, stored as { en, fr } (plain string in older claims)
  tr: (value) => (typeof value === "string" ? value : value?.[lang] ?? value?.en ?? ""),
  money: (amount) =>
    new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-US", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(amount),
});

export const useI18n = () => useContext(LanguageContext);

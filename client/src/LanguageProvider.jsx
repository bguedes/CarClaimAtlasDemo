import React, { useEffect, useMemo, useState } from "react";
import { LanguageContext, createI18n, initialLanguage } from "./i18n";

const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(initialLanguage);

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const i18n = useMemo(() => createI18n(lang, setLang), [lang]);
  return <LanguageContext.Provider value={i18n}>{children}</LanguageContext.Provider>;
};

export default LanguageProvider;

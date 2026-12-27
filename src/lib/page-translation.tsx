import { useEffect } from "react";
import { rtlLanguages, supportedLanguages, type LanguageCode } from "./i18n";

const LANGUAGE_KEY = "topoffer:language";
const sourceText = new WeakMap<Node, { source: string; rendered: string }>();
const sourceAttributes = new WeakMap<Element, Map<string, { source: string; rendered: string }>>();
const translatedAttributes = ["placeholder", "aria-label", "title"] as const;

type Catalog = Record<string, string>;
const catalogs = new Map<string, Catalog>();
const loaders: Record<string, () => Promise<Catalog>> = {
  sw: () => import("virtual:topoffer-locale/sw").then(m => m.default),
  fr: () => import("virtual:topoffer-locale/fr").then(m => m.default),
  es: () => import("virtual:topoffer-locale/es").then(m => m.default),
  de: () => import("virtual:topoffer-locale/de").then(m => m.default),
  pt: () => import("virtual:topoffer-locale/pt").then(m => m.default),
  it: () => import("virtual:topoffer-locale/it").then(m => m.default),
  nl: () => import("virtual:topoffer-locale/nl").then(m => m.default),
  pl: () => import("virtual:topoffer-locale/pl").then(m => m.default),
  cs: () => import("virtual:topoffer-locale/cs").then(m => m.default),
  sk: () => import("virtual:topoffer-locale/sk").then(m => m.default),
  hu: () => import("virtual:topoffer-locale/hu").then(m => m.default),
  ro: () => import("virtual:topoffer-locale/ro").then(m => m.default),
  bg: () => import("virtual:topoffer-locale/bg").then(m => m.default),
  el: () => import("virtual:topoffer-locale/el").then(m => m.default),
  ru: () => import("virtual:topoffer-locale/ru").then(m => m.default),
  uk: () => import("virtual:topoffer-locale/uk").then(m => m.default),
  tr: () => import("virtual:topoffer-locale/tr").then(m => m.default),
  ar: () => import("virtual:topoffer-locale/ar").then(m => m.default),
  he: () => import("virtual:topoffer-locale/he").then(m => m.default),
  fa: () => import("virtual:topoffer-locale/fa").then(m => m.default),
  hi: () => import("virtual:topoffer-locale/hi").then(m => m.default),
  bn: () => import("virtual:topoffer-locale/bn").then(m => m.default),
  ur: () => import("virtual:topoffer-locale/ur").then(m => m.default),
  ta: () => import("virtual:topoffer-locale/ta").then(m => m.default),
  te: () => import("virtual:topoffer-locale/te").then(m => m.default),
  mr: () => import("virtual:topoffer-locale/mr").then(m => m.default),
  gu: () => import("virtual:topoffer-locale/gu").then(m => m.default),
  pa: () => import("virtual:topoffer-locale/pa").then(m => m.default),
  ne: () => import("virtual:topoffer-locale/ne").then(m => m.default),
  si: () => import("virtual:topoffer-locale/si").then(m => m.default),
  zh: () => import("virtual:topoffer-locale/zh").then(m => m.default),
  ja: () => import("virtual:topoffer-locale/ja").then(m => m.default),
  ko: () => import("virtual:topoffer-locale/ko").then(m => m.default),
  vi: () => import("virtual:topoffer-locale/vi").then(m => m.default),
  th: () => import("virtual:topoffer-locale/th").then(m => m.default),
  id: () => import("virtual:topoffer-locale/id").then(m => m.default),
  ms: () => import("virtual:topoffer-locale/ms").then(m => m.default),
  tl: () => import("virtual:topoffer-locale/tl").then(m => m.default),
  my: () => import("virtual:topoffer-locale/my").then(m => m.default),
  km: () => import("virtual:topoffer-locale/km").then(m => m.default),
  lo: () => import("virtual:topoffer-locale/lo").then(m => m.default),
  da: () => import("virtual:topoffer-locale/da").then(m => m.default),
  sv: () => import("virtual:topoffer-locale/sv").then(m => m.default),
  no: () => import("virtual:topoffer-locale/no").then(m => m.default),
  fi: () => import("virtual:topoffer-locale/fi").then(m => m.default),
  is: () => import("virtual:topoffer-locale/is").then(m => m.default),
  et: () => import("virtual:topoffer-locale/et").then(m => m.default),
  lv: () => import("virtual:topoffer-locale/lv").then(m => m.default),
  lt: () => import("virtual:topoffer-locale/lt").then(m => m.default),
  hr: () => import("virtual:topoffer-locale/hr").then(m => m.default),
  sr: () => import("virtual:topoffer-locale/sr").then(m => m.default),
  sl: () => import("virtual:topoffer-locale/sl").then(m => m.default),
  sq: () => import("virtual:topoffer-locale/sq").then(m => m.default),
  am: () => import("virtual:topoffer-locale/am").then(m => m.default),
  zu: () => import("virtual:topoffer-locale/zu").then(m => m.default),
  af: () => import("virtual:topoffer-locale/af").then(m => m.default),
  so: () => import("virtual:topoffer-locale/so").then(m => m.default),
  ha: () => import("virtual:topoffer-locale/ha").then(m => m.default),
  ca: () => import("virtual:topoffer-locale/ca").then(m => m.default),
};

function currentLanguage(): LanguageCode {
  const saved = window.localStorage.getItem(LANGUAGE_KEY) as LanguageCode | null;
  return saved && supportedLanguages.some(([code]) => code === saved) ? saved : "en";
}

function translateValue(value: string, language: LanguageCode) {
  if (language === "en") return value;
  const translated = catalogs.get(language)?.[value.trim()];
  if (!translated) return value;
  const leading = value.match(/^\s*/)?.[0] ?? "";
  const trailing = value.match(/\s*$/)?.[0] ?? "";
  return `${leading}${translated}${trailing}`;
}

function translateTree(root: ParentNode, language: LanguageCode) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (
      !node.textContent?.trim() ||
      node.parentElement?.closest("script,style,[data-no-translate]") ||
      node.parentElement?.closest("[data-user-content]")
    )
      continue;
    const previous = sourceText.get(node);
    const original = previous?.rendered === node.textContent ? previous.source : node.textContent;
    const next = translateValue(original, language);
    sourceText.set(node, { source: original, rendered: next });
    if (node.textContent !== next) node.textContent = next;
  }

  for (const element of root.querySelectorAll<HTMLElement>("[placeholder],[aria-label],[title]")) {
    let originals = sourceAttributes.get(element);
    if (!originals) {
      originals = new Map();
      sourceAttributes.set(element, originals);
    }
    for (const attribute of translatedAttributes) {
      const value = element.getAttribute(attribute);
      if (!value) continue;
      const previous = originals.get(attribute);
      const original = previous?.rendered === value ? previous.source : value;
      const rendered = translateValue(original, language);
      originals.set(attribute, { source: original, rendered });
      if (rendered !== value) element.setAttribute(attribute, rendered);
    }
  }
}

export function PageTranslation() {
  useEffect(() => {
    const language = currentLanguage();
    let revision = 0;
    let frame = 0;
    let active: LanguageCode = "en";

    const apply = () => {
      frame = 0;
      observer.disconnect();
      translateTree(document.body, active);
      if (active !== "en") observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const observer = new MutationObserver(schedule);
    const select = async (code: LanguageCode) => {
      const version = ++revision;
      if (code !== "en" && !catalogs.has(code)) {
        try {
          const load = loaders[code];
          if (load) catalogs.set(code, await load());
        } catch {
          console.warn("Unable to load translation", code);
        }
      }
      if (version !== revision) return;
      document.documentElement.lang = code;
      document.documentElement.dir = rtlLanguages.has(code) ? "rtl" : "ltr";
      if (active === "en" && code === "en") return;
      active = code;
      cancelAnimationFrame(frame);
      apply();
    };
    const onLanguage = (event: Event) => {
      void select((event as CustomEvent<LanguageCode>).detail);
    };
    window.addEventListener("topoffer:language", onLanguage);
    void select(language);
    return () => {
      revision++;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("topoffer:language", onLanguage);
    };
  }, []);

  return null;
}

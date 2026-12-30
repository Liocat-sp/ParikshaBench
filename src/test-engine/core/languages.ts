export type SupportedLanguageCode =
  | 'en'
  | 'hi'
  | 'ta'
  | 'te'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'pa'
  | 'or'
  | 'ur';

export interface LanguageOption {
  code: SupportedLanguageCode;
  name: string;
  nativeLabel: string;
  short: string;
  placeholder: string;
  required?: boolean;
  rtl?: boolean;
}

export const ALL_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeLabel: 'English',
    short: 'EN',
    placeholder: 'Type question text. Wrap math in $...$, e.g. $F = ma$',
    required: true,
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeLabel: 'हिन्दी',
    short: 'HI',
    placeholder: 'वैकल्पिक — खाली छोड़ने पर अंग्रेज़ी दिखेगी',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeLabel: 'தமிழ்',
    short: 'TA',
    placeholder: 'விருப்பம் — காலியாக விட்டால் ஆங்கிலம் காட்டப்படும்',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeLabel: 'తెలుగు',
    short: 'TE',
    placeholder: 'ఐచ్ఛికం — ఖాళీగా వదిలితే ఆంగ్లం చూపబడుతుంది',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeLabel: 'मराठी',
    short: 'MR',
    placeholder: 'पर्यायी — रिकामे ठेवल्यास इंग्रजी दिसेल',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeLabel: 'বাংলা',
    short: 'BN',
    placeholder: 'ঐচ্ছিক — খালি রাখলে ইংরেজি দেখাবে',
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeLabel: 'ગુજરાતી',
    short: 'GU',
    placeholder: 'વૈકલ્પિક — ખાલી છોડશો તો અંગ્રેજી દેખાશે',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    short: 'KN',
    placeholder: 'ಐಚ್ಛಿಕ — ಖಾಲಿ ಬಿಟ್ಟರೆ ಇಂಗ್ಲಿಷ್ ಕಾಣಿಸುತ್ತದೆ',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeLabel: 'മലയാളം',
    short: 'ML',
    placeholder: 'ഐച്ഛികം — ഒഴിച്ചിട്ടാൽ ഇംഗ്ലീഷ് കാണിക്കും',
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeLabel: 'ਪੰਜਾਬੀ',
    short: 'PA',
    placeholder: 'ਵਿਕਲਪਿਕ — ਖਾਲੀ ਛੱਡਣ ਤੇ ਅੰਗਰੇਜ਼ੀ ਦਿਖੇਗੀ',
  },
  {
    code: 'or',
    name: 'Odia',
    nativeLabel: 'ଓଡ଼ିଆ',
    short: 'OR',
    placeholder: 'ବୈକଳ୍ପିକ — ଖାଲି ଛାଡିଲେ ଇଂରାଜୀ ଦେଖାଯିବ',
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeLabel: 'اردو',
    short: 'UR',
    placeholder: 'اختیاری — خالی چھوڑنے پر انگریزی نظر آئے گی',
    rtl: true,
  },
];

export const DEFAULT_SELECTED_LANGUAGES: SupportedLanguageCode[] = ['en', 'hi', 'ta'];

export const SUPPORTED_LANGUAGE_CODES: SupportedLanguageCode[] = ALL_LANGUAGES.map((l) => l.code);

export function getLanguageMeta(code: string): LanguageOption {
  const found = ALL_LANGUAGES.find((l) => l.code === code);
  if (found) return found;
  const upper = code.toUpperCase();
  return {
    code: code as SupportedLanguageCode,
    name: upper,
    nativeLabel: upper,
    short: upper.slice(0, 3),
    placeholder: `Optional translation in ${upper}`,
  };
}

/**
 * Toggles a language in the selected list while keeping English locked first
 * and preserving the canonical display order of ALL_LANGUAGES.
 */
export function toggleSelectedLanguage(
  current: SupportedLanguageCode[],
  code: SupportedLanguageCode,
): SupportedLanguageCode[] {
  if (code === 'en') {
    return current.includes('en') ? current : ['en', ...current];
  }
  const set = new Set<SupportedLanguageCode>(current);
  set.add('en');
  if (set.has(code)) {
    set.delete(code);
  } else {
    set.add(code);
  }
  return SUPPORTED_LANGUAGE_CODES.filter((c) => set.has(c));
}

/**
 * Derives selected languages from an existing saved question so editing preserves
 * any extra languages previously authored.
 */
export function detectLanguagesFromMap(text: Record<string, string | undefined>): SupportedLanguageCode[] {
  const en = (text.en ?? '').trim();
  const picked = new Set<SupportedLanguageCode>(DEFAULT_SELECTED_LANGUAGES);
  for (const code of SUPPORTED_LANGUAGE_CODES) {
    if (code === 'en' || code === 'hi' || code === 'ta') continue;
    const val = (text[code] ?? '').trim();
    if (val && val !== en) {
      picked.add(code);
    }
  }
  return SUPPORTED_LANGUAGE_CODES.filter((c) => picked.has(c));
}

/**
 * Picks only the requested language keys from a localized text map (used for clean JSON output).
 */
export function pickLanguages(
  map: Record<string, string | undefined>,
  selected: SupportedLanguageCode[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const code of selected) {
    out[code] = (map[code] ?? '').trim() || (map.en ?? '').trim();
  }
  return out;
}

export const LANGUAGE_LABELS: Record<string, string> = ALL_LANGUAGES.reduce(
  (acc, lang) => {
    acc[lang.code] =
      lang.code === 'en' ? lang.nativeLabel : `${lang.nativeLabel} (${lang.name})`;
    return acc;
  },
  {} as Record<string, string>,
);

export function getLanguageDisplayLabel(code: string): string {
  return getLanguageMeta(code).nativeLabel;
}

export function resolveLocalizedValue(
  map: Record<string, string | undefined> | undefined,
  lang: string,
): string {
  if (!map) return '';
  const direct = (map[lang] ?? '').trim();
  if (direct) return direct;
  return (map.en ?? '').trim();
}


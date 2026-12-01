const ruPlural = new Intl.PluralRules("ru-RU");

/** Russian plural form: pluralRu(5, ["серия", "серии", "серий"]) → "серий". */
export function pluralRu(n: number, [one, few, many]: readonly [string, string, string]): string {
  const rule = ruPlural.select(n);
  return rule === "one" ? one : rule === "few" ? few : many;
}

export function formatEpisodesCount(n: number): string {
  return `${n} ${pluralRu(n, ["серия", "серии", "серий"])}`;
}

/** 75 → "1:15". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

const compactFormatter = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });

export function formatViews(n: number): string {
  return compactFormatter.format(n);
}

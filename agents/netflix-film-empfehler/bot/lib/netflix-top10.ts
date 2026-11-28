/** Netflix Tudum Top 10 (films) by country. Import from tools only. */

import { fetchText } from "./rt.js";

export type Top10Title = {
  rank: number;
  title: string;
};

const COUNTRY_PATH: Record<string, string> = {
  de: "germany",
  germany: "germany",
  us: "united-states",
  "united-states": "united-states",
  gb: "united-kingdom",
  uk: "united-kingdom",
  "united-kingdom": "united-kingdom",
};

export function resolveTudumCountry(country: string): string {
  const key = country.trim().toLowerCase();
  return COUNTRY_PATH[key] ?? "germany";
}

export async function fetchNetflixTop10Films(
  country = "de",
): Promise<{ countryPath: string; asOf: string; titles: Top10Title[] }> {
  const countryPath = resolveTudumCountry(country);
  const url = `https://www.netflix.com/tudum/top10/${countryPath}/films`;
  const html = await fetchText(url);
  const titles = parseTop10Titles(html);
  return {
    countryPath,
    asOf: new Date().toISOString().slice(0, 10),
    titles,
  };
}

export function parseTop10Titles(html: string): Top10Title[] {
  const titles: Top10Title[] = [];
  const seen = new Set<string>();

  const rowRe =
    /data-uia="top10-table-row-title"[^>]*>\s*<span class="rank">(\d+)<\/span>[\s\S]*?<button>([^<]+)<\/button>/g;
  for (const m of html.matchAll(rowRe)) {
    const rank = Number(m[1]);
    const title = decodeHtml(m[2]!).trim();
    if (!title || seen.has(title)) continue;
    seen.add(title);
    titles.push({ rank, title });
  }
  if (titles.length >= 5) {
    return titles.sort((a, b) => a.rank - b.rank).slice(0, 10);
  }

  // Fallback: ordered "title" strings from the page payload.
  const jsonTitles = [
    ...html.matchAll(/"title":"((?:\\.|[^"\\])*)"/g),
  ].map((m) => unescapeJson(m[1]!));
  const meta =
    /^(Top\s*10|Most Popular|Netflix Tudum|Films?|TV|Germany|United States|Ranking|Weeks|Views)/i;
  let rank = 1;
  for (const t of jsonTitles) {
    if (meta.test(t)) continue;
    if (t.length < 2 || t.length > 80) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    titles.push({ rank, title: t });
    rank += 1;
    if (titles.length >= 10) break;
  }
  return titles;
}

function unescapeJson(s: string): string {
  try {
    return JSON.parse(`"${s}"`) as string;
  } catch {
    return s.replace(/\\x([0-9a-fA-F]{2})/g, (_, h: string) =>
      String.fromCharCode(parseInt(h, 16)),
    );
  }
}

function decodeHtml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) =>
      String.fromCharCode(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, n: string) =>
      String.fromCharCode(Number(n)),
    )
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Shared Rotten Tomatoes HTML helpers. Import from tools only. */

export type RtScores = {
  title: string;
  year: string | null;
  tomatometer: number | null;
  audienceScore: number | null;
  criticsCertified: boolean | null;
  audienceCertified: boolean | null;
  reviewCount: number | null;
  url: string;
  genres: string[];
};

export type RtBrowseMovie = {
  title: string;
  year: string | null;
  tomatometer: number | null;
  reviewCount: number | null;
  url: string;
  rtSlug: string;
  image: string | null;
};

const UA =
  "Mozilla/5.0 (compatible; netflix-film-empfehler/0.1; +https://cursor.com)";

export function slugFromRtUrl(url: string): string | null {
  const m = url.match(/\/m\/([a-z0-9_]+)/i);
  return m ? m[1]! : null;
}

export function guessRtSlug(title: string, year?: string | null): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  if (year && /^\d{4}$/.test(year)) return `${base}_${year}`;
  return base;
}

export async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "user-agent": UA,
      accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return await res.text();
}

function parseLdJsonBlocks(html: string): unknown[] {
  const out: unknown[] = [];
  const re = /<script type="application\/ld\+json">(.*?)<\/script>/gs;
  for (const m of html.matchAll(re)) {
    try {
      out.push(JSON.parse(m[1]!));
    } catch {
      /* skip bad blocks */
    }
  }
  return out;
}

type LdMovie = {
  "@type"?: string;
  name?: string;
  url?: string;
  dateCreated?: string;
  image?: string;
  genre?: string | string[];
  aggregateRating?: {
    ratingValue?: string | number;
    reviewCount?: number;
    name?: string;
  };
  itemListElement?: unknown;
};

function asMovies(node: unknown): LdMovie[] {
  if (!node || typeof node !== "object") return [];
  const obj = node as LdMovie & { itemListElement?: unknown };
  if (obj["@type"] === "Movie" && obj.name) return [obj];
  if (obj["@type"] === "ItemList") {
    const el = obj.itemListElement;
    if (Array.isArray(el)) {
      return el.flatMap((item) => asMovies(item));
    }
    if (el && typeof el === "object") {
      return asMovies(el);
    }
  }
  return [];
}

export function parseRtBrowseMovies(html: string): RtBrowseMovie[] {
  const movies: RtBrowseMovie[] = [];
  const seen = new Set<string>();
  for (const block of parseLdJsonBlocks(html)) {
    for (const movie of asMovies(block)) {
      if (!movie.url || !movie.name) continue;
      const slug = slugFromRtUrl(movie.url);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const rating = movie.aggregateRating;
      const tomatometer =
        rating?.ratingValue != null ? Number(rating.ratingValue) : null;
      movies.push({
        title: movie.name,
        year: movie.dateCreated ?? null,
        tomatometer: Number.isFinite(tomatometer) ? tomatometer : null,
        reviewCount: rating?.reviewCount ?? null,
        url: movie.url.startsWith("http")
          ? movie.url
          : `https://www.rottentomatoes.com${movie.url}`,
        rtSlug: slug,
        image: typeof movie.image === "string" ? movie.image : null,
      });
    }
  }
  return movies;
}

export function parseRtMoviePage(html: string, url: string): RtScores | null {
  let title: string | null = null;
  let year: string | null = null;
  let tomatometer: number | null = null;
  let reviewCount: number | null = null;
  let genres: string[] = [];

  for (const block of parseLdJsonBlocks(html)) {
    if (!block || typeof block !== "object") continue;
    const movie = block as LdMovie;
    if (movie["@type"] !== "Movie" || !movie.name) continue;
    title = movie.name;
    year = movie.dateCreated ?? null;
    if (movie.aggregateRating?.ratingValue != null) {
      tomatometer = Number(movie.aggregateRating.ratingValue);
      reviewCount = movie.aggregateRating.reviewCount ?? null;
    }
    if (Array.isArray(movie.genre)) genres = movie.genre.map(String);
    else if (typeof movie.genre === "string") genres = [movie.genre];
    break;
  }

  let audienceScore: number | null = null;
  let criticsCertified: boolean | null = null;
  let audienceCertified: boolean | null = null;

  const critics = html.match(
    /"criticsScore":\{"averageRating":"[^"]*","certified":(true|false)[^}]*"scorePercent":"(\d+)%"/,
  );
  if (critics) {
    criticsCertified = critics[1] === "true";
    const n = Number(critics[2]);
    if (Number.isFinite(n)) tomatometer = n;
  }
  const audience = html.match(
    /"audienceScore":\{"averageRating":"[^"]*","bandedRatingCount":"[^"]*","certified":(true|false)[^}]*"scorePercent":"(\d+)%"/,
  );
  if (audience) {
    audienceCertified = audience[1] === "true";
    const n = Number(audience[2]);
    if (Number.isFinite(n)) audienceScore = n;
  }

  if (!title) return null;
  return {
    title,
    year,
    tomatometer: Number.isFinite(tomatometer as number) ? tomatometer : null,
    audienceScore,
    criticsCertified,
    audienceCertified,
    reviewCount,
    url,
    genres,
  };
}

export async function fetchRtBrowseNetflix(): Promise<RtBrowseMovie[]> {
  const url =
    "https://www.rottentomatoes.com/browse/movies_at_home/affiliates:netflix";
  const html = await fetchText(url);
  return parseRtBrowseMovies(html);
}

export async function fetchRtScoresBySlug(slug: string): Promise<RtScores> {
  const url = `https://www.rottentomatoes.com/m/${slug}`;
  const html = await fetchText(url);
  const parsed = parseRtMoviePage(html, url);
  if (!parsed) {
    throw new Error(`Could not parse Rotten Tomatoes page for slug ${slug}`);
  }
  return parsed;
}

export async function resolveRtSlugFromSearch(
  title: string,
): Promise<string | null> {
  const q = encodeURIComponent(title);
  const html = await fetchText(
    `https://www.rottentomatoes.com/search?search=${q}`,
  );
  const m = html.match(/href="(\/m\/[a-z0-9_]+)"/i);
  return m ? m[1]!.slice(3) : null;
}

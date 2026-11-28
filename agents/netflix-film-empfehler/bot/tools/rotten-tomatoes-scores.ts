import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import {
  fetchRtScoresBySlug,
  guessRtSlug,
  resolveRtSlugFromSearch,
} from "../lib/rt.js";

export default defineTool({
  description: prompt`
    Look up live Rotten Tomatoes Tomatometer and Popcornmeter for one movie.
    Prefer an rtSlug from list-netflix-titles when you have one. Otherwise
    pass the title (and year if known). Call this for candidates before
    recommending, especially Top 10 titles that lack scores.
  `,
  inputSchema: z.object({
    title: z.string().min(1).describe("Movie title"),
    year: z.string().optional().describe("Release year, if known"),
    rtSlug: z
      .string()
      .optional()
      .describe("Rotten Tomatoes /m/ slug when already known"),
  }),
  effect: "read",
  async execute({ title, year, rtSlug }) {
    const tried: string[] = [];
    const candidates: string[] = [];
    if (rtSlug) candidates.push(rtSlug);
    candidates.push(guessRtSlug(title, year ?? null));
    if (year) candidates.push(guessRtSlug(title));

    let lastError: string | null = null;
    for (const slug of candidates) {
      if (tried.includes(slug)) continue;
      tried.push(slug);
      try {
        const scores = await fetchRtScoresBySlug(slug);
        return {
          found: true as const,
          tried,
          ...scores,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    try {
      const searched = await resolveRtSlugFromSearch(title);
      if (searched && !tried.includes(searched)) {
        tried.push(searched);
        const scores = await fetchRtScoresBySlug(searched);
        return {
          found: true as const,
          tried,
          ...scores,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }

    return {
      found: false as const,
      title,
      year: year ?? null,
      tried,
      error: lastError ?? "No Rotten Tomatoes page found",
    };
  },
});

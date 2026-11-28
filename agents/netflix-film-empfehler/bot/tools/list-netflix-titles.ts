import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { fetchNetflixTop10Films } from "../lib/netflix-top10.js";
import { fetchRtBrowseNetflix } from "../lib/rt.js";

export default defineTool({
  description: prompt`
    List current Netflix movies. Use source "top10" for the live Netflix
    Tudum Top 10 films in a country (default Germany). Use source "rt-browse"
    for a broader Rotten Tomatoes "Movies on Netflix" list with Tomatometer
    when present. Use "both" to return both lists. Always prefer this tool
    over guessing what is on Netflix.
  `,
  inputSchema: z.object({
    source: z
      .enum(["top10", "rt-browse", "both"])
      .default("both")
      .describe("Which Netflix snapshot to load"),
    country: z
      .string()
      .default("de")
      .describe("Country for Tudum Top 10: de, us, gb, …"),
    limit: z.number().int().min(1).max(40).default(20),
  }),
  effect: "read",
  async execute({ source, country, limit }) {
    type Row = {
      list: string;
      rank: number | null;
      title: string;
      year: string | null;
      tomatometer: number | null;
      rtUrl: string | null;
      rtSlug: string | null;
    };
    const titles: Row[] = [];
    const sources: string[] = [];
    const errors: string[] = [];

    if (source === "top10" || source === "both") {
      try {
        const top = await fetchNetflixTop10Films(country);
        sources.push(
          `netflix-tudum-top10/${top.countryPath} asOf=${top.asOf}`,
        );
        for (const t of top.titles.slice(0, limit)) {
          titles.push({
            list: "tudum-top10",
            rank: t.rank,
            title: t.title,
            year: null,
            tomatometer: null,
            rtUrl: null,
            rtSlug: null,
          });
        }
      } catch (err) {
        errors.push(
          `top10 failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    if (source === "rt-browse" || source === "both") {
      try {
        const browse = await fetchRtBrowseNetflix();
        sources.push(
          "rottentomatoes-browse/movies_at_home/affiliates:netflix (US-centric Netflix catalog on RT)",
        );
        for (const m of browse.slice(0, limit)) {
          titles.push({
            list: "rt-netflix-browse",
            rank: null,
            title: m.title,
            year: m.year,
            tomatometer: m.tomatometer,
            rtUrl: m.url,
            rtSlug: m.rtSlug,
          });
        }
      } catch (err) {
        errors.push(
          `rt-browse failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return {
      count: titles.length,
      sources,
      errors,
      note:
        "Tudum Top 10 is country-specific. RT browse is Netflix-at-home on Rotten Tomatoes and may differ from the German catalog. Confirm DE availability before treating a title as watchable tonight.",
      titles,
    };
  },
});

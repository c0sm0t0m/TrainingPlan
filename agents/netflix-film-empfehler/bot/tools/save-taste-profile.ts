import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { tasteKey, type TasteProfile } from "../lib/taste.js";

const stringList = z.array(z.string().min(1)).default([]);

export default defineTool({
  description: prompt`
    Persist the user's film taste for this session after interviewing them.
    Merge new answers into a complete profile (genres liked/disliked,
    example titles, moods, languages, hard avoids, free-form notes).
  `,
  inputSchema: z.object({
    likedGenres: stringList,
    dislikedGenres: stringList,
    likedTitles: stringList,
    dislikedTitles: stringList,
    moods: stringList.describe("e.g. cozy, tense, funny, thoughtful"),
    languages: stringList.describe("Preferred audio/subtitle languages"),
    avoid: stringList.describe("Hard avoids: gore, jump scares, etc."),
    notes: z.string().default(""),
  }),
  effect: "write",
  dryRunResult: (input) => ({
    saved: false as const,
    dryRun: true as const,
    profile: { ...input, updatedAt: new Date().toISOString() },
  }),
  async execute(input, ctx) {
    const profile: TasteProfile = {
      likedGenres: input.likedGenres,
      dislikedGenres: input.dislikedGenres,
      likedTitles: input.likedTitles,
      dislikedTitles: input.dislikedTitles,
      moods: input.moods,
      languages: input.languages,
      avoid: input.avoid,
      notes: input.notes,
      updatedAt: new Date().toISOString(),
    };
    await ctx.host.kv.put(tasteKey(ctx.session.id), profile);
    return { saved: true as const, profile };
  },
});

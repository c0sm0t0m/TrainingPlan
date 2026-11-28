import { prompt } from "@grok/agent-sdk";
import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { emptyTasteProfile, tasteKey, type TasteProfile } from "../lib/taste.js";

export default defineTool({
  description: prompt`
    Read the user's saved film taste profile for this session.
    Call this before recommending movies. If missing is true, run the
    taste interview and then save-taste-profile.
  `,
  inputSchema: z.object({}),
  effect: "read",
  async execute(_input, ctx) {
    const key = tasteKey(ctx.session.id);
    const stored = await ctx.host.kv.get(key);
    if (!stored || typeof stored !== "object") {
      return {
        missing: true as const,
        profile: emptyTasteProfile(),
      };
    }
    return {
      missing: false as const,
      profile: stored as TasteProfile,
    };
  },
});

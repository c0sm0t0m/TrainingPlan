import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description:
    "Recommendation ask loads taste profile then Netflix titles.",
  async test(t) {
    await t.send(
      "Empfiehl mir einen Netflix-Film. Mein Geschmack: Thriller und Mystery, mag Glass Onion, keine Horror-Jump-Scares.",
    );
    t.succeeded();
    t.calledTool("get-taste-profile");
    t.calledTool("list-netflix-titles");
  },
});

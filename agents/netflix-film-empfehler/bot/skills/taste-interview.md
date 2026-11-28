---
description: Use when the user wants Netflix recommendations and no taste profile is saved yet, or when they want to update their film taste.
---

# Filmgeschmack abfragen

1. Call `get-taste-profile`. If `missing` is false and the user did not ask to update taste, skip the interview.
2. Ask in short German (unless they write English). Cover, in a few turns or one compact form:
   - Genres they love and genres they skip
   - 2–4 films they loved recently (any platform)
   - 1–2 films they hated or abandoned
   - Mood tonight (cozy / funny / tense / thoughtful / surprise me)
   - Language preference (DE dub, original + subtitles, …)
   - Hard avoids (extreme gore, jump scares, slow arthouse, …)
3. Call `save-taste-profile` with the structured answers. Do not invent likes.
4. Then load Netflix titles and Rotten Tomatoes scores before recommending.

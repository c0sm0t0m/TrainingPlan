/** Taste-profile shape shared by get/save tools. */

export type TasteProfile = {
  likedGenres: string[];
  dislikedGenres: string[];
  likedTitles: string[];
  dislikedTitles: string[];
  moods: string[];
  languages: string[];
  avoid: string[];
  notes: string;
  updatedAt: string;
};

export function emptyTasteProfile(): TasteProfile {
  return {
    likedGenres: [],
    dislikedGenres: [],
    likedTitles: [],
    dislikedTitles: [],
    moods: [],
    languages: [],
    avoid: [],
    notes: "",
    updatedAt: new Date().toISOString(),
  };
}

export function tasteKey(sessionId: string): string {
  return `taste:${sessionId}`;
}

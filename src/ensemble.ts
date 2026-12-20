export const ensemble = [
  {
    id: "adrian",
    name: "Adrian Vale",
    bio: "Adrian grew up turning pages for his father’s chamber trio. He learned to follow three parts at once and still loves the moment a quiet inner voice comes into focus. He plays Voyage’s original interpretations, keeping their pulse and dynamics intact.",
  },
  {
    id: "elodie",
    name: "Élodie Laurent",
    bio: "Élodie spent her first years at the piano accompanying singers in Lyon. She still sings a melody to herself before she plays it. Listen for the little breath she takes before a high note and the way her left hand grows quieter when a theme returns.",
  },
  {
    id: "luna",
    name: "Luna Moretti",
    bio: "As a child in Trieste, Luna practised after her little brother fell asleep in the next room. She learned how softly a hammer could touch a string and still make it sing. Today she gives a note time to fade before the next phrase begins.",
  },
  {
    id: "viktor",
    name: "Viktor Solberg",
    bio: "Viktor played double bass in a youth orchestra in Bergen before he settled at the piano. He still learns a new piece from the bottom up. Follow his left hand as a phrase gathers strength and you may hear the bass arrive a shade early.",
  },
] as const;

export type Pianist = (typeof ensemble)[number];

export function drawPianist(previous?: Pianist) {
  const available = ensemble.filter((p) => p !== previous);
  return available[Math.floor(Math.random() * available.length)];
}

// The same recording path selects both the six-channel mix and stereo fallback.
export function recordingId(id: string, pianist: Pianist) {
  return pianist.id === "adrian" ? id : pianist.id + "/" + id;
}

export async function performance(id: string, pianist: Pianist) {
  const base = import(`./tracks/${id}.json`);
  if (pianist.id === "adrian") return (await base).default;

  // Sparse note replacements retain the catalog's order, spellings and camera.
  const key = pianist.id + "-" + id;
  const [track, edits] = await Promise.all([
    base,
    import(`./performances/${key}.json`),
  ]);
  const notes = track.default.notes.slice();
  for (const [index, ...note] of edits.default) notes[index] = note;
  return { ...track.default, notes };
}

const favoriteKey = "voyage:favoritePianist";

export function loadFavorite() {
  try {
    const id = localStorage.getItem(favoriteKey);
    return ensemble.find((p) => p.id === id);
  } catch {
    return undefined;
  }
}

export function saveFavorite(pianist?: Pianist) {
  try {
    if (pianist) localStorage.setItem(favoriteKey, pianist.id);
    else localStorage.removeItem(favoriteKey);
    return true;
  } catch {
    return false;
  }
}

// Each row keeps the same note index across all four recordings. Interpolate
// between adjacent attacks, preserving the silence before and after the piece.
export function correspondingTime(
  time: number,
  from: number[][],
  to: number[][],
) {
  const next = from.findIndex((note) => note[0] > time);
  if (next < 0) return time + to.at(-1)![0] - from.at(-1)![0];
  const a = from[next - 1]?.[0] ?? 0;
  const b = to[next - 1]?.[0] ?? 0;
  return b + ((time - a) * (to[next][0] - b)) / (from[next][0] - a);
}

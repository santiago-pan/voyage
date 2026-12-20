export const ensemble = [
  { id: "adrian", name: "Adrian Vale" },
  { id: "elodie", name: "Élodie Laurent" },
  { id: "luna", name: "Luna Moretti" },
  { id: "viktor", name: "Viktor Solberg" },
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

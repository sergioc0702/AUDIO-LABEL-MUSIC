export type SongSection = { letter: string; index: number };

export function songSections(tracks: readonly { title: string }[]) {
  const seen = new Set<string>();
  const sections: SongSection[] = [];
  tracks.forEach(({ title }, index) => {
    const first = title.trimStart().normalize('NFC').charAt(0).toUpperCase();
    const base = first === 'Ñ' ? first : first.normalize('NFD').charAt(0);
    const letter = /^[A-ZÑ]$/.test(base) ? base : '#';
    if (!seen.has(letter)) {
      seen.add(letter);
      sections.push({ letter, index });
    }
  });
  return sections;
}

export function sectionAt(y: number, height: number, count: number) {
  return Math.max(
    0,
    Math.min(count - 1, Math.floor((y / Math.max(1, height)) * count)),
  );
}

import type { Track } from '../types/Track';
import { readTrackEdits, type TrackEdit } from './trackEdits';

// MediaStore IDs are local to a device. Ambiguous originals are skipped
// on both sides so an import cannot edit the wrong copy of a song.
function uniqueTracks(tracks: Track[]) {
  const result = new Map<string, string | null>();
  for (const track of tracks) {
    const key = JSON.stringify([track.title, track.artist, track.album ?? '']);
    result.set(key, result.has(key) ? null : track.id);
  }
  return result;
}

export function packCorrections(tracks: Track[], stored: string | null) {
  const edits = readTrackEdits(stored);
  return JSON.stringify(
    [...uniqueTracks(tracks)].flatMap(([key, id]) =>
      id && edits[id] ? [[key, edits[id]]] : [],
    ),
  );
}

export function mergeCorrections(
  tracks: Track[],
  packed: string | undefined,
  stored: string | null,
) {
  if (!packed) return null;
  let entries: unknown;
  try {
    entries = JSON.parse(packed);
  } catch {
    return null;
  }
  if (!Array.isArray(entries)) return null;
  const byKey = uniqueTracks(tracks);
  const edits = readTrackEdits(stored);
  let changed = false;
  for (const entry of entries) {
    if (!Array.isArray(entry)) continue;
    const [key, raw] = entry;
    const id = byKey.get(key);
    if (!id || edits[id] || !raw || typeof raw !== 'object') continue;
    const edit: TrackEdit = {};
    for (const field of ['title', 'artist', 'album', 'genre'] as const) {
      const value = raw[field];
      if (typeof value === 'string' && value.trim() && value.length <= 1024)
        edit[field] = value.trim();
    }
    if (Number.isInteger(raw.year) && raw.year >= 1000 && raw.year <= 9999)
      edit.year = raw.year;
    if (Object.keys(edit).length) {
      edits[id] = edit;
      changed = true;
    }
  }
  return changed ? JSON.stringify(edits) : null;
}

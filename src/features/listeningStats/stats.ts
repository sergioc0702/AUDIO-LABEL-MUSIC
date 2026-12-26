import type { Track } from '../../types/Track';

export type ListeningEvent = Readonly<{
  trackId: string;
  playedAt: number;
  listenedMs?: number;
}>;
export type ListeningData = {
  tracks: readonly Track[];
  history: readonly ListeningEvent[];
  historyComplete: boolean;
};
export type Period = 'day' | 'week' | 'month' | 'year' | 'all';

export function periodStart(period: Period, now: number) {
  if (period === 'all') return -Infinity;
  const date = new Date(now);
  if (period === 'week')
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  if (period === 'month') date.setDate(1);
  if (period === 'year') date.setMonth(0, 1);
  return date.setHours(0, 0, 0, 0);
}

type Rank = { id: string; name: string; plays: number; track?: Track };
function count(
  map: Map<string, Rank>,
  id: string,
  name: string,
  track?: Track,
) {
  const row = map.get(id);
  if (row) row.plays++;
  else map.set(id, { id, name, plays: 1, track });
}

// Stable sort breaks ties by the latest play.
function ranked(map: Map<string, Rank>) {
  return Array.from(map.values()).sort((a, b) => b.plays - a.plays);
}

export function indexTracks(tracks: readonly Track[]) {
  return new Map(tracks.map(track => [track.id, track] as const));
}

export function listeningStats(
  library: ReadonlyMap<string, Track>,
  history: readonly ListeningEvent[],
  historyComplete: boolean,
  period: Period,
  now: number,
) {
  const start = periodStart(period, now);
  const songs = new Map<string, Rank>();
  const artists = new Map<string, Rank>();
  const albums = new Map<string, Rank>();
  let knownMs = 0;
  let measured = 0;
  let unavailable = 0;
  // Assign the entire measurement to the event date. No intervals are inferred.
  const entries = history
    .filter(
      e =>
        e.playedAt >= start &&
        e.playedAt <= now &&
        Number.isFinite(new Date(e.playedAt).getTime()),
    )
    .sort((a, b) => b.playedAt - a.playedAt);
  for (const { trackId, listenedMs } of entries) {
    if (
      listenedMs !== undefined &&
      Number.isFinite(listenedMs) &&
      listenedMs >= 0
    ) {
      knownMs += listenedMs;
      measured++;
    }
    const track = library.get(trackId);
    if (!track) {
      unavailable++;
      continue;
    }
    count(songs, trackId, track.title, track);
    const artist = track.artist.trim();
    const album = track.album.trim();
    if (artist) count(artists, artist.toLowerCase(), artist);
    if (album)
      count(
        albums,
        track.albumId ? 'id:' + track.albumId : JSON.stringify([artist, album]),
        album,
      );
  }
  return {
    entries,
    historyComplete,
    unavailable,
    measured,
    listenedMs: measured ? knownMs : null,
    songs: ranked(songs),
    artists: ranked(artists),
    albums: ranked(albums),
  };
}

export function formatListeningTime(ms: number | null) {
  if (ms === null) return 'Sin medir';
  if (ms > 0 && ms < 1000) return '< 1 s';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return [
    minutes >= 60 ? `${Math.floor(minutes / 60)} h` : '',
    minutes % 60 ? `${minutes % 60} min` : '',
    seconds % 60 || !seconds ? `${seconds % 60} s` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

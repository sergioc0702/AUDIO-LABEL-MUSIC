import {
  formatListeningTime,
  indexTracks,
  listeningStats,
  periodStart,
} from '../../../src/features/listeningStats/stats';
import type { Track } from '../../../src/types/Track';

const now = new Date(2024, 0, 7, 13).getTime();
function song(id: string): Track {
  return {
    id,
    title: id,
    uri: id,
    artist: 'A',
    album: 'B',
    albumId: '1',
    duration: 999,
    dateAdded: 0,
    artwork: null,
  };
}
const library = indexTracks([song('a')]);
const event = { trackId: 'a', playedAt: now };

test('local boundaries include midnight and Sunday belongs to the previous Monday', () => {
  const start = new Date(2024, 0, 1).getTime();
  expect(periodStart('day', now)).toBe(new Date(2024, 0, 7).getTime());
  expect(periodStart('week', now)).toBe(start);
  expect(periodStart('week', new Date(2024, 0, 8).getTime())).toBe(
    new Date(2024, 0, 8).getTime(),
  );
  expect(periodStart('month', new Date(2024, 1, 29).getTime())).toBe(
    new Date(2024, 1, 1).getTime(),
  );
  expect(periodStart('year', now)).toBe(start);
  const data = [start - 1, start, now, now + 1, NaN].map(playedAt => ({
    ...event,
    playedAt,
  }));
  expect(
    listeningStats(library, data, true, 'week', now).entries.map(
      e => e.playedAt,
    ),
  ).toEqual([now, start]);
  expect(listeningStats(library, data, true, 'all', now).entries).toHaveLength(
    3,
  );
});
test('duplicates, missing tracks and incomplete measurements remain distinct', () => {
  const measured = { ...event, listenedMs: 1250 };
  const result = listeningStats(
    library,
    [
      measured,
      measured,
      event,
      { ...event, trackId: 'gone', listenedMs: 500 },
      { ...event, listenedMs: 0 },
      { ...event, listenedMs: -1 },
      { ...event, listenedMs: Infinity },
    ],
    false,
    'all',
    now,
  );
  expect(result).toMatchObject({
    historyComplete: false,
    unavailable: 1,
    measured: 4,
    listenedMs: 3000,
    songs: [{ plays: 6 }],
    artists: [{ plays: 6 }],
    albums: [{ plays: 6 }],
  });
});
test('no invented duration for empty or unmeasured history', () => {
  for (const history of [[], [event]]) {
    expect(
      listeningStats(library, history, true, 'all', now).listenedMs,
    ).toBeNull();
  }
  expect(formatListeningTime(null)).toBe('Sin medir');
  expect(formatListeningTime(0)).toBe('0 s');
  expect(formatListeningTime(3661000)).toBe('1 h 1 min 1 s');
});
test('10,000 tracks, same album titles with distinct IDs and shared artist', () => {
  const tracks = Array.from({ length: 10000 }, (_, i) => ({
    ...song(String(i)),
    albumId: String(i % 2),
  }));
  const history = tracks.map(({ id }, i) => ({
    trackId: id,
    playedAt: now - i,
  }));
  const result = listeningStats(
    indexTracks(tracks),
    [...history, history[9999]],
    true,
    'all',
    now,
  );
  expect(result.songs).toHaveLength(10000);
  expect(result.songs[0].id).toBe('9999');
  expect(result.artists[0].plays).toBe(10001);
  expect(result.albums.map(a => a.plays)).toEqual([5001, 5000]);
});

import { normalizeGenre, sortTracks } from '../../src/domain/sortTracks';
import { groupAlbums, groupGenres } from '../../src/domain/collections';
import {
  buildQueueMoves,
  restoreUpcomingTrackOrder,
  shuffleUpcomingTracks,
} from '../../src/domain/shuffleQueue';
import type { Track } from '../../src/types/Track';

const tracks: Track[] = [
  {
    id: '1',
    uri: 'file:///one.mp3',
    title: 'tema 10',
    artist: 'Luna',
    album: 'Noche',
    albumId: '1',
    duration: 180,
    dateAdded: 100,
    artwork: null,
  },
  {
    id: '2',
    uri: 'file:///two.mp3',
    title: 'Tema 2',
    artist: 'Álvaro',
    album: 'Día',
    albumId: '2',
    duration: 240,
    dateAdded: 300,
    artwork: null,
  },
];

test('sorts tracks by title naturally without mutating the library', () => {
  const sorted = sortTracks(tracks, 'titleAsc');

  expect(sorted.map(track => track.id)).toEqual(['2', '1']);
  expect(sortTracks(tracks, 'titleDesc').map(track => track.id)).toEqual([
    '1',
    '2',
  ]);
  expect(tracks.map(track => track.id)).toEqual(['1', '2']);
});

test('sorts tracks by recently added', () => {
  expect(sortTracks(tracks, 'dateAdded').map(track => track.id)).toEqual([
    '2',
    '1',
  ]);
});

test('sorts by artist, album, duration, year, and disc then track number', () => {
  const numbered: Track[] = [
    {
      ...tracks[0],
      title: 'C',
      artist: 'Zeta',
      album: 'Disco',
      year: 2002,
      discNumber: 2,
      trackNumber: 1,
    },
    {
      ...tracks[1],
      title: 'A',
      artist: 'Alba',
      album: 'Disco',
      year: 1999,
      discNumber: 1,
      trackNumber: 2,
    },
    {
      ...tracks[0],
      id: '3',
      title: 'B',
      artist: 'Alba',
      album: 'Disco',
      year: 1999,
      discNumber: 1,
      trackNumber: 1,
    },
  ];

  expect(sortTracks(numbered, 'artist').map(track => track.id)).toEqual([
    '2',
    '3',
    '1',
  ]);
  expect(sortTracks(numbered, 'albumTrack').map(track => track.id)).toEqual([
    '3',
    '2',
    '1',
  ]);
  expect(sortTracks(numbered, 'duration').map(track => track.id)).toEqual([
    '3',
    '1',
    '2',
  ]);
  expect(sortTracks(numbered, 'year').map(track => track.id)).toEqual([
    '2',
    '3',
    '1',
  ]);
});

test('groups multiple genre labels and merges equivalent Finnish labels', () => {
  const tagged = [
    { ...tracks[0], genre: 'Rock; Metalli' },
    { ...tracks[1], genre: 'Metal | Latinalainen musiikki' },
  ];
  const groups = groupGenres(tagged);
  expect(groups.map(group => group.name)).toEqual(['Latina', 'Metal', 'Rock']);
  expect(
    groups.find(group => group.name === 'Metal')?.tracks.map(track => track.id),
  ).toEqual(['1', '2']);
});

test('normalizes known English genre labels to Spanish', () => {
  expect(normalizeGenre('  alternative   rock ')).toBe('Rock alternativo');
  expect(normalizeGenre('Cumbia')).toBe('Cumbia');
  expect(normalizeGenre(null)).toBe('');
  expect(normalizeGenre('Metalli')).toBe('Metal');
  expect(normalizeGenre('Latinalainen musiikki')).toBe('Latina');
});

test('shuffles only upcoming tracks and restores their original order', () => {
  const queue = [
    tracks[0],
    tracks[1],
    { ...tracks[1], id: '3', uri: 'file:///three.mp3' },
  ];
  const shuffled = shuffleUpcomingTracks(queue, '1', () => 0);

  expect(shuffled.map(track => track.id)).toEqual(['1', '3', '2']);
  const restored = restoreUpcomingTrackOrder(shuffled, queue, '1');

  expect(restored.map(track => track.id)).toEqual(['1', '2', '3']);
});

test('builds moves from the current native order while protecting the active item', () => {
  expect(buildQueueMoves(['1', '3', '2'], ['1', '2', '3'], 1)).toEqual([
    { from: 2, to: 1 },
  ]);
});

test('rejects queue snapshots that changed during an ordering operation', () => {
  expect(() => buildQueueMoves(['1', '2'], ['1', '3'], 1)).toThrow(
    'La cola cambió mientras se reordenaba.',
  );
});

test('album pages follow disc and track numbers even if titles sort differently', () => {
  const songs = [2, 1, 1].map((discNumber, i) => ({
    ...tracks[0],
    id: String(i),
    discNumber,
    trackNumber: 3 - i,
  }));
  expect(groupAlbums(songs)[0].tracks.map(song => song.id)).toEqual([
    '2',
    '1',
    '0',
  ]);
});
test('same genre with different casing counts a song only once', () => {
  expect(
    groupGenres([{ ...tracks[0], genre: 'Test, test' }])[0].tracks,
  ).toHaveLength(1);
});

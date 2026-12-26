import type { Playlist, Track } from '../../src/types/Track';
import { buildBackup, matchBackup, readBackup } from '../../src/domain/backup';

function makeTrack(id: string, title: string, artist = 'Artista'): Track {
  return {
    id,
    uri: `content://media/${id}`,
    title,
    artist,
    album: 'Álbum',
    albumId: '1',
    duration: 180,
    dateAdded: 1,
    artwork: null,
  };
}

const tracks = [makeTrack('1', 'Canción'), makeTrack('2', 'Otra')];
const playlists: Playlist[] = [
  { id: 'p', name: 'Gym', createdAt: 1, trackIds: ['2', 'ya-no-existe', '1'] },
];

test('saves favorites and lists by song name, in order', () => {
  const backup = buildBackup(tracks, new Set(['1']), playlists);

  expect(backup.favorites).toEqual([
    { title: 'Canción', artist: 'Artista', album: 'Álbum' },
  ]);
  expect(backup.playlists[0].tracks.map(track => track.title)).toEqual([
    'Otra',
    'Canción',
  ]);
});

test('finds the songs on a phone where their ids are different', () => {
  const backup = buildBackup(tracks, new Set(['1']), playlists);
  const otherPhone = [makeTrack('50', 'CANCION'), makeTrack('60', 'Otra')];

  const result = matchBackup(backup, otherPhone);

  expect(result.favoriteIds).toEqual(['50']);
  expect(result.playlists).toEqual([{ name: 'Gym', trackIds: ['60', '50'] }]);
  expect(result.missingCount).toBe(0);
});

test('uses album metadata to disambiguate duplicate titles and artists', () => {
  const backup = buildBackup(
    [
      { ...makeTrack('1', 'Remix'), album: 'Versiones' },
      { ...makeTrack('2', 'Remix'), album: 'Colaboraciones' },
    ],
    new Set(['2']),
    [],
  );
  const otherPhone = [
    { ...makeTrack('50', 'Remix'), album: 'Versiones' },
    { ...makeTrack('60', 'Remix'), album: 'Colaboraciones' },
  ];

  expect(matchBackup(backup, otherPhone).favoriteIds).toEqual(['60']);
});

test('does not guess when an older backup matches multiple local tracks', () => {
  const backup = {
    version: 1 as const,
    favorites: [{ title: 'Remix', artist: 'Artista' }],
    playlists: [],
  };
  const duplicates = [
    { ...makeTrack('1', 'Remix'), album: 'Versiones' },
    { ...makeTrack('2', 'Remix'), album: 'Colaboraciones' },
  ];

  const result = matchBackup(backup, duplicates);

  expect(result.favoriteIds).toEqual([]);
  expect(result.missingCount).toBe(1);
});

test('counts each song missing from this phone once', () => {
  const backup = buildBackup(tracks, new Set(['1']), playlists);

  const result = matchBackup(backup, [makeTrack('60', 'Otra')]);

  expect(result.favoriteIds).toEqual([]);
  expect(result.playlists[0].trackIds).toEqual(['60']);
  expect(result.missingCount).toBe(1);
});

test('reads a saved backup back', () => {
  const backup = buildBackup(tracks, new Set(['1']), playlists);

  expect(readBackup(JSON.stringify(backup))).toEqual(backup);
});

test.each([
  ['text that is not JSON', 'hola'],
  ['another JSON file', '{"a":1}'],
  ['an unknown version', '{"version":3,"favorites":[],"playlists":[]}'],
  [
    'a list without a name',
    '{"version":1,"favorites":[],"playlists":[{"name":" ","tracks":[]}]}',
  ],
  ['a damaged song', '{"version":1,"favorites":[{"title":1}],"playlists":[]}'],
])('rejects %s', (_name, text) => {
  expect(readBackup(text)).toBeNull();
});
test('rejects duplicate playlist names before restoring any data', () => {
  const backup = buildBackup(tracks, new Set(), playlists);
  backup.playlists.push({ name: ' GYM ', tracks: [] });
  expect(readBackup(JSON.stringify(backup))).toBeNull();
});

test('round trips 10000 tracks and reports ambiguous duplicates', () => {
  const library = Array.from({ length: 10000 }, (_, i) =>
    makeTrack(String(i), 'Song ' + i),
  );
  const ids = library.map(track => track.id);
  const backup = buildBackup(library, new Set(ids), [
    { ...playlists[0], trackIds: ids },
  ]);
  const restored = matchBackup(readBackup(JSON.stringify(backup))!, library);
  expect(restored.favoriteIds).toEqual(ids);
  expect(restored.playlists[0].trackIds).toEqual(ids);
  expect(matchBackup(backup, [...library, library[0]]).missingCount).toBe(1);
});

test('v2 includes extra data without serializing device file locations', () => {
  const source = {
    ...makeTrack('1', 'Canción'),
    uri: 'content://private/uri',
    filePath: '/private/file.mp3',
  };
  const backup = buildBackup([source], new Set(['1']), [], {
    preferences: { hideShortAudio: 'true' },
    lyrics: [{ track: source, contents: '[00:01.00]Hola' }],
    history: [{ track: source, playedAt: 1000, listenedMs: 500 }],
  });
  const json = JSON.stringify(backup);
  expect(backup.version).toBe(2);
  expect(json).not.toContain('content://');
  expect(json).not.toContain('/private/file.mp3');
  expect(readBackup(json)).toEqual(backup);
});

test('still reads v1 files without optional data', () => {
  expect(readBackup('{"version":1,"favorites":[],"playlists":[]}')).toEqual({
    version: 1,
    favorites: [],
    playlists: [],
  });
});

test('restores listening history without playlists and skips missing tracks', () => {
  const track = tracks[0];
  const saved = buildBackup([track], new Set(), [], {
    history: [{ track, playedAt: 1234 }],
  });
  const parsed = readBackup(JSON.stringify(saved))!;
  expect(matchBackup(parsed, [{ ...track, id: 'new' }]).history).toEqual([
    { trackId: 'new', playedAt: 1234 },
  ]);
  expect(matchBackup(parsed, []).missingCount).toBe(1);
});
test('damaged v2 extras never reach the restore dialog', () => {
  expect(
    readBackup(
      JSON.stringify({
        version: 2,
        playlists: [],
        favorites: [],
        lyrics: [null],
      }),
    ),
  ).toBeNull();
  expect(
    readBackup(
      JSON.stringify({
        version: 2,
        playlists: [],
        favorites: [],
        preferences: { corrections: 99 },
      }),
    ),
  ).toBeNull();
});

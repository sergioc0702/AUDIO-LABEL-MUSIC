import type { Playlist, Track } from '../types/Track';
import { normalizeText } from './collections';
import type { Appearance } from '../themes/catalog';

type BackupTrack = { title: string; artist: string; album?: string };

export type LibraryBackup = {
  version: 1 | 2;
  favorites: BackupTrack[];
  playlists: { name: string; tracks: BackupTrack[] }[];
  /** Optional v2 data keeps older v1 files readable. */
  preferences?: Record<string, unknown>;
  lyrics?: { track: BackupTrack; contents: string }[];
  history?: { track: BackupTrack; playedAt: number; listenedMs?: number }[];
  appearance?: Partial<Appearance>;
};

export type BackupExtras = Pick<
  LibraryBackup,
  'preferences' | 'lyrics' | 'history' | 'appearance'
>;

function toBackupTrack({ title, artist, album }: BackupTrack): BackupTrack {
  return { title, artist, album };
}

function trackKey({ title, artist, album }: BackupTrack) {
  return `${normalizeText(title)}|${normalizeText(artist)}|${normalizeText(
    album ?? '',
  )}`;
}

function legacyTrackKey({ title, artist }: BackupTrack) {
  return `${normalizeText(title)}|${normalizeText(artist)}`;
}

/** Saves songs by name: their ids change from one phone to another. */
export function buildBackup(
  tracks: Track[],
  favoriteIds: Set<string>,
  playlists: Playlist[],
  extras: BackupExtras = {},
): LibraryBackup {
  const tracksById = new Map(tracks.map(track => [track.id, track]));
  return {
    version: 2,
    favorites: tracks
      .filter(track => favoriteIds.has(track.id))
      .map(toBackupTrack),
    playlists: playlists.map(playlist => ({
      name: playlist.name,
      tracks: playlist.trackIds
        .map(id => tracksById.get(id))
        .filter((track): track is Track => track !== undefined)
        .map(toBackupTrack),
    })),
    ...extras,
    lyrics: extras.lyrics?.map(item => ({
      track: toBackupTrack(item.track),
      contents: item.contents,
    })),
    history: extras.history?.map(item => ({
      track: toBackupTrack(item.track),
      playedAt: item.playedAt,
      listenedMs: item.listenedMs,
    })),
  };
}

function isBackupTrack(value: unknown): value is BackupTrack {
  const track = value as BackupTrack | null;
  return (
    typeof track?.title === 'string' &&
    typeof track?.artist === 'string' &&
    (track.album === undefined || typeof track.album === 'string')
  );
}

export function readBackup(text: string): LibraryBackup | null {
  let backup: LibraryBackup;
  try {
    backup = JSON.parse(text);
  } catch {
    return null;
  }
  const valid =
    (backup?.version === 1 || backup?.version === 2) &&
    Array.isArray(backup.favorites) &&
    backup.favorites.every(isBackupTrack) &&
    Array.isArray(backup.playlists) &&
    backup.playlists.every(
      playlist =>
        typeof playlist?.name === 'string' &&
        playlist.name.trim().length > 0 &&
        Array.isArray(playlist.tracks) &&
        playlist.tracks.every(isBackupTrack),
    );
  if (!valid) return null;
  const names = backup.playlists.map(list => list.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) return null;
  if (backup.version === 1) {
    return {
      version: 1,
      favorites: backup.favorites,
      playlists: backup.playlists,
    };
  }
  if (backup.version === 2) {
    const preferencesValid =
      backup.preferences === undefined ||
      (!!backup.preferences &&
        typeof backup.preferences === 'object' &&
        !Array.isArray(backup.preferences) &&
        Object.values(backup.preferences).every(
          value => typeof value === 'string',
        ));
    const lyricsValid =
      backup.lyrics === undefined ||
      (Array.isArray(backup.lyrics) &&
        backup.lyrics.every(
          item =>
            isBackupTrack(item?.track) && typeof item.contents === 'string',
        ));
    const historyValid =
      backup.history === undefined ||
      (Array.isArray(backup.history) &&
        backup.history.length <= 500 &&
        backup.history.every(
          item =>
            isBackupTrack(item?.track) &&
            Number.isFinite(item.playedAt) &&
            item.playedAt > 0 &&
            (item.listenedMs === undefined ||
              (Number.isFinite(item.listenedMs) && item.listenedMs >= 0)),
        ));
    const appearanceValid =
      backup.appearance === undefined ||
      (!!backup.appearance &&
        typeof backup.appearance === 'object' &&
        (backup.appearance.themeId === undefined ||
          typeof backup.appearance.themeId === 'string') &&
        (backup.appearance.paletteId === undefined ||
          typeof backup.appearance.paletteId === 'string'));
    if (!preferencesValid || !lyricsValid || !historyValid || !appearanceValid)
      return null;
  }
  return backup;
}

/** Finds the saved songs in this library. Those not on this phone are counted. */
export function matchBackup(backup: LibraryBackup, tracks: Track[]) {
  const idsByKey = new Map<string, string[]>();
  const idsByLegacyKey = new Map<string, string[]>();
  tracks.forEach(track => {
    const fullKey = trackKey(track);
    const legacyKey = legacyTrackKey(track);
    const full = idsByKey.get(fullKey) ?? [];
    full.push(track.id);
    idsByKey.set(fullKey, full);
    const legacy = idsByLegacyKey.get(legacyKey) ?? [];
    legacy.push(track.id);
    idsByLegacyKey.set(legacyKey, legacy);
  });
  const missing = new Set<string>();
  const findIds = (saved: BackupTrack[]) =>
    saved.flatMap(track => {
      const key =
        track.album === undefined ? legacyTrackKey(track) : trackKey(track);
      const ids =
        track.album === undefined ? idsByLegacyKey.get(key) : idsByKey.get(key);
      if (ids?.length !== 1) {
        missing.add(key);
        return [];
      }
      return ids;
    });

  return {
    favoriteIds: findIds(backup.favorites),
    playlists: backup.playlists.map(playlist => ({
      name: playlist.name.trim(),
      trackIds: findIds(playlist.tracks),
    })),

    lyrics: (backup.lyrics ?? []).flatMap(item => {
      const ids = findIds([item.track]);
      return ids?.length === 1
        ? [{ trackId: ids[0], contents: item.contents }]
        : [];
    }),
    history: (backup.history ?? []).flatMap(item => {
      const ids = findIds([item.track]);
      return ids?.length === 1
        ? [
            {
              trackId: ids[0],
              playedAt: item.playedAt,
              listenedMs: item.listenedMs,
            },
          ]
        : [];
    }),
    missingCount: missing.size,
  };
}

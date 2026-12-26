import { NativeModules } from 'react-native';
import type { Appearance } from '../themes/catalog';
import type {
  Playlist,
  RecentPlayback,
  TopPlayed,
  Track,
} from '../types/Track';

type MusicLibraryModule = {
  getTracks(): Promise<Track[]>;
  getFavoriteTrackIds(): Promise<string[]>;
  setTrackFavorite(trackId: string, isFavorite: boolean): Promise<void>;
  deleteTrack(trackId: string): Promise<boolean>;
  getPlaylists(): Promise<Playlist[]>;
  createPlaylist(name: string): Promise<Playlist>;
  renamePlaylist(playlistId: string, name: string): Promise<void>;
  deletePlaylist(playlistId: string): Promise<void>;
  setPlaylistTracks(playlistId: string, trackIds: string[]): Promise<void>;
  recordPlaybackHistory(trackId: string): Promise<number>;
  getListeningHistory(): Promise<(RecentPlayback & { listenedMs?: number })[]>;
  updateListeningTime(id: number, ms: number): Promise<void>;
  getRecentPlayback(): Promise<RecentPlayback[]>;
  getTopPlayed(): Promise<TopPlayed[]>;
  clearPlaybackHistory(): Promise<void>;
  restoreLibrary(data: string): Promise<void>;
  storeProgress(index: number, position: number): Promise<void>;
  saveSession(session: string): Promise<void>;
  getSession(): Promise<string | null>;
  savePreference(key: string, value: string): Promise<void>;
  getPreference(key: string): Promise<string | null>;
  shareTrack(trackId: string, title: string): Promise<void>;
  exportBackup(fileName: string, contents: string): Promise<boolean>;
  importBackup(): Promise<string | null>;
  exportPlaylistFile(fileName: string, contents: string): Promise<boolean>;
  exportMp3Copy(
    trackId: string,
    metadata: string,
    coverUri: string | null,
  ): Promise<boolean>;
  pickMp3Cover(): Promise<string | null>;
  importPlaylistFile(): Promise<string | null>;
  importLyricsFile(): Promise<string | null>;
  getLyrics(trackId: string): Promise<string | null>;
  saveLyrics(trackId: string, contents: string): Promise<void>;
  deleteLyrics(trackId: string): Promise<void>;
  getPixelCover(
    uri: string,
    size: number,
    dark: string,
    light: string,
  ): Promise<string | null>;
  getMediaVolume(): Promise<MediaVolume>;
  setMediaVolume(level: number): Promise<MediaVolume>;
  startVolumeUpdates(): void;
  stopVolumeUpdates(): void;
  saveAppearance(appearance: string): Promise<void>;
  getAppearance(): Promise<string | null>;
  getPlaybackRate(): Promise<number>;
  setPlaybackRate(rate: number): Promise<void>;
  getEqualizerSettings(): Promise<EqualizerSettings>;
  setEqualizerSettings(enabled: boolean, bandGainsDb: number[]): Promise<void>;
  saveWidgetLook(look: string): void;
  refreshWidget(progressOnly: boolean): void;
  setNotificationShuffle(enabled: boolean): void;
  refreshNotification(): void;
  getPlaybackTuning(): Promise<PlaybackTuning>;
  setVolumeLeveling(enabled: boolean): Promise<void>;
  setCrossfadeSeconds(seconds: number): Promise<void>;
  setCrossfadeSuppressed(suppressed: boolean): void;
  setAsRingtone(trackId: string): Promise<'done' | 'permission'>;
  deleteTracks(trackIds: string[]): Promise<string[]>;
};

/** Sound options applied by the native player. */
export type PlaybackTuning = { levelVolume: boolean; crossfadeSeconds: number };

/** Media volume from 0 to 1. Fixed-volume devices cannot change it. */
export type MediaVolume = { level: number; fixed: boolean };

export function getMediaVolume(): Promise<MediaVolume> {
  return (
    musicLibrary?.getMediaVolume() ??
    Promise.resolve({ level: 0.5, fixed: true })
  );
}

export function setMediaVolume(level: number): Promise<MediaVolume> {
  return (
    musicLibrary?.setMediaVolume(level) ??
    Promise.resolve({ level, fixed: true })
  );
}

export function startVolumeUpdates() {
  musicLibrary?.startVolumeUpdates();
}

export function stopVolumeUpdates() {
  musicLibrary?.stopVolumeUpdates();
}

export type EqualizerSettings = {
  enabled: boolean;
  bandGainsDb: number[];
};

const musicLibrary = NativeModules.MusicLibrary as
  | MusicLibraryModule
  | undefined;

export function getDeviceTracks(): Promise<Track[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }

  return musicLibrary.getTracks().then(nativeTracks => {
    const artworkByAlbum = new Map<string, string>();
    nativeTracks.forEach(track => {
      if (track.artwork) {
        artworkByAlbum.set(track.albumId, track.artwork);
      }
    });

    return nativeTracks.map(track => ({
      ...track,
      artwork: track.artwork ?? artworkByAlbum.get(track.albumId) ?? null,
    }));
  });
}

export function getFavoriteTrackIds(): Promise<string[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getFavoriteTrackIds();
}

export function setTrackFavorite(
  trackId: string,
  isFavorite: boolean,
): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setTrackFavorite(trackId, isFavorite);
}

export function deleteTrackFromDevice(trackId: string): Promise<boolean> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.deleteTrack(trackId);
}

export function getPlaylists(): Promise<Playlist[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getPlaylists();
}

export function createPlaylist(name: string): Promise<Playlist> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.createPlaylist(name);
}

export function renamePlaylist(
  playlistId: string,
  name: string,
): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.renamePlaylist(playlistId, name);
}

export function deletePlaylist(playlistId: string): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.deletePlaylist(playlistId);
}

export function setPlaylistTracks(
  playlistId: string,
  trackIds: string[],
): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setPlaylistTracks(playlistId, trackIds);
}

export async function getListeningHistory() {
  if (!musicLibrary) throw new Error('El módulo de música no está disponible.');
  return musicLibrary.getListeningHistory();
}

export async function updateListeningTime(id: number, ms: number) {
  if (!musicLibrary) throw new Error('El módulo de música no está disponible.');
  await musicLibrary.updateListeningTime(id, ms);
}

export function recordPlaybackHistory(trackId: string): Promise<number> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.recordPlaybackHistory(trackId);
}

export function getRecentPlayback(): Promise<RecentPlayback[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getRecentPlayback();
}

export function getTopPlayed(): Promise<TopPlayed[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getTopPlayed();
}

export async function restoreLibrary(data: {
  favoriteIds: string[];
  playlists: { name: string; trackIds: string[] }[];
  history?: { trackId: string; playedAt: number; listenedMs?: number }[];
}) {
  if (!musicLibrary)
    throw new Error('El módulo nativo de música no está disponible.');
  await musicLibrary.restoreLibrary(JSON.stringify(data));
}

export async function storeProgress(index: number, position: number) {
  if (
    !musicLibrary ||
    !Number.isInteger(index) ||
    index < 0 ||
    !Number.isFinite(position) ||
    position < 0
  )
    return;
  await musicLibrary.storeProgress(index, position);
}

export function storeSession(session: string): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.saveSession(session);
}

export function getStoredSession(): Promise<string | null> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getSession();
}

export function storePreference(key: string, value: string): Promise<void> {
  if (!musicLibrary) {
    return Promise.resolve();
  }
  return musicLibrary.savePreference(key, value);
}

export async function getStoredPreference(key: string): Promise<string | null> {
  return (await musicLibrary?.getPreference(key)) ?? null;
}

export function shareTrackFile(trackId: string, title: string): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.shareTrack(trackId, title);
}

/** Resolves false if the person cancels the file picker. */
export function exportBackupFile(
  fileName: string,
  contents: string,
): Promise<boolean> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.exportBackup(fileName, contents);
}

/** Resolves null if the person cancels the file picker. */
export function importBackupFile(): Promise<string | null> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.importBackup();
}

export function exportM3uFile(
  fileName: string,
  contents: string,
): Promise<boolean> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.exportPlaylistFile(fileName, contents);
}

/** Opens Android's save picker and writes a separate MP3 copy with the supplied tags. */
export function exportEditedMp3(
  track: Track,
  metadata: {
    title: string;
    artist: string;
    album: string;
    genre: string;
    year: string;
  },
  coverUri: string | null = track.artwork,
): Promise<boolean> {
  if (!musicLibrary)
    throw new Error('El módulo nativo de música no está disponible.');
  return musicLibrary.exportMp3Copy(
    track.id,
    JSON.stringify(metadata),
    coverUri,
  );
}

export function pickMp3Cover(): Promise<string | null> {
  if (!musicLibrary)
    throw new Error('El módulo nativo de música no está disponible.');
  return musicLibrary.pickMp3Cover();
}

export function importM3uFile(): Promise<string | null> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.importPlaylistFile();
}

export function importLrcFile(): Promise<string | null> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.importLyricsFile();
}

/**
 * A pixel-art copy of a cover in shades between two colors, as a cached image
 * file URI. Null when the cover cannot be read.
 */
export function getPixelCover(
  uri: string,
  size: number,
  dark: string,
  light: string,
): Promise<string | null> {
  return (
    musicLibrary?.getPixelCover(uri, size, dark, light) ?? Promise.resolve(null)
  );
}

export function getStoredLyrics(trackId: string): Promise<string | null> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getLyrics(trackId);
}

export function storeLyrics(trackId: string, contents: string): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.saveLyrics(trackId, contents);
}

export function removeStoredLyrics(trackId: string): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.deleteLyrics(trackId);
}

export function storeAppearance(appearance: Appearance): Promise<void> {
  if (!musicLibrary) {
    return Promise.resolve();
  }
  return musicLibrary.saveAppearance(JSON.stringify(appearance));
}

export async function getStoredAppearance(): Promise<Partial<Appearance> | null> {
  const stored = await musicLibrary?.getAppearance();
  return stored ? JSON.parse(stored) : null;
}

export function clearPlaybackHistory(): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.clearPlaybackHistory();
}

export function getPlaybackRate(): Promise<number> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getPlaybackRate();
}

export function setPlaybackRate(rate: number): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setPlaybackRate(rate);
}

export function getEqualizerSettings(): Promise<EqualizerSettings> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.getEqualizerSettings();
}

export function setEqualizerSettings(
  enabled: boolean,
  bandGainsDb: number[],
): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setEqualizerSettings(enabled, bandGainsDb);
}

/** The notification shows whether shuffle is on; the app keeps it in sync. */
export function setNotificationShuffle(enabled: boolean) {
  musicLibrary?.setNotificationShuffle?.(enabled);
}

/** Redraws the notification buttons, e.g. after a favorite changed. */
export function refreshNotification() {
  musicLibrary?.refreshNotification?.();
}

/** What the home-screen widget draws: the theme, its palette and its fonts. */
export type WidgetLook = {
  theme: string;
  colors: Record<string, string>;
  skin: Record<string, string>;
  display?: string;
  body?: string;
};

/** Dresses the home-screen widget in the active theme and palette. */
export function storeWidgetLook(look: WidgetLook) {
  musicLibrary?.saveWidgetLook?.(JSON.stringify(look));
}

/** Redraws the widget, e.g. so that its progress bar moves. */
export function refreshWidget(progressOnly = false) {
  musicLibrary?.refreshWidget?.(progressOnly);
}

export function getPlaybackTuning(): Promise<PlaybackTuning> {
  return (
    musicLibrary?.getPlaybackTuning() ??
    Promise.resolve({ levelVolume: false, crossfadeSeconds: 0 })
  );
}

export function setVolumeLeveling(enabled: boolean): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setVolumeLeveling(enabled);
}

export function setCrossfadeSeconds(seconds: number): Promise<void> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setCrossfadeSeconds(seconds);
}

/** The next song change plays without blending while this is on. */
export function setCrossfadeSuppressed(suppressed: boolean) {
  musicLibrary?.setCrossfadeSuppressed?.(suppressed);
}

/** Resolves "permission" when Android first needs the person to allow it. */
export function setTrackAsRingtone(
  trackId: string,
): Promise<'done' | 'permission'> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.setAsRingtone(trackId);
}

/** Deletes several songs with one confirmation; resolves the deleted ids. */
export function deleteTracksFromDevice(trackIds: string[]): Promise<string[]> {
  if (!musicLibrary) {
    throw new Error('El módulo nativo de música no está disponible.');
  }
  return musicLibrary.deleteTracks(trackIds);
}

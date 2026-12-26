import { useCallback } from 'react';
import { Alert } from 'react-native';
import {
  restoreLibrary,
  exportBackupFile,
  getPlaylists,
  getStoredLyrics,
  getListeningHistory,
  getStoredPreference,
  getStoredAppearance,
  importBackupFile,
  importLrcFile,
  removeStoredLyrics,
  setTrackAsRingtone,
  shareTrackFile,
  storeLyrics,
  storePreference,
  storeAppearance,
} from '../../native/musicLibrary';
import type { Playlist, Track } from '../../types/Track';
import { buildBackup, matchBackup, readBackup } from '../../domain/backup';
import {
  packCorrections,
  mergeCorrections,
} from '../../domain/backupCorrections';
import { appThemes, resolveAppearance } from '../../themes/catalog';
import { parseLrc } from '../../domain/lyrics';
import { formatTrackCount } from '../../utils/formatTrackCount';
import { describeFailure } from './failure';
import type { Notices } from './useNotices';

/**
 * What goes in and out of files: sharing a song, the ringtone, the backup and
 * the lyrics saved on the phone.
 */
export function useTrackFiles({
  tracks,
  backupTracks = tracks,
  favoriteIds,
  setFavoriteIds,
  playlists,
  setPlaylists,
  setQueueTrackDialog,
  setErrorMessage,
  showQueueNotice,
}: {
  tracks: Track[];
  /** Raw MediaStore tracks, before local metadata corrections. */
  backupTracks?: Track[];
  favoriteIds: Set<string>;
  setFavoriteIds: (update: (ids: Set<string>) => Set<string>) => void;
  playlists: Playlist[];
  setPlaylists: (playlists: Playlist[]) => void;
  setQueueTrackDialog: (dialog: null) => void;
} & Pick<Notices, 'setErrorMessage' | 'showQueueNotice'>) {
  async function shareTrack(track: Track) {
    setQueueTrackDialog(null);
    try {
      await shareTrackFile(track.id, track.title);
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudo compartir la canción',
          'No se pudo compartir la canción.',
        ),
      );
    }
  }
  async function setRingtone(track: Track) {
    setQueueTrackDialog(null);
    try {
      const result = await setTrackAsRingtone(track.id);
      if (result === 'permission') {
        Alert.alert(
          'Permiso necesario',
          'Activa “Modificar ajustes del sistema” para Mi Música en la pantalla que se abrió y vuelve a elegir la canción.',
        );
      } else {
        showQueueNotice(`“${track.title}” es tu tono de llamada.`);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'No se pudo cambiar el tono de llamada.',
      );
    }
  }
  async function exportLibraryBackup() {
    try {
      const preferenceKeys = [
        'hideShortAudio',
        'excludedFolders',
        ...appThemes.map(theme => `playerPreferences:${theme.id}`),
      ];
      const entries = await Promise.all(
        preferenceKeys.map(
          async key => [key, await getStoredPreference(key)] as const,
        ),
      );
      const preferences: Record<string, unknown> = Object.fromEntries(
        entries.filter(
          (entry): entry is readonly [string, string] => entry[1] !== null,
        ),
      );
      preferences.corrections = packCorrections(
        backupTracks,
        await getStoredPreference('trackEdits'),
      );
      const lyrics: { track: Track; contents: string }[] = [];
      for (let start = 0; start < backupTracks.length; start += 32) {
        const batch = backupTracks.slice(start, start + 32);
        const found = await Promise.all(
          batch.map(async track => {
            const contents = await getStoredLyrics(track.id);
            return contents ? { track, contents } : null;
          }),
        );
        lyrics.push(
          ...found.filter(
            (item): item is { track: Track; contents: string } => item !== null,
          ),
        );
      }
      const byId = new Map(backupTracks.map(track => [track.id, track]));
      const history = (await getListeningHistory()).flatMap(entry => {
        const track = byId.get(entry.trackId);
        return track
          ? [{ track, playedAt: entry.playedAt, listenedMs: entry.listenedMs }]
          : [];
      });
      const backup = buildBackup(backupTracks, favoriteIds, playlists, {
        preferences,
        lyrics,
        history,
        appearance: (await getStoredAppearance()) ?? undefined,
      });
      const date = new Date().toISOString().slice(0, 10);
      const saved = await exportBackupFile(
        `mi-musica-copia-${date}.json`,
        JSON.stringify(backup),
      );
      if (saved) {
        showQueueNotice('Copia de seguridad guardada.');
      }
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudo guardar la copia',
          'No se pudo guardar la copia de seguridad.',
        ),
      );
    }
  }
  /** Adds to what is already here: restoring never deletes favorites or lists. */
  async function restoreLibraryBackup() {
    try {
      const text = await importBackupFile();
      if (text === null) {
        return;
      }
      const backup = readBackup(text);
      if (!backup) {
        setErrorMessage('Ese archivo no es una copia de Mi Música.');
        return;
      }
      const restored = matchBackup(backup, backupTracks);
      Alert.alert(
        'Vista previa de la copia',
        `Favoritas: ${restored.favoriteIds.length} · Listas: ${
          restored.playlists.length
        } · Letras: ${restored.lyrics.length} · Escuchas: ${
          restored.history.length
        }. Se conservan los datos existentes. Los ajustes y las correcciones nuevos se aplican al volver a abrir la aplicación. ${
          restored.missingCount
            ? `Sin coincidencia: ${restored.missingCount}.`
            : ''
        }`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Añadir copia',
            onPress: () => {
              void applyBackup(backup, restored);
            },
          },
        ],
      );
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudo restaurar la copia',
          'No se pudo restaurar la copia de seguridad.',
        ),
      );
    }
  }
  async function applyBackup(
    backup: NonNullable<ReturnType<typeof readBackup>>,
    restored: ReturnType<typeof matchBackup>,
  ) {
    try {
      await restoreLibrary({
        favoriteIds: restored.favoriteIds,
        playlists: restored.playlists,
        history: restored.history,
      });
      const currentCorrections = await getStoredPreference('trackEdits');
      const packedCorrections = backup.preferences?.corrections;
      const merged = mergeCorrections(
        backupTracks,
        typeof packedCorrections === 'string' ? packedCorrections : undefined,
        currentCorrections,
      );
      if (merged) await storePreference('trackEdits', merged);
      for (const key of ['hideShortAudio', 'excludedFolders']) {
        const value = backup.preferences?.[key];
        if (
          typeof value === 'string' &&
          (await getStoredPreference(key)) === null
        )
          await storePreference(key, value);
      }
      for (const theme of appThemes) {
        const key = `playerPreferences:${theme.id}`;
        const value = backup.preferences?.[key];
        if (
          typeof value === 'string' &&
          (await getStoredPreference(key)) === null
        )
          await storePreference(key, value);
      }
      if (backup.appearance && (await getStoredAppearance()) === null) {
        const { theme, palette } = resolveAppearance(backup.appearance);
        await storeAppearance({ themeId: theme.id, paletteId: palette.id });
      }
      for (const lyric of restored.lyrics) {
        if ((await getStoredLyrics(lyric.trackId)) === null)
          await storeLyrics(lyric.trackId, lyric.contents);
      }
      setFavoriteIds(ids => new Set([...ids, ...restored.favoriteIds]));
      setPlaylists(await getPlaylists());
      showQueueNotice(
        restored.missingCount > 0
          ? `Copia restaurada. Faltan en este teléfono: ${formatTrackCount(
              restored.missingCount,
            )}.`
          : 'Copia restaurada.',
      );
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudo restaurar la copia',
          'No se pudo restaurar la copia de seguridad.',
        ),
      );
    }
  }
  async function importTrackLyrics(track: Track): Promise<boolean> {
    try {
      const contents = await importLrcFile();
      if (contents === null) {
        return false;
      }
      if (parseLrc(contents).length === 0) {
        Alert.alert(
          'Archivo LRC no válido',
          'El archivo no contiene líneas con marcas de tiempo reconocibles.',
        );
        return false;
      }
      await storeLyrics(track.id, contents);
      showQueueNotice(`Letras guardadas para ${track.title}.`);
      return true;
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudieron guardar las letras',
          'No se pudieron guardar las letras locales.',
        ),
      );
      return false;
    }
  }
  const getTrackLyrics = useCallback(
    (trackId: string): Promise<string | null> => getStoredLyrics(trackId),
    [],
  );
  async function deleteTrackLyrics(trackId: string): Promise<boolean> {
    try {
      await removeStoredLyrics(trackId);
      showQueueNotice('Letras eliminadas.');
      return true;
    } catch (error) {
      setErrorMessage(
        describeFailure(
          error,
          'No se pudieron eliminar las letras',
          'No se pudieron eliminar las letras.',
        ),
      );
      return false;
    }
  }

  return {
    shareTrack,
    setRingtone,
    exportLibraryBackup,
    restoreLibraryBackup,
    importTrackLyrics,
    getTrackLyrics,
    deleteTrackLyrics,
  };
}

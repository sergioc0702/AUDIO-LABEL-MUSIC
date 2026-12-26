import type { Track } from '../../types/Track';

export type SmartPlaylistInput = {
  tracks: readonly Track[];
  favoriteIds: ReadonlySet<string>;
  history: readonly {
    trackId: string;
    playedAt: number;
    listenedMs?: number;
  }[];
  historyComplete: boolean;
  nowMs: number;
};

const day = 86400000;

export function buildSmartPlaylists({
  tracks,
  favoriteIds,
  history,
  historyComplete,
  nowMs,
}: SmartPlaylistInput) {
  if (!Number.isFinite(nowMs) || nowMs <= 0) {
    throw new RangeError('Expected a positive timestamp in milliseconds');
  }
  const library = new Map<string, Track>();
  for (const track of tracks) {
    if (track.id && !library.has(track.id)) {
      library.set(track.id, track);
    }
  }
  const month = nowMs - 30 * day;
  const stats = new Map<string, { last: number; count: number }>();
  const artists = new Map<string, number>();
  const artistKey = (track: Track) => track.artist.trim().toLowerCase();
  let complete = historyComplete;
  for (const { trackId, playedAt } of history) {
    const track = library.get(trackId);
    if (!track) {
      continue;
    }
    if (!Number.isFinite(playedAt) || playedAt <= 0 || playedAt > nowMs) {
      complete = false;
      continue;
    }
    const stat = stats.get(trackId) ?? { last: 0, count: 0 };
    stat.last = Math.max(stat.last, playedAt);
    if (playedAt >= month) {
      stat.count++;
      const key = artistKey(track);
      if (key && key !== '<unknown>' && key !== 'artista desconocido') {
        artists.set(key, (artists.get(key) ?? 0) + 1);
      }
    }
    stats.set(trackId, stat);
  }

  const forgotten: Track[] = [];
  const recent: Track[] = [];
  const frequent: Track[] = [];
  const missing: Track[] = [];
  const rotation: Track[] = [];
  const explore: Track[] = [];
  for (const track of library.values()) {
    const stat = stats.get(track.id);
    // MediaStore DATE_ADDED is in Unix seconds.
    const added = track.dateAdded * 1000;
    if (added > 0 && added >= nowMs - 7 * day && added <= nowMs) {
      recent.push(track);
    }
    if (!stat) {
      missing.push(track);
    } else if (stat.last < month) {
      forgotten.push(track);
    }
    if (stat && stat.count >= 2) {
      rotation.push(track);
      if (favoriteIds.has(track.id)) {
        frequent.push(track);
      }
    } else if (artists.has(artistKey(track)) && !stat?.count) {
      explore.push(track);
    }
  }
  const byId = (a: Track, b: Track) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const last = (t: Track) => stats.get(t.id)?.last ?? 0;
  const count = (t: Track) => stats.get(t.id)?.count ?? 0;
  const affinity = (t: Track) => artists.get(artistKey(t)) ?? 0;
  const byFrequency = (a: Track, b: Track) =>
    count(b) - count(a) || last(b) - last(a) || byId(a, b);
  return {
    historyComplete: complete,
    lists: [
      {
        id: 'forgotten',
        title: 'Olvidadas',
        description: 'Última reproducción registrada hace más de 30 días.',
        tracks: forgotten.sort((a, b) => last(a) - last(b) || byId(a, b)),
      },
      {
        id: 'recent',
        title: 'Descubrimientos recientes',
        description: 'Añadidas a tu biblioteca en los últimos 7 días.',
        tracks: recent.sort((a, b) => b.dateAdded - a.dateAdded || byId(a, b)),
      },
      {
        id: 'frequent',
        title: 'Favoritas frecuentes',
        description: 'Favoritas con al menos dos reproducciones en 30 días.',
        tracks: frequent.sort(byFrequency),
      },
      {
        id: complete ? 'never' : 'unrecorded',
        title: complete ? 'Nunca reproducidas' : 'Sin registro reciente',
        description: complete
          ? 'Sin reproducciones en esta app.'
          : 'No aparecen en el historial disponible. Puede que ya las hayas escuchado.',
        tracks: missing.sort(byId),
      },
      {
        id: 'rotation',
        title: 'En bucle',
        description: 'Hasta 30 canciones que repetiste en los últimos 30 días.',
        tracks: rotation.sort(byFrequency).slice(0, 30),
      },
      {
        id: 'explore',
        title: 'Más de tus artistas',
        description:
          'Hasta 30 temas sin escuchas registradas en 30 días, por orden de artistas más escuchados en ese periodo.',
        tracks: explore
          .sort((a, b) => affinity(b) - affinity(a) || last(a) - last(b) || byId(a, b))
          .slice(0, 30),
      },
    ],
  };
}

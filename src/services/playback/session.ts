import TrackPlayer, { RepeatMode } from 'react-native-track-player';
import { getStoredSession, storeSession } from '../../native/musicLibrary';
import type { Track } from '../../types/Track';
import { toPlayerTrack } from './player';
import { skipNextResume } from './resumePositions';

export type PlaybackSession = {
  trackIds: string[];
  originalTrackIds: string[];
  index: number;
  position: number;
  sourceLabel: string;
  shuffle: boolean;
  repeatMode: RepeatMode;
};

type SessionDetails = Pick<
  PlaybackSession,
  'originalTrackIds' | 'sourceLabel' | 'shuffle'
>;

let details: SessionDetails = {
  originalTrackIds: [],
  sourceLabel: 'Tu biblioteca',
  shuffle: false,
};

/** What the player itself does not know: shuffle and the order to restore. */
export function getSessionDetails(): SessionDetails {
  return details;
}

/** Keeps what the player itself does not know, for the next save. */
export function rememberSessionDetails(next: Partial<SessionDetails>) {
  details = { ...details, ...next };
}

// A slow read must not resurrect a queue cleared by a later action.
let revision = 0;
export function clearSession() {
  revision++;
  return storeSession('');
}

/** Keep the unshuffled order in sync with every queue edit, including deletion. */
export function persistQueue(ids: string[], original: Pick<Track, 'id'>[]) {
  rememberSessionDetails({ originalTrackIds: original.map(item => item.id) });
  const operation = ids.length === 0 ? clearSession() : saveSession(ids);
  operation.catch(() => undefined);
}

export async function saveSession(knownIds?: string[]) {
  const request = ++revision;
  const [queue, index, progress, repeatMode] = await Promise.all([
    knownIds ??
      TrackPlayer.getQueue().then(items => items.map(item => String(item.id))),
    TrackPlayer.getActiveTrackIndex(),
    TrackPlayer.getProgress(),
    TrackPlayer.getRepeatMode(),
  ]);
  if (request !== revision || index === undefined || !queue[index]) {
    return;
  }
  const session: PlaybackSession = {
    ...details,
    trackIds: queue,
    index,
    position: progress.position,
    repeatMode,
  };
  await storeSession(JSON.stringify(session));
}

export async function readSession(): Promise<PlaybackSession | null> {
  const stored = await getStoredSession();
  if (!stored) {
    return null;
  }
  try {
    const session = JSON.parse(stored) as PlaybackSession;
    return Array.isArray(session.trackIds) ? session : null;
  } catch {
    return null;
  }
}

/**
 * Loads a saved queue without starting playback. Tracks deleted since the
 * session was saved are skipped. Returns the tracks that could be restored.
 */
export async function restoreSession(
  session: PlaybackSession,
  tracks: Track[],
): Promise<Track[]> {
  const tracksById = new Map(tracks.map(track => [track.id, track]));
  const queue = session.trackIds
    .map(id => tracksById.get(id))
    .filter((track): track is Track => track !== undefined);
  if (queue.length === 0) {
    return [];
  }
  const activeId = session.trackIds[session.index];
  // Count surviving entries before the saved slot, including duplicates.
  const before = session.trackIds
    .slice(0, session.index)
    .filter(id => tracksById.has(id)).length;
  const activeIndex = Math.min(before, queue.length - 1);

  await TrackPlayer.setPlayWhenReady(false);
  await TrackPlayer.add(queue.map(toPlayerTrack));
  skipNextResume(queue[activeIndex].id);
  await TrackPlayer.skip(
    activeIndex,
    queue[activeIndex].id === activeId ? session.position : 0,
  );
  await TrackPlayer.setRepeatMode(session.repeatMode ?? RepeatMode.Off);
  rememberSessionDetails({
    originalTrackIds: session.originalTrackIds ?? session.trackIds,
    sourceLabel: session.sourceLabel,
    shuffle: session.shuffle,
  });
  return queue;
}

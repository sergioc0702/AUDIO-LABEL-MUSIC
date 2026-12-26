import { DeviceEventEmitter } from 'react-native';
import {
  recordPlaybackHistory,
  updateListeningTime,
} from '../../native/musicLibrary';

// Measure elapsed play time, independent of playhead seeks and playback rate.
export function createListeningClock(now: () => number) {
  let playing = false;
  let trackId: string | undefined;
  let started: number | undefined;
  let elapsed = 0;
  let written = 0;
  let row: Promise<number> | undefined;

  function reportError() {
    DeviceEventEmitter.emit('listeningHistoryError');
  }

  function start() {
    if (!playing || !trackId || started !== undefined) return;
    started = now();
    if (!row) {
      row = recordPlaybackHistory(trackId)
        .then(id => {
          DeviceEventEmitter.emit('listeningHistoryChanged');
          return id;
        })
        .catch(() => {
          reportError();
          return 0;
        });
    }
  }

  async function flush(force = true) {
    const entry = row;
    const ms = Math.floor(
      elapsed + (started === undefined ? 0 : now() - started),
    );
    if (!entry || ms <= written || (!force && ms - written < 60000)) return;
    written = ms;
    try {
      const id = await entry;
      if (id) await updateListeningTime(id, ms);
    } catch {
      if (entry === row && written === ms) written = 0;
      reportError();
    }
  }

  return {
    flush,
    select(id?: string) {
      if (id === trackId) return;
      flush();
      trackId = id;
      started = undefined;
      row = undefined;
      elapsed = written = 0;
      start();
    },
    setPlaying(active: boolean) {
      playing = active;
      if (!active && started !== undefined) {
        elapsed += now() - started;
        started = undefined;
        flush();
      }
      start();
    },
  };
}

// Hermes exposes a monotonic clock even when the DOM type library is absent.
const runtime = globalThis as typeof globalThis & {
  performance?: { now(): number };
};
export const listeningClock = createListeningClock(
  () => runtime.performance?.now() ?? Date.now(),
);

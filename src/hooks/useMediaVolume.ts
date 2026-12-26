import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import {
  getMediaVolume,
  setMediaVolume,
  startVolumeUpdates,
  stopVolumeUpdates,
  type MediaVolume,
} from '../native/musicLibrary';

// Native change events update the slider immediately. Poll less often as a
// fallback for devices that omit the broadcast, avoiding a bridge call each
// second while the player is open.
const POLL_MS = 5000;

/**
 * The phone's media volume while `active`. A system broadcast reports changes
 * at once; polling once a second covers phones where it never arrives.
 */
export function useMediaVolume(active: boolean) {
  const [volume, setVolume] = useState<MediaVolume>({
    level: 0.5,
    fixed: false,
  });
  // Reads and native writes can resolve out of order while a finger is moving.
  // Ignore stale responses so the thumb never jumps back to an older value.
  const revision = useRef(0);
  const dragging = useRef(false);
  const lastWriteAt = useRef(0);

  useEffect(() => {
    if (!active) {
      return;
    }
    let alive = true;
    const read = () => {
      if (AppState.currentState === 'background') {
        return;
      }
      const requestRevision = revision.current;
      getMediaVolume()
        .then(next => {
          if (
            alive &&
            !dragging.current &&
            requestRevision === revision.current &&
            Date.now() - lastWriteAt.current >= 180
          ) {
            setVolume(current =>
              current.level === next.level && current.fixed === next.fixed
                ? current
                : next,
            );
          }
        })
        .catch(() => undefined);
    };
    read();
    startVolumeUpdates();
    const subscription = DeviceEventEmitter.addListener(
      'mediaVolumeChanged',
      (next: MediaVolume) => {
        if (
          alive &&
          !dragging.current &&
          Date.now() - lastWriteAt.current >= 180
        ) {
          revision.current += 1;
          setVolume(next);
        }
      },
    );
    const timer = setInterval(read, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
      subscription.remove();
      stopVolumeUpdates();
    };
  }, [active]);

  const change = useCallback((level: number) => {
    const clamped = Math.max(0, Math.min(1, level));
    const requestRevision = ++revision.current;
    lastWriteAt.current = Date.now();
    setVolume(current =>
      current.fixed ? current : { ...current, level: clamped },
    );
    setMediaVolume(clamped)
      .then(next => {
        if (requestRevision === revision.current && !dragging.current) {
          setVolume(next);
        }
      })
      .catch(() => undefined);
  }, []);

  const beginChange = useCallback(() => {
    dragging.current = true;
    revision.current += 1;
  }, []);
  const endChange = useCallback(() => {
    dragging.current = false;
  }, []);

  return { ...volume, beginChange, change, endChange };
}

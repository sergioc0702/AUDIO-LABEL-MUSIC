import { seekFeedback } from '../../services/playback/seekFeedback';
import { useForeground } from '../../hooks/useForeground';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import TrackPlayer from 'react-native-track-player';
import { useApp } from '../../state/AppContext';

const ProgressContext = createContext({ position: 0, duration: 0 });

/** The mini player, scrubber and lyrics all read the same native sample. */
export function PlaybackProgressProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { music, playerSheet } = useApp();
  const { currentTrack, playerExpanded, rememberPlaybackPosition } = music;
  const foreground = useForeground();
  const [sample, setSample] = useState({ id: '', position: 0, duration: 0 });
  const id = currentTrack?.id;
  const interval =
    music.isPlaying && (playerExpanded || playerSheet === 'lyrics')
      ? 250
      : 1000;
  useEffect(() => {
    if (!foreground || !music.playerReady || !id) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = seekFeedback.subscribe(target => {
      if (target?.id === id) {
        setSample(previous => ({
          id,
          position: target.position,
          duration: previous.id === id ? previous.duration : 0,
        }));
      }
    });
    async function read(trackId: string) {
      const isCurrent = seekFeedback.sampleGuard(trackId);
      try {
        const next = await TrackPlayer.getProgress();
        if (!disposed && isCurrent()) {
          setSample(previous =>
            previous.id === trackId &&
            previous.position === next.position &&
            previous.duration === next.duration
              ? previous
              : {
                  id: trackId,
                  position: next.position,
                  duration: next.duration,
                },
          );
        }
      } catch {
        // The native player may still be restoring its queue.
      }
      if (!disposed) timer = setTimeout(() => read(trackId), interval);
    }
    read(id);
    return () => {
      unsubscribe();
      disposed = true;
      clearTimeout(timer);
    };
  }, [foreground, id, interval, music.isPlaying, music.playerReady]);
  const position = sample.id === id ? sample.position : 0;
  const duration = sample.id === id ? sample.duration : 0;
  const value = useMemo(
    () => ({
      position: currentTrack ? position : 0,
      duration: currentTrack ? duration || currentTrack.duration : 0,
    }),
    [currentTrack, duration, position],
  );

  useEffect(() => {
    rememberPlaybackPosition(value.position);
  }, [rememberPlaybackPosition, value.position]);

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
}

export function usePlaybackProgress() {
  return useContext(ProgressContext);
}

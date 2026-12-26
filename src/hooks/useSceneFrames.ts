import { useEffect } from 'react';

// Let deceleration finish, then unregister the UI callback until playback resumes.
export function useSceneFrames(
  frame: { setActive: (active: boolean) => void },
  visible: boolean,
  playing: boolean,
  settleMs: number,
) {
  useEffect(() => {
    frame.setActive(visible);
    if (visible && !playing) {
      const timeout = setTimeout(() => frame.setActive(false), settleMs);
      return () => clearTimeout(timeout);
    }
  }, [frame, playing, settleMs, visible]);
}

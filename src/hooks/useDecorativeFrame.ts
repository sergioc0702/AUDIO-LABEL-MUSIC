import { usePlayerAppearance } from '../player/appearance/playerAppearance';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

export function useDecorativeFrame(advance: (seconds: number) => void) {
  // Retain elapsed time across skipped display ticks (90/120 Hz screens).
  const reduced = usePlayerAppearance()?.animationIntensity === 'reduced';
  const speed = reduced ? 0.55 : 1;
  const pending = useSharedValue(0);
  return useFrameCallback(info => {
    const elapsed = info.timeSincePreviousFrame;
    if (elapsed != null && elapsed + pending.value < (reduced ? 31 : 15)) {
      pending.value += elapsed;
      return;
    }
    const dt = Math.min(
      0.05,
      (elapsed == null ? 16 : elapsed + pending.value) / 1000,
    );
    pending.value = 0;
    advance(dt * speed);
  }, false);
}

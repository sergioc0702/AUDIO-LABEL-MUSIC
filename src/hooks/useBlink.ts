import { useEffect } from 'react';
import { useSharedValue } from 'react-native-reanimated';

// Discrete cursors only need two opacity changes a second.
export function useBlink(active: boolean) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = 1;
    if (!active) return;
    let visible = true;
    const timer = setInterval(() => {
      visible = !visible;
      opacity.value = visible ? 1 : 0;
    }, 500);
    return () => clearInterval(timer);
  }, [active, opacity]);
  return opacity;
}

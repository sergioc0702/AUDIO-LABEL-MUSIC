import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(update: () => void) {
  const subscription = AppState.addEventListener('change', update);
  return () => subscription.remove();
}

function snapshot() {
  return AppState.currentState == null || AppState.currentState === 'active';
}

export function useForeground() {
  return useSyncExternalStore(subscribe, snapshot);
}

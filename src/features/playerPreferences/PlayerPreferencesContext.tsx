import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  getStoredPreference,
  storePreference,
} from '../../native/musicLibrary';
import { useApp } from '../../state/AppContext';

export type PlayerPreferences = {
  coverSize: 'small' | 'medium' | 'large';
  coverShape: 'theme' | 'square' | 'rounded' | 'circle';
  animationIntensity: 'off' | 'reduced' | 'normal';
  background: 'theme' | 'solid' | 'gradient';
  fontFamily: 'theme' | 'serif' | 'mono';
  textSize: 'small' | 'normal' | 'large';
  showJumps: boolean;
  controlsLayout: 'standard' | 'compact' | 'spacious';
};

export type PlayerPreferenceKey = keyof PlayerPreferences;

export const defaultPlayerPreferences: PlayerPreferences = {
  coverSize: 'medium',
  coverShape: 'theme',
  animationIntensity: 'normal',
  background: 'theme',
  fontFamily: 'theme',
  textSize: 'normal',
  showJumps: false,
  controlsLayout: 'standard',
};

type PlayerPreferencesContextValue = {
  preferences: PlayerPreferences;
  ready: boolean;
  error: string | null;
  updatePreference: <K extends PlayerPreferenceKey>(
    key: K,
    value: PlayerPreferences[K],
  ) => void;
  reset: () => void;
};

const PlayerPreferencesContext =
  createContext<PlayerPreferencesContextValue | null>(null);

const storageKey = (themeId: string) => `playerPreferences:${themeId}`;

export function parsePlayerPreferences(
  value: string | null,
): PlayerPreferences {
  if (!value) return defaultPlayerPreferences;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return defaultPlayerPreferences;
    const candidate = parsed as Partial<PlayerPreferences>;
    return {
      coverSize: isOneOf(candidate.coverSize, ['small', 'medium', 'large'])
        ? candidate.coverSize
        : defaultPlayerPreferences.coverSize,
      coverShape: isOneOf(candidate.coverShape, [
        'theme',
        'square',
        'rounded',
        'circle',
      ])
        ? candidate.coverShape
        : defaultPlayerPreferences.coverShape,
      animationIntensity: isOneOf(candidate.animationIntensity, [
        'off',
        'reduced',
        'normal',
      ])
        ? candidate.animationIntensity
        : defaultPlayerPreferences.animationIntensity,
      background: isOneOf(candidate.background, ['theme', 'solid', 'gradient'])
        ? candidate.background
        : defaultPlayerPreferences.background,
      fontFamily: isOneOf(candidate.fontFamily, ['theme', 'serif', 'mono'])
        ? candidate.fontFamily
        : defaultPlayerPreferences.fontFamily,
      textSize: isOneOf(candidate.textSize, ['small', 'normal', 'large'])
        ? candidate.textSize
        : defaultPlayerPreferences.textSize,
      showJumps: candidate.showJumps === true,
      controlsLayout: isOneOf(candidate.controlsLayout, [
        'standard',
        'compact',
        'spacious',
      ])
        ? candidate.controlsLayout
        : defaultPlayerPreferences.controlsLayout,
    };
  } catch {
    return defaultPlayerPreferences;
  }
}

function isOneOf<const T extends readonly string[]>(
  value: unknown,
  values: T,
): value is T[number] {
  return typeof value === 'string' && values.includes(value);
}

export function PlayerPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { theme } = useApp();
  const [preferences, setPreferences] = useState(defaultPlayerPreferences);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preferencesRef = useRef(defaultPlayerPreferences);
  const activeKeyRef = useRef(storageKey(theme.id));
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    const key = storageKey(theme.id);
    activeKeyRef.current = key;
    setReady(false);
    setError(null);
    preferencesRef.current = defaultPlayerPreferences;
    setPreferences(defaultPlayerPreferences);
    getStoredPreference(key)
      .then(value => {
        if (active) {
          const loaded = parsePlayerPreferences(value);
          preferencesRef.current = loaded;
          setPreferences(loaded);
        }
      })
      .catch(() => {
        if (active) {
          preferencesRef.current = defaultPlayerPreferences;
          setPreferences(defaultPlayerPreferences);
          setError('No se pudieron cargar los ajustes del reproductor.');
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [theme.id]);

  const persist = useCallback((next: PlayerPreferences) => {
    const key = activeKeyRef.current;
    writeQueueRef.current = writeQueueRef.current
      .catch(() => undefined)
      .then(() => storePreference(key, JSON.stringify(next)))
      .then(() => {
        if (activeKeyRef.current === key) setError(null);
      })
      .catch(() => {
        if (activeKeyRef.current === key) {
          setError('No se pudo guardar la personalización del reproductor.');
        }
      });
  }, []);
  const updatePreference = useCallback(
    <K extends PlayerPreferenceKey>(key: K, value: PlayerPreferences[K]) => {
      const next = { ...preferencesRef.current, [key]: value };
      preferencesRef.current = next;
      setPreferences(next);
      persist(next);
    },
    [persist],
  );
  const reset = useCallback(() => {
    preferencesRef.current = defaultPlayerPreferences;
    setPreferences(defaultPlayerPreferences);
    persist(defaultPlayerPreferences);
  }, [persist]);

  const value = useMemo(
    () => ({ preferences, ready, error, updatePreference, reset }),
    [preferences, ready, error, updatePreference, reset],
  );
  return (
    <PlayerPreferencesContext.Provider value={value}>
      {children}
    </PlayerPreferencesContext.Provider>
  );
}

export function usePlayerPreferences() {
  const value = useContext(PlayerPreferencesContext);
  if (!value) {
    throw new Error(
      'usePlayerPreferences must be used inside PlayerPreferencesProvider.',
    );
  }
  return value;
}

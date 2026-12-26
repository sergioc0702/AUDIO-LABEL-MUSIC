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
import { DeviceEventEmitter } from 'react-native';
import { useForeground } from '../../hooks/useForeground';
import {
  nativeUpdates,
  type InstallResult,
  type UpdateInfo,
  type UpdateResult,
  type UpdatesBridge,
} from './updateBridge';

type Operation = 'checking' | 'downloading' | 'installing';

type UpdatesState = {
  info: UpdateInfo | null;
  result: UpdateResult | null;
  operation: Operation | null;
  progress: number;
  error: string | null;
  installMessage: InstallResult | null;
  noticeVisible: boolean;
  dismissNotice: () => void;
  check: (force?: boolean) => Promise<void>;
  setAutomatic: (enabled: boolean) => Promise<void>;
  download: () => Promise<void>;
  cancelDownload: () => void;
  install: () => Promise<void>;
};

const UpdatesContext = createContext<UpdatesState | null>(null);

export function UpdatesProvider({
  children,
  bridge = nativeUpdates,
}: {
  children: ReactNode;
  bridge?: UpdatesBridge | null;
}) {
  const foreground = useForeground();
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [result, setResult] = useState<UpdateResult | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [installMessage, setInstallMessage] = useState<InstallResult | null>(
    null,
  );
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const mounted = useRef(true);
  const busy = useRef(false);
  const resultRef = useRef<UpdateResult | null>(null);
  const record = useCallback((next: UpdateResult) => {
    resultRef.current = next;
    if (mounted.current) {
      setResult(next);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    if (bridge) {
      bridge.getStatus().then(
        status => {
          if (!mounted.current) {
            return;
          }
          setInfo(status);
          if (status.enabled && !status.official) {
            record({ status: 'migration_required' });
          } else if (status.ready) {
            record(status.ready);
          }
        },
        () => undefined,
      );
    }
    return () => {
      mounted.current = false;
    };
  }, [bridge, record]);

  useEffect(() => {
    if (!bridge) {
      return;
    }
    const subscription = DeviceEventEmitter.addListener(
      'miMusicaUpdateProgress',
      (percent: number) => {
        if (mounted.current && Number.isFinite(percent)) {
          setProgress(Math.max(0, Math.min(100, Math.round(percent))));
        }
      },
    );
    return () => subscription.remove();
  }, [bridge]);

  const begin = useCallback((next: Operation) => {
    if (busy.current) {
      return false;
    }
    busy.current = true;
    setOperation(next);
    setError(null);
    setInstallMessage(null);
    return true;
  }, []);

  const finish = useCallback(() => {
    busy.current = false;
    if (mounted.current) {
      setOperation(null);
    }
  }, []);

  const check = useCallback(
    async (force = true) => {
      if (!bridge || !info?.enabled || !info.official || !begin('checking')) {
        return;
      }
      try {
        const next = await bridge.checkForUpdate(force);
        if (next.status !== 'throttled') {
          record(next);
        }
      } catch {
        if (force && mounted.current) {
          setError(
            'No se pudo buscar una versión. Comprueba tu conexión e inténtalo de nuevo.',
          );
        }
      } finally {
        finish();
      }
    },
    [begin, bridge, finish, info?.enabled, info?.official, record],
  );

  // Only a foreground launch/return schedules a check. The Android module
  // enforces a persistent one-day interval, including after errors.
  useEffect(() => {
    if (!foreground || !info?.enabled || !info.official || !info.automatic) {
      return;
    }
    const timer = setTimeout(() => {
      void check(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [check, foreground, info?.automatic, info?.enabled, info?.official]);

  const setAutomatic = useCallback(
    async (enabled: boolean) => {
      if (!bridge || !info?.enabled || !info.official) {
        return;
      }
      try {
        const saved = await bridge.setAutomatic(enabled);
        if (mounted.current) {
          setInfo(current =>
            current ? { ...current, automatic: saved } : current,
          );
        }
      } catch {
        if (mounted.current) {
          setError('No se pudo guardar la preferencia.');
        }
      }
    },
    [bridge, info?.enabled, info?.official],
  );

  const download = useCallback(async () => {
    if (
      !bridge ||
      !info?.official ||
      resultRef.current?.status !== 'available' ||
      !begin('downloading')
    ) {
      return;
    }
    setProgress(0);
    try {
      const next = await bridge.downloadUpdate();
      record(next);
    } catch (cause) {
      const code = (cause as { code?: string } | null)?.code;
      if (mounted.current && code !== 'E_UPDATE_CANCELLED') {
        setError(
          'La descarga o su verificación falló. No se instalará ningún archivo.',
        );
      }
    } finally {
      finish();
    }
  }, [begin, bridge, finish, info?.official, record]);

  const cancelDownload = useCallback(() => {
    if (operation === 'downloading') {
      bridge?.cancelDownload();
    }
  }, [bridge, operation]);

  const install = useCallback(async () => {
    if (
      !bridge ||
      !info?.official ||
      resultRef.current?.status !== 'ready' ||
      !begin('installing')
    ) {
      return;
    }
    try {
      const response = await bridge.installUpdate();
      if (mounted.current) {
        setInstallMessage(response);
      }
    } catch {
      if (mounted.current) {
        setError(
          'Android no pudo abrir la actualización verificada. Busca la versión e inténtalo de nuevo.',
        );
      }
    } finally {
      finish();
    }
  }, [begin, bridge, finish, info?.official]);

  const dismissNotice = useCallback(() => {
    setDismissedVersion(resultRef.current?.version ?? null);
  }, []);

  const value = useMemo<UpdatesState>(
    () => ({
      info,
      result,
      operation,
      progress,
      error,
      installMessage,
      noticeVisible:
        result?.status === 'available' &&
        result.version != null &&
        result.version !== dismissedVersion,
      dismissNotice,
      check,
      setAutomatic,
      download,
      cancelDownload,
      install,
    }),
    [
      info,
      result,
      operation,
      progress,
      error,
      installMessage,
      dismissedVersion,
      dismissNotice,
      check,
      setAutomatic,
      download,
      cancelDownload,
      install,
    ],
  );

  return (
    <UpdatesContext.Provider value={value}>{children}</UpdatesContext.Provider>
  );
}

export function useUpdates() {
  const context = useContext(UpdatesContext);
  if (!context) {
    throw new Error('Missing UpdatesProvider');
  }
  return context;
}

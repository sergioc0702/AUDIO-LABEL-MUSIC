import { useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { ListeningStatsScreen } from '../../features/listeningStats/ListeningStatsScreen';
import { SmartPlaylistsScreen } from '../../features/smartPlaylists/SmartPlaylistsScreen';
import { getListeningHistory } from '../../native/musicLibrary';
import { listeningClock } from '../../services/playback/listeningClock';
import { useApp } from '../../state/AppContext';
import { createStyles, useColors } from '../../theme/theme';
import { IconButton, Button } from '../../ui/Buttons';

export function ListeningScreen({ stats }: { stats: boolean }) {
  const { music, nav } = useApp();
  const { tracks, favoriteIds, recentPlayback } = music;
  const { colors, type } = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<{
    history: Awaited<ReturnType<typeof getListeningHistory>>;
    now: number;
  }>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      clearTimeout(timer);
      const token = ++generation;
      try {
        await listeningClock.flush();
        const history = await getListeningHistory();
        if (token !== generation) return;
        const now = Date.now();
        setData({ history, now });
        setFailed(false);
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0);
        timer = setTimeout(
          refresh,
          Math.min(midnight.getTime() - now, stats ? 60000 : 86400000),
        );
      } catch {
        if (token === generation) setFailed(true);
      }
    }
    if (AppState.currentState !== 'background') refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
      else {
        generation++;
        clearTimeout(timer);
      }
    });
    return () => {
      generation++;
      clearTimeout(timer);
      sub.remove();
    };
  }, [recentPlayback, attempt, stats]);
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {(!stats || failed || !data) && (
        <View style={styles.back}>
          <IconButton label="Volver" onPress={nav.pop}>
            <ArrowLeft size={24} color={colors.text} />
          </IconButton>
        </View>
      )}
      {failed ? (
        <View style={styles.notice}>
          <Text style={type.body}>No se pudo leer el historial.</Text>
          <Button label="Reintentar" onPress={() => retry(n => n + 1)} />
        </View>
      ) : !data ? (
        <Text style={type.body}>Cargando historial…</Text>
      ) : stats ? (
        <ListeningStatsScreen
          tracks={tracks}
          history={data.history}
          historyComplete={false}
          now={data.now}
          onBack={nav.pop}
          onPlay={track => music.playTracks([track], track, 'Estadísticas')}
        />
      ) : (
        <SmartPlaylistsScreen
          tracks={tracks}
          favoriteIds={favoriteIds}
          history={data.history}
          historyComplete={false}
          nowMs={data.now}
          onPlay={(items, index) =>
            music.playTracks([...items], items[index], 'Listas inteligentes')
          }
          onEnqueue={items => music.addTracksToQueue([...items], 'end')}
          onSave={(name, items) => {
            music.setPlaylistDialogError(null);
            music.setPlaylistNameDialog({
              playlistId: null,
              name,
              trackIds: items.map(item => item.id),
            });
          }}
        />
      )}
    </View>
  );
}
const useStyles = createStyles(() => ({
  container: { flex: 1 },
  back: { alignSelf: 'flex-start', marginLeft: 12 },
  notice: { padding: 20, gap: 12 },
}));

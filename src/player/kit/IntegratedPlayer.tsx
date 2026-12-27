import { useMemo } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { RepeatMode } from 'react-native-track-player';
import { useApp } from '../../state/AppContext';
import { useColors } from '../../theme/theme';
import { Tap } from '../../ui/Tap';
import { formatTrackCount } from '../../utils/formatTrackCount';
import { LyricsSheet } from '../sheets/LyricsSheet';
import { useSleepTimer } from '../sheets/useSleepTimer';
import { formatTime } from '../../utils/formatTime';

export function ArtworkLyrics({ triggerStyle }: { triggerStyle?: ViewStyle }) {
  const { music, playerSheet, setPlayerSheet } = useApp();
  const { colors } = useColors();
  if (!music.currentTrack) return null;
  if (playerSheet === 'lyrics')
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.lyrics,
          {
            backgroundColor: colors.surface,
            borderRadius: colors.design.radius.md,
          },
        ]}
      >
        <LyricsSheet />
      </View>
    );
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`Abrir letras de ${music.currentTrack.title}`}
      onPress={() => setPlayerSheet('lyrics')}
      style={[triggerStyle || StyleSheet.absoluteFill, styles.trigger]}
    />
  );
}

export function UpNext() {
  const { music } = useApp();
  const {
    playbackQueue: queue,
    currentTrack,
    repeatMode,
    setQueueVisible,
  } = music;
  const { type, colors } = useColors();
  const { timer, secondsLeft } = useSleepTimer();
  const index = useMemo(
    () => queue.findIndex(item => item.id === currentTrack?.id),
    [currentTrack?.id, queue],
  );
  const next =
    repeatMode === RepeatMode.Track
      ? currentTrack
      : queue[index + 1] ??
        (repeatMode === RepeatMode.Queue ? queue[0] : undefined);
  const subtitle = next ? `${next.title} · ${next.artist}` : 'Fin de la cola';
  return (
    <Tap
      accessibilityLabel={`Abrir cola de reproducción con ${formatTrackCount(
        queue.length,
      )}`}
      accessibilityHint={subtitle}
      accessibilityRole="button"
      onPress={() => setQueueVisible(true)}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderRadius: colors.design.radius.md,
        },
      ]}
    >
      <View style={styles.text}>
        <Text
          numberOfLines={1}
          style={[type.caption, { color: colors.textSecondary }]}
        >
          A continuación
        </Text>
        <Text numberOfLines={1} style={type.body}>
          {subtitle}
        </Text>
      </View>
      {timer.mode !== 'off' && (
        <Text style={type.caption}>
          {timer.mode === 'time' ? formatTime(secondsLeft) : 'Al terminar'}
        </Text>
      )}
      <ChevronRight size={20} color={colors.accent} />
    </Tap>
  );
}
const styles = StyleSheet.create({
  trigger: { position: 'absolute', zIndex: 20 },
  lyrics: { overflow: 'hidden', zIndex: 21 },
  row: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 6,
    alignSelf: 'stretch',
  },
  text: { flex: 1, minWidth: 0 },
});

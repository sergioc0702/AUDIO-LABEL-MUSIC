import { usePlayerAppearance } from '../../player/appearance/playerAppearance';
import { PlayerBackdrop } from '../../player/appearance/PlayerBackdrop';
import { useRef } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  ChevronDown,
  Heart,
  MoreVertical,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RepeatMode } from 'react-native-track-player';
import { useApp } from '../../state/AppContext';
import { createStyles, spacing, useColors } from '../../theme/theme';
import { IconButton } from '../../ui/Buttons';
import { Cover } from '../../ui/Cover';
import { Tap } from '../../ui/Tap';
import { PlayPauseIcon } from '../../player/controls/PlayPauseIcon';
import { PlayerScene } from './PlayerScene';
import { PlayerSeekBar } from '../../player/controls/PlayerSeekBar';
import {
  acceptsSwipe,
  clamp,
  playerMotion,
} from '../../player/appearance/playerMotion';
import { ArtworkLyrics, UpNext } from '../../player/kit/IntegratedPlayer';

export function NowPlaying({
  covered,
  headerGesture,
  onClose,
}: {
  covered: boolean;
  headerGesture: ReturnType<typeof Gesture.Pan>;
  onClose: () => void;
}) {
  const { music, palette } = useApp();
  const {
    currentTrack: track,
    playerExpanded,
    playbackSourceLabel,
    favoriteIds,
    toggleFavorite,
    seekToPosition,
    playerReady,
    shuffleEnabled,
    queueUpdating,
    toggleShuffle,
    skipTrack,
    isPlaying,
    togglePlayback,
    repeatMode,
    cycleRepeatMode,
    setQueueTrackDialog,
  } = music;
  const { colors, type } = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const availableWidth = width - insets.left - insets.right;
  const landscape = availableWidth >= 620 && width > height;
  const appearance = usePlayerAppearance();
  const sizeFactor =
    appearance?.coverSize === 'small'
      ? 0.78
      : appearance?.coverSize === 'large'
      ? 1.14
      : 1;
  const gap =
    appearance?.controlsLayout === 'compact'
      ? 4
      : appearance?.controlsLayout === 'spacious'
      ? 16
      : undefined;
  const coverSize = Math.min(
    landscape ? availableWidth * 0.44 : availableWidth - spacing.lg * 2,
    sizeFactor *
      Math.max(
        1,
        Math.min(
          landscape ? availableWidth * 0.42 : availableWidth - spacing.xl * 2,
          landscape ? height - insets.top - insets.bottom - 100 : height * 0.44,
          416,
        ),
      ),
  );
  const x = useSharedValue(0);
  const skipPending = useSharedValue(false);
  const pending = useRef(false);

  async function changeTrack(next: 'next' | 'previous') {
    if (pending.current || !playerReady || queueUpdating || covered) {
      if (!pending.current) {
        skipPending.value = false;
        x.value = withTiming(0, {
          duration: playerMotion.settle,
          reduceMotion: ReduceMotion.System,
        });
      }
      return;
    }
    pending.current = true;
    try {
      await skipTrack(next);
    } finally {
      pending.current = false;
      skipPending.value = false;
      if (x.value !== 0) {
        x.value = withTiming(0, {
          duration: playerMotion.settle,
          reduceMotion: ReduceMotion.System,
        });
      }
    }
  }

  const settleDuration = playerMotion.settle;
  const swipe = Gesture.Pan()
    .enabled(playerReady && !covered && !queueUpdating)
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate(event => {
      if (!skipPending.value) {
        x.value = clamp(event.translationX, -coverSize * 0.6, coverSize * 0.6);
      }
    })
    .onFinalize((event, success) => {
      if (skipPending.value) return;
      if (
        success &&
        acceptsSwipe(event.translationX, event.velocityX, coverSize * 0.24)
      ) {
        skipPending.value = true;
        scheduleOnRN(changeTrack, event.translationX < 0 ? 'next' : 'previous');
      } else {
        x.value = withTiming(0, {
          duration: settleDuration,
          reduceMotion: ReduceMotion.System,
        });
      }
    });
  const artworkStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  if (!track) return null;

  const favorite = favoriteIds.has(track.id);
  const RepeatIcon = repeatMode === RepeatMode.Track ? Repeat1 : Repeat;
  const repeatLabel =
    repeatMode === RepeatMode.Off
      ? 'Activar repetir canción'
      : repeatMode === RepeatMode.Track
      ? 'Activar repetir cola'
      : 'Desactivar repetición';

  return (
    <View style={styles.player}>
      <PlayerBackdrop />
      {appearance?.background === 'theme' && (
        <PlayerScene
          active={isPlaying && playerExpanded && !covered}
          artwork={track.artwork}
          palette={palette}
        />
      )}
      <View
        style={[
          styles.top,
          {
            paddingTop: insets.top,
            paddingLeft: insets.left + spacing.xs,
            paddingRight: insets.right + spacing.xs,
          },
        ]}
      >
        <IconButton
          accessibilityHint="También puedes deslizar el encabezado hacia abajo"
          label="Cerrar reproductor"
          onPress={onClose}
        >
          <ChevronDown color={colors.text} size={26} />
        </IconButton>
        <GestureDetector gesture={headerGesture}>
          <View collapsable={false} style={styles.source}>
            <Text numberOfLines={1} style={type.secondary}>
              Desde {playbackSourceLabel}
            </Text>
          </View>
        </GestureDetector>
        <IconButton
          label={`Más acciones para ${track.title}`}
          onPress={() => setQueueTrackDialog({ track, fromLibrary: true })}
        >
          <MoreVertical color={colors.text} size={23} />
        </IconButton>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          landscape && styles.landscapeScroll,
          {
            paddingBottom:
              insets.bottom + (landscape ? spacing.xs : spacing.lg),
            paddingLeft: insets.left + spacing.lg,
            paddingRight: insets.right + spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.body, landscape && styles.landscape]}>
          <GestureDetector gesture={swipe}>
            <View
              collapsable={false}
              accessibilityHint="Desliza a los lados para cambiar de canción"
              style={[styles.artworkStage, landscape && styles.landscapeStage]}
            >
              <Animated.View style={[styles.artworkShadow, artworkStyle]}>
                <Cover size={coverSize} uri={track.artwork} />
                <ArtworkLyrics />
              </Animated.View>
            </View>
          </GestureDetector>
          <View
            style={[
              styles.controls,
              landscape && styles.landscapeControls,
              gap !== undefined && { gap },
            ]}
          >
            <View style={styles.metadata}>
              <View style={styles.trackText}>
                <Text
                  accessibilityRole="header"
                  numberOfLines={1}
                  style={[type.display, landscape && styles.landscapeTitle]}
                >
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={type.secondary}>
                  {track.artist}
                </Text>
              </View>
              <IconButton
                accessibilityState={{ selected: favorite }}
                label={favorite ? 'Quitar de favoritas' : 'Añadir a favoritas'}
                onPress={() => toggleFavorite(track)}
              >
                <Heart
                  color={favorite ? colors.accent : colors.text}
                  fill={favorite ? colors.accent : 'none'}
                  size={25}
                />
              </IconButton>
            </View>

            <PlayerSeekBar
              key={track.id}
              disabled={!playerReady}
              onSeek={seekToPosition}
            />

            <View
              style={[
                styles.transport,
                gap !== undefined && { paddingVertical: gap },
                landscape && styles.landscapeTransport,
                availableWidth < 288 && styles.compactTransport,
              ]}
            >
              <IconButton
                accessibilityState={{ selected: shuffleEnabled }}
                disabled={!playerReady || queueUpdating}
                label={shuffleEnabled ? 'Desactivar mezcla' : 'Activar mezcla'}
                onPress={toggleShuffle}
              >
                <Shuffle
                  color={shuffleEnabled ? colors.accent : colors.text}
                  size={23}
                />
              </IconButton>
              <IconButton
                disabled={!playerReady || queueUpdating}
                label="Canción anterior"
                onPress={() => changeTrack('previous')}
              >
                <SkipBack color={colors.text} fill={colors.text} size={26} />
              </IconButton>
              <Tap
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pausar' : 'Reproducir'}
                disabled={!playerReady}
                onPress={togglePlayback}
                style={[styles.play, landscape && styles.landscapePlay]}
              >
                <PlayPauseIcon
                  color={colors.onControl}
                  isPlaying={isPlaying}
                  size={29}
                />
              </Tap>
              <IconButton
                disabled={!playerReady || queueUpdating}
                label="Siguiente canción"
                onPress={() => changeTrack('next')}
              >
                <SkipForward color={colors.text} fill={colors.text} size={26} />
              </IconButton>
              <IconButton
                accessibilityState={{ selected: repeatMode !== RepeatMode.Off }}
                disabled={!playerReady}
                label={repeatLabel}
                onPress={cycleRepeatMode}
              >
                <RepeatIcon
                  color={
                    repeatMode === RepeatMode.Off ? colors.text : colors.accent
                  }
                  size={23}
                />
              </IconButton>
            </View>

            <UpNext />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles(colors => ({
  player: { flex: 1, overflow: 'hidden' },
  top: { minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  source: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingTop: spacing.md },
  landscapeScroll: { paddingTop: spacing.xs },
  body: { alignSelf: 'center', width: '100%', maxWidth: 990, gap: spacing.xl },
  landscape: { flexDirection: 'row', alignItems: 'center' },
  artworkShadow: {
    borderRadius: colors.design.radius.md,
    boxShadow: '0 6px 18px rgba(0,0,0,0.16)',
  },
  artworkStage: { alignItems: 'center', overflow: 'hidden' },
  landscapeStage: { flex: 1 },
  controls: { gap: spacing.sm, width: '100%' },
  landscapeControls: { width: '50%', flexShrink: 1, gap: spacing.xs },
  landscapeTitle: { fontSize: 23, lineHeight: 27 },
  metadata: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trackText: { flex: 1, minWidth: 0, gap: spacing.xs },
  transport: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  landscapeTransport: { paddingVertical: spacing.xs },
  compactTransport: {
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: spacing.sm,
  },
  play: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: colors.design.radius.full,
    width: 64,
    height: 64,
    backgroundColor: colors.control,
  },
  landscapePlay: { width: 52, height: 52 },
  tools: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: colors.design.radius.lg,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  tool: {
    flex: 1,
    minWidth: 48,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: 2,
  },
  toolWrapped: { flexGrow: 0, flexBasis: '33.33%' },
  toolCaption: { textAlign: 'center' },
  activeTool: { color: colors.accent },
}));

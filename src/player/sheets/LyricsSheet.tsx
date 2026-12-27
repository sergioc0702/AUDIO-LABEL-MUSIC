import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { findOnlineLyrics } from '../../services/lyricsSearch';
import { storeLyrics } from '../../native/musicLibrary';
import { useApp } from '../../state/AppContext';
import { useColors } from '../../theme/theme';
import { FileUp, Search, Trash2, X } from 'lucide-react-native';
import { IconButton } from '../../ui/Buttons';
import { Tap } from '../../ui/Tap';
import { currentLyricIndex, parseLrc } from '../../domain/lyrics';

import { usePlaybackProgress } from '../controls/PlaybackProgress';

import { useStyles } from './sheetStyles';

export function LyricsSheet() {
  const { type, colors } = useColors();
  const styles = useStyles();
  const { playerSheet, setPlayerSheet, music } = useApp();
  const { currentTrack, importTrackLyrics, getTrackLyrics, deleteTrackLyrics } =
    music;
  const [contents, setContents] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const visible = playerSheet === 'lyrics';
  const trackId = currentTrack?.id;
  const liveTrackId = useRef(trackId);
  liveTrackId.current = trackId;
  /** Songs already looked up online in this session, so we do not ask twice. */
  const searched = useRef(new Set<string>());
  const lines = useMemo(() => parseLrc(contents ?? ''), [contents]);
  const plain = contents && lines.length === 0 ? contents : null;

  async function searchOnline() {
    const track = currentTrack;
    if (!track) return;
    searched.current.add(track.id);
    setSearching(true);
    setNotice(null);
    try {
      const found = await findOnlineLyrics(track);
      if (liveTrackId.current !== track.id) return;
      if (found.kind === 'synced' || found.kind === 'plain') {
        await storeLyrics(track.id, found.contents);
        if (liveTrackId.current === track.id) setContents(found.contents);
      } else {
        setNotice(
          found.kind === 'instrumental'
            ? 'Esta canción es instrumental.'
            : 'No encontramos letras para esta canción.',
        );
      }
    } catch {
      if (liveTrackId.current === track.id) {
        setNotice(
          'No se pudieron buscar las letras. Revisa tu conexión a internet.',
        );
      }
    } finally {
      if (liveTrackId.current === track.id) setSearching(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    if (!visible || !trackId) {
      return () => {
        mounted = false;
      };
    }
    setSearching(false);
    setLoading(true);
    setNotice(null);
    setContents(null);
    getTrackLyrics(trackId)
      .then(value => {
        if (!mounted) return;
        setContents(value);
        if (!value && !searched.current.has(trackId)) {
          searchOnline();
        }
      })
      .catch(error => {
        if (mounted) {
          setContents(null);
          setNotice(
            error instanceof Error
              ? error.message
              : 'No se pudieron cargar las letras.',
          );
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // searchOnline reads the current track through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getTrackLyrics, trackId, visible]);

  async function chooseLyrics() {
    if (!currentTrack) return;
    if (await importTrackLyrics(currentTrack)) {
      try {
        const next = await getTrackLyrics(currentTrack.id);
        if (liveTrackId.current === currentTrack.id) {
          setContents(next);
          setNotice(null);
        }
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar las letras.',
        );
      }
    }
  }

  return (
    <>
      <View style={styles.lyricsActions}>
        <IconButton
          label="Cerrar letras"
          onPress={() => setPlayerSheet(null)}
          style={styles.lyricButton}
        >
          <X size={18} color={colors.text} />
        </IconButton>
        <IconButton
          label="Buscar letras en internet"
          disabled={searching || !currentTrack}
          onPress={searchOnline}
          style={styles.lyricButton}
        >
          <Search size={17} color={colors.text} />
        </IconButton>
        <IconButton
          label="Importar archivo LRC"
          onPress={chooseLyrics}
          style={styles.lyricButton}
        >
          <FileUp size={17} color={colors.text} />
        </IconButton>
        {contents && currentTrack && (
          <IconButton
            label="Eliminar letras"
            onPress={async () => {
              if (
                (await deleteTrackLyrics(currentTrack.id)) &&
                liveTrackId.current === currentTrack.id
              )
                setContents(null);
            }}
            style={styles.lyricButton}
          >
            <Trash2 size={16} color={colors.danger} />
          </IconButton>
        )}
      </View>
      {loading ? (
        <ScrollView>
          <Text style={[type.secondary, styles.lyricsMessage]}>
            Cargando letras…
          </Text>
        </ScrollView>
      ) : searching && !contents ? (
        <ScrollView>
          <Text style={[type.secondary, styles.lyricsMessage]}>
            Buscando letras en internet…
          </Text>
        </ScrollView>
      ) : lines.length > 0 ? (
        <SyncedLyrics lines={lines} />
      ) : plain ? (
        <PlainLyrics text={plain} />
      ) : (
        <ScrollView>
          <Text
            accessibilityRole={notice ? 'alert' : undefined}
            style={[type.secondary, styles.lyricsMessage]}
          >
            {notice ?? 'Aún no hay letras para esta canción.'}
          </Text>
        </ScrollView>
      )}
    </>
  );
}

/** Lines that light up with the song, scroll to stay in view and seek on tap. */
function SyncedLyrics({ lines }: { lines: ReturnType<typeof parseLrc> }) {
  const { colors, type } = useColors();
  const styles = useStyles();
  const { music } = useApp();
  const { position } = usePlaybackProgress();
  const activeIndex = currentLyricIndex(lines, position);
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef<number[]>([]);
  const [viewHeight, setViewHeight] = useState(0);
  const [userScrolling, setUserScrolling] = useState(false);

  useEffect(() => {
    if (userScrolling || activeIndex < 0) return;
    const y = offsets.current[activeIndex];
    if (y === undefined) return;
    scroll.current?.scrollTo({
      y: Math.max(0, y - viewHeight * 0.35),
      animated: true,
    });
  }, [activeIndex, userScrolling, viewHeight]);

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={styles.lyricsLines}
      onLayout={event => setViewHeight(event.nativeEvent.layout.height)}
      onMomentumScrollEnd={() => setUserScrolling(false)}
      onScrollBeginDrag={() => setUserScrolling(true)}
      onScrollEndDrag={() => setTimeout(() => setUserScrolling(false), 2500)}
    >
      {lines.map((line, index) => {
        const active = index === activeIndex;
        const past = index < activeIndex;
        return (
          <Tap
            key={`${line.timeMs}-${index}`}
            accessibilityHint="Toca para ir a esta parte de la canción"
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onLayout={event => {
              offsets.current[index] = event.nativeEvent.layout.y;
            }}
            onPress={() => music.seekToPosition(line.timeMs / 1000)}
          >
            <Text
              style={[
                active ? type.title : type.body,
                {
                  color: active
                    ? colors.accent
                    : past
                    ? colors.textSecondary
                    : colors.text,
                  opacity: active ? 1 : past ? 0.55 : 0.8,
                },
                styles.lyricLine,
              ]}
            >
              {line.text}
            </Text>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

function PlainLyrics({ text }: { text: string }) {
  const { setPlayerSheet } = useApp();
  const { type } = useColors();
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.lyricsLines}>
      <Text
        onPress={() => setPlayerSheet(null)}
        style={[type.body, styles.lyricLine]}
      >
        {text}
      </Text>
      <Text style={type.caption}>
        Esta letra no trae tiempos, así que no avanza con la música.
      </Text>
    </ScrollView>
  );
}

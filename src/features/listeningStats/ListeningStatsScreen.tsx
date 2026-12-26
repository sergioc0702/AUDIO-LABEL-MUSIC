import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { createStyles } from '../../theme/theme';
import type { Track } from '../../types/Track';
import {
  formatListeningTime,
  indexTracks,
  listeningStats,
  type ListeningData,
  type Period,
} from './stats';

export type ListeningStatsProps = ListeningData & {
  /** Refresh on focus, local midnight and history updates. */
  now: number;
  onBack: () => void;
  onPlay: (track: Track) => void;
};
const periods: Record<Period, string> = {
  day: 'Hoy',
  week: 'Semana',
  month: 'Mes',
  year: 'Año',
  all: 'Total',
};
const groups = { songs: 'Canciones', artists: 'Artistas', albums: 'Álbumes' };
const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function ListeningStatsScreen({
  tracks,
  history,
  historyComplete,
  now,
  onBack,
  onPlay,
}: ListeningStatsProps) {
  const s = useStyles();
  const [period, setPeriod] = useState<Period>('week');
  const [group, setGroup] = useState<keyof typeof groups>('songs');
  const library = useMemo(() => indexTracks(tracks), [tracks]);
  const stats = useMemo(
    () => listeningStats(library, history, historyComplete, period, now),
    [library, history, historyComplete, period, now],
  );
  const total = stats.entries.length;
  const leader = stats.artists[0];
  const rows = stats[group];
  function choices<K extends string>(
    options: Record<K, string>,
    active: K,
    select: (value: K) => void,
  ) {
    return (
      <View style={s.options}>
        {(Object.keys(options) as K[]).map(key => (
          <Pressable
            key={key}
            accessibilityLabel={options[key]}
            accessibilityRole="button"
            accessibilityState={{ selected: key === active }}
            onPress={() => select(key)}
            style={[s.choice, key === active && s.selected]}
          >
            <Text style={key === active ? s.selectedText : s.label}>
              {options[key]}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <View style={s.screen}>
      <View style={s.heading}>
        <Pressable
          accessibilityLabel="Volver"
          accessibilityRole="button"
          onPress={onBack}
          style={s.back}
        >
          <Text style={s.label}>Volver</Text>
        </Pressable>
        <Text style={s.title}>Tu música en cifras</Text>
      </View>
      {choices(periods, period, setPeriod)}
      <FlatList
        key={period}
        data={stats.entries}
        keyExtractor={(_, index) => String(index)}
        contentContainerStyle={s.list}
        ListHeaderComponent={
          <View style={s.header}>
            <Text style={s.note}>
              {period === 'all'
                ? 'Total disponible'
                : period === 'week'
                ? 'Esta semana, desde el lunes'
                : period === 'month'
                ? 'Este mes'
                : period === 'year'
                ? 'Este año'
                : 'Hoy, desde medianoche'}
            </Text>
            {!historyComplete && (
              <Text style={s.note}>
                Historial parcial. Solo se cuentan las reproducciones
                disponibles.
              </Text>
            )}
            {total === 0 ? (
              <Text style={s.title}>
                No hay reproducciones registradas en este periodo.
              </Text>
            ) : (
              <>
                <View style={s.card}>
                  <Text style={s.label}>Tiempo de escucha registrado</Text>
                  <Text style={s.time}>
                    {formatListeningTime(stats.listenedMs)}
                  </Text>
                  <Text style={s.note}>
                    {stats.measured} de {total} con tiempo medido
                    {stats.measured < total
                      ? '. Falta información de duración.'
                      : ''}
                  </Text>
                  <Text style={s.title}>
                    {total} {total === 1 ? 'reproducción' : 'reproducciones'}
                  </Text>
                  {leader && (
                    <Text style={s.body} numberOfLines={1}>
                      {stats.artists[1]?.plays === leader.plays
                        ? 'Entre tus más escuchados'
                        : 'Tu artista más escuchado'}{' '}
                      · {leader.name}
                    </Text>
                  )}
                </View>
                {stats.unavailable > 0 && (
                  <Text style={s.note}>
                    Reproducciones de canciones no disponibles:{' '}
                    {stats.unavailable}. Cuentan en el resumen y se excluyen de
                    las clasificaciones.
                  </Text>
                )}
                <Text style={s.title}>Lo más escuchado</Text>
                {choices(groups, group, setGroup)}
                {rows.length === 0 && (
                  <Text style={s.note}>Sin datos para esta categoría.</Text>
                )}
                {rows.slice(0, 5).map(({ id, name, track, plays }, i) => (
                  <Pressable
                    key={id}
                    disabled={!track}
                    accessibilityRole={track ? 'button' : 'text'}
                    accessibilityLabel={
                      track
                        ? 'Reproducir ' + name + ', ' + plays + ' veces'
                        : undefined
                    }
                    onPress={() => track && onPlay(track)}
                    style={s.row}
                  >
                    <Text style={s.rank}>{i + 1}</Text>
                    <View style={s.details}>
                      <Text numberOfLines={1} style={s.body}>
                        {name}
                      </Text>
                      {track && (
                        <Text style={s.note} numberOfLines={1}>
                          {track.artist}
                        </Text>
                      )}
                    </View>
                    <Text style={s.label}>{plays} ×</Text>
                  </Pressable>
                ))}
                <Text style={s.title}>Historial</Text>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const track = library.get(item.trackId);
          return (
            <Pressable
              style={s.row}
              disabled={!track}
              accessibilityRole={track ? 'button' : 'text'}
              onPress={() => track && onPlay(track)}
            >
              <View style={s.details}>
                <Text style={s.body} numberOfLines={1}>
                  {track?.title ?? 'Canción no disponible'}
                </Text>
                {track && (
                  <Text style={s.note} numberOfLines={1}>
                    {track.artist}
                  </Text>
                )}
                <Text style={s.note}>{dateFormat.format(item.playedAt)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const useStyles = createStyles((c, t) => ({
  screen: { flex: 1, backgroundColor: c.background, paddingHorizontal: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  back: { paddingVertical: 16 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  choice: {
    flexGrow: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderRadius: c.design.radius.md,
    backgroundColor: c.surface,
  },
  selected: { backgroundColor: c.accent },
  selectedText: { ...t.label, color: c.onAccent },
  label: t.label,
  title: { ...t.title, flexShrink: 1 },
  body: t.body,
  note: t.secondary,
  time: { ...t.display, lineHeight: Math.ceil(t.display.fontSize * 1.25) },
  list: { paddingBottom: 32 },
  header: { gap: 10, paddingVertical: 14 },
  card: {
    backgroundColor: c.surface,
    borderRadius: c.design.radius.lg,
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: c.outline,
  },
  rank: { ...t.title, color: c.accent },
  details: { flex: 1, gap: 2 },
}));

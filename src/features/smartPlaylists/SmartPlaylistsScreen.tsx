import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { createStyles } from '../../theme/theme';
import type { Track } from '../../types/Track';
import { Cover } from '../../ui/Cover';
import { formatTrackCount } from '../../utils/formatTrackCount';
import {
  buildSmartPlaylists,
  type SmartPlaylistInput,
} from './buildSmartPlaylists';

export type SmartPlaylistsScreenProps = SmartPlaylistInput & {
  onPlay: (tracks: readonly Track[], startIndex: number) => void;
  onEnqueue: (tracks: readonly Track[]) => void;
  onSave: (title: string, tracks: readonly Track[]) => void;
};

export function SmartPlaylistsScreen({
  tracks,
  favoriteIds,
  history,
  historyComplete,
  nowMs,
  onPlay,
  onEnqueue,
  onSave,
}: SmartPlaylistsScreenProps) {
  const styles = useStyles();
  const [index, select] = useState(0);
  const result = useMemo(
    () =>
      buildSmartPlaylists({
        tracks,
        favoriteIds,
        history,
        historyComplete,
        nowMs,
      }),
    [tracks, favoriteIds, history, historyComplete, nowMs],
  );
  const list = result.lists[index];
  const items = list.tracks;
  return (
    <FlatList
      key={list.id}
      style={styles.page}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={item => item.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.heading}>
            Listas inteligentes
          </Text>
          {!result.historyComplete && (
            <Text style={styles.note}>
              Historial parcial. Los recuentos y las mezclas solo incluyen las
              escuchas disponibles.
            </Text>
          )}
          <View style={styles.wrap}>
            {result.lists.map((option, i) => (
              <Pressable
                key={option.id}
                accessibilityLabel={option.title}
                accessibilityRole="button"
                accessibilityState={{ selected: i === index }}
                onPress={() => select(i)}
                style={[styles.button, i === index && styles.active]}
              >
                <Text style={i === index ? styles.selected : styles.label}>
                  {option.title}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.note}>{list.description}</Text>
          <Text style={styles.title}>{formatTrackCount(items.length)}</Text>
          {items.length > 0 && (
            <View style={styles.wrap}>
              <Pressable
                accessibilityRole="button"
                style={[styles.button, styles.active]}
                onPress={() => onPlay(items, 0)}
                accessibilityLabel="Reproducir"
              >
                <Text style={styles.selected}>Reproducir</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={styles.button}
                onPress={() => onEnqueue(items)}
                accessibilityLabel="Encolar"
              >
                <Text style={styles.label}>Encolar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={styles.button}
                onPress={() => onSave(list.title, items)}
                accessibilityLabel="Guardar"
              >
                <Text style={styles.label}>Guardar</Text>
              </Pressable>
            </View>
          )}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.note}>
          Todavía no hay canciones que cumplan este criterio.
        </Text>
      }
      renderItem={({ item, index: position }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reproducir ${item.title} de ${item.artist}`}
          style={styles.row}
          onPress={() => onPlay(items, position)}
        >
          <Cover size={44} uri={item.artwork} />
          <View style={styles.details}>
            <Text numberOfLines={1} style={styles.title}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={styles.note}>
              {item.artist}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}
const useStyles = createStyles((c, t) => ({
  page: { flex: 1, backgroundColor: c.background },
  content: { padding: 16 },
  header: { gap: 12, marginBottom: 12 },
  heading: { ...t.headline, color: c.text },
  note: { ...t.secondary, color: c.textSecondary },
  title: { ...t.bodyStrong, color: c.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: {
    backgroundColor: c.surfaceHigh,
    borderRadius: c.design.radius.md,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  active: { backgroundColor: c.accent },
  selected: { ...t.label, color: c.onAccent },
  label: { ...t.label, color: c.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
  details: { flex: 1 },
}));

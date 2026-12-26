import React from 'react';
jest.mock('lucide-react-native', () => ({ Music2: () => null }));
import Renderer from 'react-test-renderer';
import {
  buildSmartPlaylists,
  type SmartPlaylistInput,
} from '../../../src/features/smartPlaylists/buildSmartPlaylists';
import { SmartPlaylistsScreen } from '../../../src/features/smartPlaylists/SmartPlaylistsScreen';
import type { Track } from '../../../src/types/Track';

const day = 86400000;
const nowMs = 1700000000000;
function track(id: string, days = 10, artist = 'Band'): Track {
  return {
    id,
    title: id,
    artist,
    album: '',
    albumId: '',
    uri: id,
    artwork: null,
    duration: 180,
    dateAdded: (nowMs - days * day) / 1000,
  };
}
const event = (trackId: string, days: number) => ({
  trackId,
  playedAt: nowMs - days * day,
});
const input: SmartPlaylistInput = {
  tracks: [track('a'), track('b'), track('c')],
  history: [event('a', 31), event('b', 30), event('b', 0)],
  historyComplete: true,
  nowMs,
  favoriteIds: new Set(['b']),
};
function ids(overrides: Partial<SmartPlaylistInput> = {}) {
  return Object.fromEntries(
    buildSmartPlaylists({ ...input, ...overrides }).lists.map(l => [
      l.id,
      l.tracks.map(t => t.id),
    ]),
  );
}
test('uses inclusive rolling windows and Unix seconds for additions', () => {
  expect(ids()).toEqual({
    forgotten: ['a'],
    recent: [],
    frequent: ['b'],
    never: ['c'],
    rotation: ['b'],
    explore: ['c', 'a'],
  });
  expect(
    ids({
      tracks: [
        track('a', 7),
        track('b', 0),
        track('c', -1),
        { ...track('d'), dateAdded: 0 },
      ],
    }).recent,
  ).toEqual(['b', 'a']);
});
test('partial or invalid history cannot establish never played', () => {
  const partial = ids({ historyComplete: false });
  expect(partial.never).toBeUndefined();
  expect(partial.unrecorded).toEqual(['c']);
  expect(
    ids({ history: [event('a', -1), event('b', NaN)] }).unrecorded,
  ).toEqual(['a', 'b', 'c']);
  expect(ids({ history: [] }).explore).toEqual([]);
  expect(ids({ tracks: [] }).never).toEqual([]);
});
test('ignores removed tracks, deduplicates library IDs and uses latest event regardless of order', () => {
  const history = [event('a', 0), event('a', 60), event('removed', 0)];
  const tracks = [track('a'), track('a'), track('b', 1, 'Other')];
  expect(ids({ tracks, history })).toEqual({
    forgotten: [],
    recent: ['b'],
    never: ['b'],
    frequent: [],
    rotation: [],
    explore: [],
  });
});
test('ranks artist affinity independently from favorite status', () => {
  expect(
    ids({
      tracks: [
        track('a'),
        track('b', 10, 'Duo'),
        track('c'),
        track('d', 10, ' DUO '),
      ],
      history: [event('b', 3), event('a', 1), event('b', 2)],
      favoriteIds: new Set<string>(),
    }),
  ).toMatchObject({ explore: ['d', 'c'], rotation: ['b'], frequent: [] });
});
test('orders ties consistently across 10000 tracks and limits mixes', () => {
  const tracks = Array.from({ length: 10000 }, (_, i) => track(String(i), 1));
  const history = tracks
    .slice(0, 250)
    .flatMap(t => [event(t.id, 0), event(t.id, 1)]);
  const result = ids({ tracks, history, historyComplete: false });
  expect(result.recent).toHaveLength(10000);
  expect(result.unrecorded).toHaveLength(9750);
  expect(result.rotation).toHaveLength(30);
  expect(new Set(result.explore).size).toBe(30);
  expect(
    ids({
      tracks: tracks.reverse(),
      history: history.reverse(),
      historyComplete: false,
    }),
  ).toEqual(result);
});
test('forwards the selected playlist to the three actions', async () => {
  const onPlay = jest.fn(),
    onEnqueue = jest.fn(),
    onSave = jest.fn();
  let view!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    view = Renderer.create(
      <SmartPlaylistsScreen
        {...input}
        historyComplete={false}
        onPlay={onPlay}
        onEnqueue={onEnqueue}
        onSave={onSave}
      />,
    );
  });
  const press = async (label: string) => {
    await Renderer.act(async () => {
      view.root
        .findAllByProps({ accessibilityLabel: label })
        .find(button => typeof button.props.onPress === 'function')!
        .props.onPress();
    });
  };
  await press('Sin registro reciente');
  await press('Reproducir');
  await press('Encolar');
  await press('Guardar');
  expect(onPlay).toHaveBeenCalledWith([track('c')], 0);
  expect(onEnqueue).toHaveBeenCalledWith([track('c')]);
  expect(onSave).toHaveBeenCalledWith('Sin registro reciente', [track('c')]);
  await Renderer.act(async () => view.unmount());
});

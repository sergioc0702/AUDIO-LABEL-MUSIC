import React from 'react';
import Renderer from 'react-test-renderer';
import { ListeningStatsScreen } from '../../../src/features/listeningStats/ListeningStatsScreen';

test('switches periods and delegates playback and navigation', async () => {
  const now = new Date(2025, 1, 10, 12).getTime();
  const track = {
    id: 'a',
    title: 'Luna',
    artist: 'Sol',
    album: 'Mar',
    albumId: '1',
    uri: 'a',
    dateAdded: 0,
    duration: 99,
    artwork: null,
  };
  const onPlay = jest.fn();
  const onBack = jest.fn();
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <ListeningStatsScreen
        tracks={[track]}
        history={[{ trackId: 'a', playedAt: 0 }]}
        historyComplete={false}
        now={now}
        onPlay={onPlay}
        onBack={onBack}
      />,
    );
  });
  const buttons = () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function');
  const play = () =>
    buttons().find(button => button.props.accessibilityLabel?.includes('Luna'));
  expect(play()).toBeUndefined();
  async function press(label: string) {
    const button = buttons().find(b => b.props.accessibilityLabel === label);
    await Renderer.act(async () => {
      button!.props.onPress();
    });
  }
  await press('Total');
  play()!.props.onPress();
  expect(onPlay).toHaveBeenCalledWith(track);
  await press('Volver');
  expect(onBack).toHaveBeenCalledTimes(1);
  await Renderer.act(async () => tree.unmount());
});

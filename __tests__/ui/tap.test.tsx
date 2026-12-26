import React from 'react';
import { StyleSheet } from 'react-native';
import Renderer, { act } from 'react-test-renderer';
import { Tap } from '../../src/ui/Tap';

jest.mock('../../src/hooks/useReducedMotion', () => ({
  useReducedMotion: () => true,
}));

test.each([1, 0.9])(
  'play buttons keep their shape on press at scale %s',
  scale => {
    const circle = { width: 64, height: 64, borderRadius: 999 };
    let tree!: Renderer.ReactTestRenderer;
    act(() => {
      tree = Renderer.create(<Tap pressedScale={scale} style={circle} />);
    });
    const props = tree.root.findAll(
      node => typeof node.props.style === 'function',
    )[0].props;
    expect(props.android_ripple).toBeUndefined();
    expect(StyleSheet.flatten(props.style({ pressed: true }))).toEqual({
      ...circle,
      opacity: 0.75,
    });
    expect(props.style({ pressed: false })).toBe(circle);
    act(() => tree.unmount());
  },
);

import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { useSceneFrames } from '../../src/hooks/useSceneFrames';

const frame = { setActive: jest.fn() };
function Scene({ visible, playing }: { visible: boolean; playing: boolean }) {
  useSceneFrames(frame, visible, playing, 1800);
  return null;
}

let root: Renderer.ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
  act(() => {
    root = Renderer.create(<Scene visible playing />);
  });
});
afterEach(() => {
  act(() => root.unmount());
  jest.useRealTimers();
});

test('stops after deceleration and restarts on play', () => {
  act(() => root.update(<Scene visible playing={false} />));
  jest.advanceTimersByTime(1799);
  expect(frame.setActive).toHaveBeenLastCalledWith(true);
  jest.advanceTimersByTime(1);
  expect(frame.setActive).toHaveBeenLastCalledWith(false);
  act(() => root.update(<Scene visible playing />));
  expect(frame.setActive).toHaveBeenLastCalledWith(true);
});

test('hiding stops immediately and cancels the previous pause deadline', () => {
  act(() => root.update(<Scene visible playing={false} />));
  act(() => root.update(<Scene visible={false} playing />));
  expect(frame.setActive).toHaveBeenLastCalledWith(false);
  act(() => root.update(<Scene visible playing />));
  jest.advanceTimersByTime(2000);
  expect(frame.setActive).toHaveBeenLastCalledWith(true);
});

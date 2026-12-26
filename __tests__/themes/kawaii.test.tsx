import { DeviceEventEmitter } from 'react-native';
import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import * as musicLibrary from '../../src/native/musicLibrary';
import { useMediaVolume } from '../../src/hooks/useMediaVolume';

let current: ReturnType<typeof useMediaVolume>;
function VolumeProbe({ active = true }: { active?: boolean }) {
  current = useMediaVolume(active);
  return null;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('volume polling is a five-second fallback and stops when inactive', async () => {
  jest.useFakeTimers();
  const read = jest
    .spyOn(musicLibrary, 'getMediaVolume')
    .mockResolvedValue({ level: 0.5, fixed: false });
  const start = jest
    .spyOn(musicLibrary, 'startVolumeUpdates')
    .mockImplementation(() => {});
  const stop = jest
    .spyOn(musicLibrary, 'stopVolumeUpdates')
    .mockImplementation(() => {});
  let root!: Renderer.ReactTestRenderer;
  await act(async () => {
    root = Renderer.create(<VolumeProbe active={false} />);
  });
  expect(read).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();

  await act(async () => {
    root.update(<VolumeProbe />);
  });
  await act(async () => {
    await Promise.resolve();
  });
  expect(read).toHaveBeenCalledTimes(1);
  await act(async () => {
    jest.advanceTimersByTime(4999);
    await Promise.resolve();
  });
  expect(read).toHaveBeenCalledTimes(1);
  await act(async () => {
    jest.advanceTimersByTime(1);
    await Promise.resolve();
  });
  expect(read).toHaveBeenCalledTimes(2);
  await act(async () => {
    root.update(<VolumeProbe active={false} />);
  });
  expect(stop).toHaveBeenCalledTimes(1);
  await act(async () => {
    jest.advanceTimersByTime(5000);
    root.unmount();
  });
  expect(read).toHaveBeenCalledTimes(2);
});

test('volume gesture ignores an older poll response and keeps its latest value', async () => {
  const staleRead = deferred<musicLibrary.MediaVolume>();
  jest.spyOn(musicLibrary, 'getMediaVolume').mockReturnValue(staleRead.promise);
  jest
    .spyOn(musicLibrary, 'setMediaVolume')
    .mockResolvedValue({ level: 0.8, fixed: false });
  jest.spyOn(musicLibrary, 'startVolumeUpdates').mockImplementation(() => {});
  jest.spyOn(musicLibrary, 'stopVolumeUpdates').mockImplementation(() => {});

  let root!: Renderer.ReactTestRenderer;
  await act(async () => {
    root = Renderer.create(<VolumeProbe />);
  });
  await act(async () => {
    current.beginChange();
    current.change(0.8);
    await Promise.resolve();
  });
  await act(async () => {
    staleRead.resolve({ level: 0.2, fixed: false });
    await Promise.resolve();
  });

  expect(current.level).toBe(0.8);
  await act(async () => {
    current.endChange();
    root.unmount();
  });
});

test('hardware volume and the final drag outrank earlier native replies', async () => {
  const poll = deferred<musicLibrary.MediaVolume>();
  const write = deferred<musicLibrary.MediaVolume>();
  jest.spyOn(musicLibrary, 'getMediaVolume').mockReturnValue(poll.promise);
  jest
    .spyOn(musicLibrary, 'setMediaVolume')
    .mockReturnValueOnce(write.promise)
    .mockResolvedValue({ level: 0.9, fixed: false });
  jest.spyOn(musicLibrary, 'startVolumeUpdates').mockImplementation(() => {});
  jest.spyOn(musicLibrary, 'stopVolumeUpdates').mockImplementation(() => {});
  let root!: Renderer.ReactTestRenderer;
  await act(async () => {
    root = Renderer.create(<VolumeProbe />);
  });
  await act(async () => {
    DeviceEventEmitter.emit('mediaVolumeChanged', { level: 0.7, fixed: false });
    poll.resolve({ level: 0.3, fixed: false });
  });
  expect(current.level).toBe(0.7);
  await act(async () => {
    current.beginChange();
    current.change(0.4);
    current.change(0.9);
    current.endChange();
  });
  await act(async () => {
    write.resolve({ level: 0.4, fixed: false });
  });
  expect(current.level).toBe(0.9);
  await act(async () => {
    root.unmount();
  });
});

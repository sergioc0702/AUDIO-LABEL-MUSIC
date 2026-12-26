jest.mock('../../../src/hooks/useForeground', () => ({
  useForeground: () => true,
}));
import React from 'react';
import Renderer from 'react-test-renderer';
import {
  UpdatesProvider,
  useUpdates,
} from '../../../src/features/updates/UpdatesContext';
import type { UpdatesBridge } from '../../../src/features/updates/updateBridge';

const latest = {
  status: 'available' as const,
  version: '1.0.1',
  code: 2,
  bytes: 42_000_000,
};
const ready = { ...latest, status: 'ready' as const };

function service(official = true): UpdatesBridge {
  return {
    getStatus: jest.fn(async () => ({
      enabled: true,
      official,
      automatic: false,
      installedVersion: '1.0.0',
      installedCode: 1,
    })),
    setAutomatic: jest.fn(async enabled => enabled),
    checkForUpdate: jest.fn(async () => latest),
    downloadUpdate: jest.fn(async () => ready),
    cancelDownload: jest.fn(),
    installUpdate: jest.fn(async () => 'permission_required'),
  };
}

test('checks, downloads and asks Android to install only after explicit actions', async () => {
  const bridge = service();
  let state!: ReturnType<typeof useUpdates>;
  function Probe() {
    state = useUpdates();
    return null;
  }
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <UpdatesProvider bridge={bridge}>
        <Probe />
      </UpdatesProvider>,
    );
  });
  expect(bridge.checkForUpdate).not.toHaveBeenCalled();
  expect(state.info?.installedVersion).toBe('1.0.0');
  await Renderer.act(async () => {
    await state.check(true);
  });
  expect(state.result).toEqual(latest);
  expect(bridge.checkForUpdate).toHaveBeenCalledWith(true);
  expect(bridge.downloadUpdate).not.toHaveBeenCalled();
  await Renderer.act(async () => {
    await state.download();
  });
  expect(state.result).toEqual(ready);
  expect(bridge.installUpdate).not.toHaveBeenCalled();
  await Renderer.act(async () => {
    await state.install();
  });
  expect(bridge.installUpdate).toHaveBeenCalledTimes(1);
  expect(state.installMessage).toBe('permission_required');
  await Renderer.act(async () => tree.unmount());
});

test('blocks in-place migration from a non-official signing identity', async () => {
  const bridge = service(false);
  let state!: ReturnType<typeof useUpdates>;
  function Probe() {
    state = useUpdates();
    return null;
  }
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <UpdatesProvider bridge={bridge}>
        <Probe />
      </UpdatesProvider>,
    );
  });
  expect(state.result?.status).toBe('migration_required');
  await Renderer.act(async () => {
    await state.check(true);
    await state.download();
    await state.install();
  });
  expect(bridge.checkForUpdate).not.toHaveBeenCalled();
  expect(bridge.downloadUpdate).not.toHaveBeenCalled();
  expect(bridge.installUpdate).not.toHaveBeenCalled();
  await Renderer.act(async () => tree.unmount());
});

test('a failed download preserves the available update and permits retry', async () => {
  const bridge = service();
  (bridge.downloadUpdate as jest.Mock).mockRejectedValueOnce({
    code: 'E_UPDATE',
  });
  let state!: ReturnType<typeof useUpdates>;
  function Probe() {
    state = useUpdates();
    return null;
  }
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(
      <UpdatesProvider bridge={bridge}>
        <Probe />
      </UpdatesProvider>,
    );
  });
  await Renderer.act(async () => {
    await state.check(true);
    await state.download();
  });
  expect(state.result).toEqual(latest);
  expect(state.error).toBeTruthy();
  await Renderer.act(async () => {
    await state.download();
  });
  expect(state.result).toEqual(ready);
  expect(state.error).toBeNull();
  await Renderer.act(async () => tree.unmount());
});

test('automatic checks run on foreground once without downloading', async () => {
  jest.useFakeTimers();
  const bridge = service();
  (bridge.getStatus as jest.Mock).mockResolvedValue({
    enabled: true,
    official: true,
    automatic: true,
    installedVersion: '1.0.0',
    installedCode: 1,
  });
  let state!: ReturnType<typeof useUpdates>;
  function Probe() {
    state = useUpdates();
    return null;
  }
  let tree!: Renderer.ReactTestRenderer;
  try {
    await Renderer.act(async () => {
      tree = Renderer.create(
        <UpdatesProvider bridge={bridge}>
          <Probe />
        </UpdatesProvider>,
      );
    });
    expect(bridge.checkForUpdate).not.toHaveBeenCalled();
    await Renderer.act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(bridge.checkForUpdate).toHaveBeenCalledTimes(1);
    expect(bridge.checkForUpdate).toHaveBeenCalledWith(false);
    expect(state.noticeVisible).toBe(true);
    expect(bridge.downloadUpdate).not.toHaveBeenCalled();
    await Renderer.act(async () => {
      state.dismissNotice();
    });
    expect(state.noticeVisible).toBe(false);
    await Renderer.act(async () => {
      jest.advanceTimersByTime(60000);
    });
    expect(bridge.checkForUpdate).toHaveBeenCalledTimes(1);
  } finally {
    if (tree) await Renderer.act(async () => tree.unmount());
    jest.useRealTimers();
  }
});

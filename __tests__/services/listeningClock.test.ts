import { createListeningClock } from '../../src/services/playback/listeningClock';
import {
  recordPlaybackHistory,
  updateListeningTime,
} from '../../src/native/musicLibrary';

jest.mock('../../src/native/musicLibrary', () => ({
  recordPlaybackHistory: jest.fn(),
  updateListeningTime: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(recordPlaybackHistory)
    .mockReset()
    .mockResolvedValueOnce(7)
    .mockResolvedValueOnce(8);
});

test('restoring a paused queue records nothing and pauses do not add listening time', async () => {
  let ms = 0;
  const clock = createListeningClock(() => ms);
  clock.select('one');
  expect(recordPlaybackHistory).not.toHaveBeenCalled();
  ms = 500;
  clock.setPlaying(true);
  ms = 5500;
  clock.setPlaying(false);
  ms = 9500;
  clock.setPlaying(true);
  ms = 10500;
  await clock.flush();
  expect(recordPlaybackHistory).toHaveBeenCalledTimes(1);
  expect(updateListeningTime).toHaveBeenLastCalledWith(7, 6000);
});

test('each track keeps its own duration, including a change during a pending save', async () => {
  let ms = 0;
  const clock = createListeningClock(() => ms);
  clock.setPlaying(true);
  clock.select('one');
  ms = 5000;
  await clock.flush(false);
  expect(updateListeningTime).not.toHaveBeenCalled();
  clock.select('two');
  ms = 65000;
  await clock.flush(false);
  expect(updateListeningTime).toHaveBeenCalledWith(7, 5000);
  expect(updateListeningTime).toHaveBeenCalledWith(8, 60000);
  expect(recordPlaybackHistory).toHaveBeenCalledTimes(2);
});

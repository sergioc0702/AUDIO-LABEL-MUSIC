import { createProgressCheckpoint } from '../../src/services/playback/progressCheckpoint';

test('writes at most 120 regular checkpoints per hour instead of 720', () => {
  let time = 0;
  const checkpoint = createProgressCheckpoint(() => time);
  let writes = 0;
  for (let second = 5; second <= 3600; second += 5) {
    time = second * 1000;
    if (checkpoint.shouldWrite(0, second)) writes++;
  }
  expect(writes).toBe(120);
});

test('retains queue transitions, backwards seeks and explicit resets', () => {
  let time = 0;
  const checkpoint = createProgressCheckpoint(() => time);
  expect(checkpoint.shouldWrite(0, 40)).toBe(true);
  time += 5000;
  expect(checkpoint.shouldWrite(0, 45)).toBe(false);
  time += 5000;
  expect(checkpoint.shouldWrite(0, 10)).toBe(true);
  expect(checkpoint.shouldWrite(1, 0)).toBe(true);
  checkpoint.reset();
  expect(checkpoint.shouldWrite(1, 0)).toBe(true);
});

test('ignores invalid progress and stationary playback regardless of elapsed time', () => {
  let time = 0;
  const checkpoint = createProgressCheckpoint(() => time);
  expect(checkpoint.shouldWrite(-1, 0)).toBe(false);
  expect(checkpoint.shouldWrite(0, NaN)).toBe(false);
  expect(checkpoint.shouldWrite(0, 1)).toBe(true);
  time = 120000;
  expect(checkpoint.shouldWrite(0, 1)).toBe(false);
  expect(checkpoint.shouldWrite(0, 2)).toBe(true);
});

test('allows a checkpoint if the wall clock moves backwards', () => {
  let time = 100000;
  const checkpoint = createProgressCheckpoint(() => time);
  expect(checkpoint.shouldWrite(0, 10)).toBe(true);
  time = 100;
  expect(checkpoint.shouldWrite(0, 11)).toBe(true);
});

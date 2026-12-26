import { createSeekFeedback } from '../../src/services/playback/seekFeedback';

test('an old position cannot overwrite a seek even after it completes', () => {
  const bus = createSeekFeedback();
  const before = bus.sampleGuard('a');
  const end = bus.begin('a', 40);
  const during = bus.sampleGuard('a');
  expect(bus.sampleGuard('b')()).toBe(true);
  end();
  expect(before()).toBe(false);
  expect(during()).toBe(false);
  expect(bus.sampleGuard('a')()).toBe(true);
});

test('only the latest seek releases the preview and listeners unsubscribe', () => {
  const bus = createSeekFeedback();
  const preview = jest.fn();
  const unsubscribe = bus.subscribe(preview);
  const first = bus.begin('a', 50);
  const last = bus.begin('a', 15);
  first();
  expect(preview).toHaveBeenLastCalledWith({ id: 'a', position: 15 });
  last();
  expect(preview).toHaveBeenLastCalledWith(null);
  unsubscribe();
  bus.begin('a', 30);
  expect(preview).toHaveBeenCalledTimes(3);
});

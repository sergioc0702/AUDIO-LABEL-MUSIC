import { acceptsSwipe, clamp, playerMotion, playerTranslateY } from '../../src/player/appearance/playerMotion';

describe('player motion', () => {
  it('moves the expanded player up from and down to the screen edge', () => {
    expect(playerTranslateY(0, 0, 820)).toBe(820);
    expect(playerTranslateY(1, 0, 820)).toBe(0);
    expect(playerTranslateY(1, 96, 820)).toBe(96);
    expect(playerTranslateY(0.5, 96, 820)).toBe(458);
  });

  it('accepts deliberate swipes and rejects short slow drags', () => {
    expect(acceptsSwipe(150, 0, 150)).toBe(true);
    expect(acceptsSwipe(24, 820, 150)).toBe(true);
    expect(acceptsSwipe(24, 450, 150)).toBe(false);
    expect(acceptsSwipe(24, -900, 150)).toBe(false);
  });

  it('clamps mini player swipes and uses short transition timings', () => {
    expect(clamp(-80, -68, 68)).toBe(-68);
    expect(clamp(24, -68, 68)).toBe(24);
    expect(clamp(90, -68, 68)).toBe(68);
    expect(playerMotion.enter).toBeLessThan(300);
    expect(playerMotion.exit).toBeLessThan(playerMotion.enter);
  });
});

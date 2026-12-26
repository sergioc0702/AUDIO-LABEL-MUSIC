// Keep the 5-second progress events for timers, but coalesce disk writes.
// A pause or queue change also saves the full current session immediately.
const checkpointIntervalMs = 30_000;
const maximumPlaybackRate = 3;

type Sample = { track: number; position: number; at: number };

export function createProgressCheckpoint(now: () => number = Date.now) {
  let lastSample: Sample | undefined;
  let lastWrite: Sample | undefined;
  return {
    reset() {
      lastSample = lastWrite = undefined;
    },
    shouldWrite(track: number, position: number) {
      if (
        !Number.isInteger(track) ||
        track < 0 ||
        !Number.isFinite(position) ||
        position < 0
      ) {
        return false;
      }
      const at = now();
      const sample = { track, position, at };
      const previous = lastSample;
      lastSample = sample;
      if (!lastWrite || lastWrite.track !== track) {
        lastWrite = sample;
        return true;
      }
      if (lastWrite.position === position) return false;
      const clockChanged = at < lastWrite.at;
      const seek =
        previous?.track === track &&
        (position < previous.position - 1 ||
          position - previous.position >
            (Math.max(0, at - previous.at) / 1000) * maximumPlaybackRate + 2);
      if (!seek && !clockChanged && at - lastWrite.at < checkpointIntervalMs) {
        return false;
      }
      lastWrite = sample;
      return true;
    },
  };
}

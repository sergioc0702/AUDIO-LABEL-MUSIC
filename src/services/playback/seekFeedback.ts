// Keep the thumb at the user's target while the native seek is in flight.
// A stale sample (or the completion of a previous seek) must not move it back.
export function createSeekFeedback() {
  type Target = { id: string; position: number };
  const listeners = new Set<(target: Target | null) => void>();
  let pending: Target | null = null;
  let revision = 0;
  function publish(target: Target | null) {
    pending = target;
    revision++;
    listeners.forEach(listener => listener(target));
  }
  return {
    subscribe(listener: (target: Target | null) => void) {
      listeners.add(listener);
      if (pending) listener(pending);
      return () => {
        listeners.delete(listener);
      };
    },
    begin(id: string, position: number) {
      const target = { id, position };
      publish(target);
      return () => {
        if (pending === target) publish(null);
      };
    },
    sampleGuard(id: string) {
      const token = revision;
      return () => token === revision && pending?.id !== id;
    },
  };
}

export const seekFeedback = createSeekFeedback();

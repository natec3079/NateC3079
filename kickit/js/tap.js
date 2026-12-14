// Tells single taps from double taps without any swipe or gesture code.
//
// A tap on a key starts a short timer. If a second tap on the same key
// arrives before the timer ends, it is a double tap. Otherwise the timer
// fires as a single tap. Timers are injectable so tests can run without waiting.
(function (scope) {
  scope.createTapHandler = function createTapHandler(options) {
    const delayMs = options.delayMs;
    const onSingle = options.onSingle;
    const onDouble = options.onDouble;
    const schedule = options.schedule || setTimeout;
    const cancel = options.cancel || clearTimeout;

    const pending = new Map(); // key -> timer id

    return {
      tap(key) {
        if (pending.has(key)) {
          cancel(pending.get(key));
          pending.delete(key);
          onDouble(key);
          return;
        }
        const timer = schedule(() => {
          pending.delete(key);
          onSingle(key);
        }, delayMs);
        pending.set(key, timer);
      },
      // Drops any waiting single taps (for example when the view changes).
      cancelAll() {
        for (const timer of pending.values()) cancel(timer);
        pending.clear();
      },
    };
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.KICKIT = window.KICKIT || {}));

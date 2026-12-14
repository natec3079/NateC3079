// Saves the "official" plan in localStorage. Only the idea id is stored,
// so the idea's details always come from ideas.js.
(function (scope) {
  scope.OFFICIAL_KEY = 'kickit.official.v1';

  // `storage` is anything with getItem / setItem / removeItem (localStorage in the app).
  // `ideas` is the list used to resolve the stored id back to an idea.
  scope.createOfficialStore = function createOfficialStore(storage, ideas, key) {
    const storageKey = key || scope.OFFICIAL_KEY;

    return {
      // Returns the saved idea, or null if nothing is saved, the data is corrupt,
      // or the idea no longer exists.
      get() {
        try {
          const raw = storage.getItem(storageKey);
          if (!raw) return null;
          const data = JSON.parse(raw);
          return ideas.find((idea) => idea.id === data.id) || null;
        } catch (err) {
          return null;
        }
      },

      // Returns true if saved. Storage can be blocked (private mode, full quota),
      // so a failure returns false instead of throwing.
      set(idea) {
        try {
          storage.setItem(storageKey, JSON.stringify({ id: idea.id, setAt: Date.now() }));
          return true;
        } catch (err) {
          return false;
        }
      },

      clear() {
        try {
          storage.removeItem(storageKey);
          return true;
        } catch (err) {
          return false;
        }
      },
    };
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.KICKIT = window.KICKIT || {}));

// Browser-only saved data: the official plan, the saved list and the profile.
// Everything lives in localStorage on this device. There are no accounts or servers.
(function (scope) {
  scope.OFFICIAL_KEY = 'kikit.official.v1';
  scope.SAVED_KEY = 'kikit.saved.v1';
  scope.PROFILE_KEY = 'kikit.profile.v1';
  scope.PROFILE_NAME_MAX = 24;

  // `storage` is anything with getItem / setItem / removeItem (localStorage in the app).
  // Every method catches storage errors (private mode, full quota), so the app never throws.

  // The one official plan. Only the idea id is stored.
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

      // Returns true if saved, false if storage is blocked.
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

  // The "saved for later" list. Stores ids, newest first.
  scope.createSavedStore = function createSavedStore(storage, ideas, key) {
    const storageKey = key || scope.SAVED_KEY;

    function readIds() {
      try {
        const data = JSON.parse(storage.getItem(storageKey) || '[]');
        return Array.isArray(data) ? data.filter((id) => typeof id === 'string') : [];
      } catch (err) {
        return [];
      }
    }

    function writeIds(ids) {
      try {
        storage.setItem(storageKey, JSON.stringify(ids));
        return true;
      } catch (err) {
        return false;
      }
    }

    return {
      ids: readIds,

      // Saved ideas in saved order. Ids of removed ideas are skipped.
      list() {
        return readIds()
          .map((id) => ideas.find((idea) => idea.id === id))
          .filter(Boolean);
      },

      has(id) {
        return readIds().includes(id);
      },

      add(id) {
        const current = readIds();
        if (current.includes(id)) return true;
        return writeIds([id, ...current]);
      },

      remove(id) {
        return writeIds(readIds().filter((other) => other !== id));
      },

      // Replaces the whole list. Used by Undo after clearing.
      setIds(ids) {
        return writeIds(ids.filter((id) => typeof id === 'string'));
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

  // Local profile. Only a display name for now.
  scope.createProfileStore = function createProfileStore(storage, key) {
    const storageKey = key || scope.PROFILE_KEY;

    return {
      get() {
        try {
          const data = JSON.parse(storage.getItem(storageKey) || 'null');
          return { name: data && typeof data.name === 'string' ? data.name : '' };
        } catch (err) {
          return { name: '' };
        }
      },

      set(profile) {
        const name = String(profile.name || '').trim().slice(0, scope.PROFILE_NAME_MAX);
        try {
          storage.setItem(storageKey, JSON.stringify({ name }));
          return true;
        } catch (err) {
          return false;
        }
      },
    };
  };
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.KIKIT = window.KIKIT || {}));

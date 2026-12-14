// Tests for the filter, tap handling and storage logic. Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');

const { IDEAS, TAGS, GROUP_SIZES } = require('../js/ideas.js');
const { ALL_TAG, filterIdeas, findIdea } = require('../js/filter.js');
const { createTapHandler } = require('../js/tap.js');
const { createOfficialStore } = require('../js/storage.js');

// ---------- Data ----------

test('every idea has the required fields with valid values', () => {
  for (const idea of IDEAS) {
    assert.ok(idea.id, 'id missing');
    assert.ok(idea.emoji, `${idea.id}: emoji missing`);
    assert.ok(idea.title, `${idea.id}: title missing`);
    assert.ok(idea.description, `${idea.id}: description missing`);
    assert.ok(TAGS.includes(idea.tag), `${idea.id}: unknown tag "${idea.tag}"`);
    assert.ok(idea.groupSize in GROUP_SIZES, `${idea.id}: unknown groupSize "${idea.groupSize}"`);
  }
});

test('idea ids are unique', () => {
  const ids = IDEAS.map((idea) => idea.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every tag has at least one idea', () => {
  for (const tag of TAGS) {
    assert.ok(IDEAS.some((idea) => idea.tag === tag), `no ideas tagged "${tag}"`);
  }
});

// ---------- Filter ----------

test('"All" returns every idea as a new array', () => {
  const result = filterIdeas(IDEAS, ALL_TAG);
  assert.equal(result.length, IDEAS.length);
  assert.notEqual(result, IDEAS);
});

test('a tag returns only ideas with that tag', () => {
  const result = filterIdeas(IDEAS, 'Food');
  assert.ok(result.length > 0);
  assert.ok(result.every((idea) => idea.tag === 'Food'));
});

test('an unknown tag returns an empty list', () => {
  assert.deepEqual(filterIdeas(IDEAS, 'Nope'), []);
});

test('filtering does not mutate the input list', () => {
  const copy = IDEAS.slice();
  filterIdeas(IDEAS, 'Games');
  assert.deepEqual(IDEAS, copy);
});

test('findIdea returns the idea or null', () => {
  assert.equal(findIdea(IDEAS, IDEAS[0].id), IDEAS[0]);
  assert.equal(findIdea(IDEAS, 'missing-id'), null);
});

// ---------- Tap handling ----------

// Fake clock: timers fire only when advance() moves time past their deadline.
function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    schedule(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: now + ms });
      return id;
    },
    cancel(id) {
      timers.delete(id);
    },
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
  };
}

function setup() {
  const clock = fakeClock();
  const calls = [];
  const taps = createTapHandler({
    delayMs: 300,
    schedule: clock.schedule,
    cancel: clock.cancel,
    onSingle: (key) => calls.push(['single', key]),
    onDouble: (key) => calls.push(['double', key]),
  });
  return { clock, calls, taps };
}

test('a single tap fires onSingle only after the delay', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  clock.advance(299);
  assert.deepEqual(calls, []);
  clock.advance(1);
  assert.deepEqual(calls, [['single', 'a']]);
});

test('two taps inside the window fire onDouble once and no single', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  clock.advance(120);
  taps.tap('a');
  clock.advance(1000);
  assert.deepEqual(calls, [['double', 'a']]);
});

test('two taps further apart than the window are two single taps', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  clock.advance(400);
  taps.tap('a');
  clock.advance(400);
  assert.deepEqual(calls, [['single', 'a'], ['single', 'a']]);
});

test('taps on different keys never combine into a double tap', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  taps.tap('b');
  clock.advance(400);
  assert.deepEqual(calls, [['single', 'a'], ['single', 'b']]);
});

test('a third quick tap after a double starts a new single tap', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  taps.tap('a');
  taps.tap('a');
  clock.advance(400);
  assert.deepEqual(calls, [['double', 'a'], ['single', 'a']]);
});

test('cancelAll drops waiting single taps', () => {
  const { clock, calls, taps } = setup();
  taps.tap('a');
  taps.cancelAll();
  clock.advance(400);
  assert.deepEqual(calls, []);
});

// ---------- Storage ----------

function memoryStorage() {
  const data = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

test('save then load returns the same idea', () => {
  const storage = memoryStorage();
  const store = createOfficialStore(storage, IDEAS);
  assert.equal(store.get(), null);
  assert.equal(store.set(IDEAS[2]), true);
  assert.equal(store.get(), IDEAS[2]);
});

test('the stored value is only the id and a timestamp', () => {
  const storage = memoryStorage();
  createOfficialStore(storage, IDEAS).set(IDEAS[0]);
  const saved = JSON.parse(Object.values(storage.data)[0]);
  assert.equal(saved.id, IDEAS[0].id);
  assert.equal(typeof saved.setAt, 'number');
});

test('clear removes the saved plan', () => {
  const storage = memoryStorage();
  const store = createOfficialStore(storage, IDEAS);
  store.set(IDEAS[0]);
  assert.equal(store.clear(), true);
  assert.equal(store.get(), null);
});

test('corrupt JSON loads as no plan instead of throwing', () => {
  const storage = memoryStorage();
  storage.setItem('kickit.official.v1', '{not json');
  assert.equal(createOfficialStore(storage, IDEAS).get(), null);
});

test('a saved id that no longer exists loads as no plan', () => {
  const storage = memoryStorage();
  storage.setItem('kickit.official.v1', JSON.stringify({ id: 'removed-idea', setAt: 1 }));
  assert.equal(createOfficialStore(storage, IDEAS).get(), null);
});

test('blocked storage does not throw; set and clear report false', () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('blocked'); },
  };
  const store = createOfficialStore(broken, IDEAS);
  assert.equal(store.get(), null);
  assert.equal(store.set(IDEAS[0]), false);
  assert.equal(store.clear(), false);
});

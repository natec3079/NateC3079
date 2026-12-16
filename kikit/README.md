# KIKIT ⚡

Can't decide what to do when you hang out? KIKIT is a phone-first feed of ideas.
Tap one to see more. Double tap to make it the plan.

Plain HTML, CSS and vanilla JS. No frameworks, no build step, no accounts, no external APIs.

## How it works

- **Feed:** a vertical list of ideas, each with an emoji, title, tag and group size (Solo, Pair or Group).
- **Filter:** tag chips at the top (All, Food, Outdoors, Games, Creative, Chill, Active, Late Night).
- **Tap once:** opens an info sheet with the description, group size and tag.
- **Double tap:** makes the idea "official" (the chosen plan). A toast confirms it, with an Undo button.
- **Make it official 🔒:** same as double tap, but in the info sheet. Use this if double tap doesn't land.
- **Tabs:** Feed (the ideas), Saved (ideas you want to keep for later), and Profile (a display name and a clear-saved button).
- **Save for later:** the info sheet has a Save button. Saved ideas appear in the Saved tab.
- **The plan:** the official idea sits at the top of the feed. It is saved in `localStorage` until you clear it.
- **Double-tap zoom** is turned off with `touch-action: manipulation`. Pinch zoom still works.

## Run it

It's static. Open `index.html` in a browser, or serve the folder:

```sh
cd kikit
python3 -m http.server 8000     # then open http://localhost:8000 on your phone's network address, or use DevTools device mode
```

Tip: in Chrome or Edge, open DevTools (F12), turn on the device toolbar (Ctrl+Shift+M), and pick a phone.

## Test

Requires Node 18 or newer. No dependencies.

```sh
cd kikit
npm test
```

The tests cover:

- **Data:** every idea has valid fields, unique ids, and every tag has at least one idea.
- **Filter:** "All", a tag, an unknown tag, and no mutation of the input.
- **Tap handling:** single vs double tap timing, separate keys, and triple tap, using a fake clock.
- **Storage:** save and load, clear, corrupt data, removed ideas, and blocked `localStorage`.

The DOM wiring in `js/app.js` is not unit tested. Check it in a browser (see "Check on a phone-sized screen" below).

## Add ideas

All ideas live in `js/ideas.js`. Add an object to the `IDEAS` array:

```js
{
  id: 'stargazing',          // unique, lowercase, no spaces
  emoji: '✨',
  title: 'Stargazing',       // short
  description: 'Blankets, hot cocoa, and a sky-map app.', // one or two sentences
  tag: 'Chill',              // must be one of TAGS
  groupSize: 'pair',         // must be a key of GROUP_SIZES: solo, pair, group
},
```

Then run `npm test`. It fails if an id is duplicated, a tag or group size is unknown, or a tag has no ideas.

To add a tag, add it to `TAGS` in `js/ideas.js`, then add its colour in `css/styles.css`
(`.pill.tag[data-tag="..."]`). Without a colour it still works; the pill is just white.

## Project layout

```
kikit/
├── index.html          # page skeleton (tabs, feed, saved, profile, info sheet, toast)
├── css/styles.css      # mobile-first styles
├── js/
│   ├── ideas.js        # DATA: TAGS, GROUP_SIZES, IDEAS
│   ├── filter.js       # filterIdeas, findIdea (pure)
│   ├── tap.js          # createTapHandler: single vs double tap (pure, injectable timers)
│   ├── storage.js      # official plan, saved list and profile stores (localStorage)
│   └── app.js          # DOM wiring: renders everything and connects the modules
├── tests/kikit.test.js
└── package.json        # only holds the "test" script
```

The modules work in two places. In the browser they attach to `window.KIKIT`. In Node (for tests) they use `module.exports`.

## Check on a phone-sized screen

1. Open the page in DevTools device mode at about 390 × 844 (iPhone 14-ish).
2. Tap an idea once: the info sheet should open after a short pause.
3. Double tap an idea: a "Locked in" toast should appear and the idea should move to the top as the plan.
4. Reload the page: the plan should still be there. Press **Clear** to remove it.
5. Try a double tap with a mouse too. Mouse double-clicks use the same path.

## Storage

- Keys in `localStorage`: `kikit.official.v1` (the plan), `kikit.saved.v1` (saved ids, newest first), `kikit.profile.v1` (display name).
- Value: `{"id": "<idea id>", "setAt": <timestamp>}`. Only the id is stored, so ideas are always read from `ideas.js`.
- If an id no longer exists in `ideas.js`, the plan is treated as empty.
- To reset manually: `localStorage.removeItem('kikit.official.v1')` in the console.

## Known limits

- A single tap opens the sheet after about 300 ms. That wait is how the app tells a single tap from a double tap.
- The plan is per browser. There is no sync between phones, because there are no accounts.

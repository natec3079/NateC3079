# What's that Bleeping Word?

Describe the word you can't quite reach, by voice or by typing, and get suggestions.

## Run it

No install needed. Open `index.html` in Chrome, Edge or Safari (voice input needs one of these; typing works everywhere). Microphones only work on `https://` or `localhost`, so host it on GitHub Pages or run a local server:

```
cd whats-that-bleeping-word
python3 -m http.server 8000
```

then visit http://localhost:8000.

## How it finds the word

1. Your description is cut down to its key words ("the stuff bakers add to make bread rise" → `bakers bread rise`).
2. The [Datamuse](https://www.datamuse.com/api/) "means like" search runs on the whole phrase, and on each key word.
3. Words that rank near the top of several lists score highest. Definitions come from the full-phrase search.
4. Optional hints (starts with a letter, number of letters) narrow the results.

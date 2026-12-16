(() => {
  const $ = (id) => document.getElementById(id);
  const micBtn = $("mic");
  const statusEl = $("status");
  const descEl = $("desc");
  const searchBtn = $("search");
  const resultsEl = $("results");
  const errorEl = $("error");
  const startsEl = $("starts");
  const lenEl = $("len");

  const STOPWORDS = new Set((
    "a an the of to in on at for with and or but is are was were be been being it its " +
    "this that these those i me my we you your he she they them their what which who " +
    "there here so as by from up about into over than then when where why how do does " +
    "did have has had not no just like thing things something someone one word words " +
    "called calls kind sort type it's i'm don't that's can could would should might " +
    "some any all more most very really also get got its one's"
  ).split(" "));

  // Pull the content words out of a sentence: "the bread thing that rises" -> ["bread", "rises"]
  function keywords(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z'\s-]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^['-]+|['-]+$/g, ""))
      .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  }

  // Datamuse "pattern" filter from the optional hints, e.g. starts with "s", 6 letters -> "s?????"
  function letterPattern(startsWith, length) {
    const first = (startsWith || "").toLowerCase().replace(/[^a-z]/g, "").charAt(0);
    if (!length && !first) return null;
    if (!length) return first + "*";
    return first + "?".repeat(Math.max(0, length - (first ? 1 : 0)));
  }

  async function datamuse(params) {
    const url = "https://api.datamuse.com/words?" + new URLSearchParams({ max: "40", ...params });
    const res = await fetch(url);
    if (!res.ok) throw new Error("Word search is unavailable right now.");
    return res.json();
  }

  // The "algorithm": ask Datamuse for words that mean roughly what the whole description means,
  // then for each key word on its own. Words that show up near the top of several lists win.
  async function findWords(description, pattern) {
    const words = keywords(description);
    if (!words.length) return [];

    const common = pattern ? { sp: pattern } : {};
    const queries = [
      datamuse({ ml: words.join(" "), md: "d", ...common }), // full meaning, with definitions
      ...words.slice(0, 5).map((w) => datamuse({ ml: w, ...common }).catch(() => [])),
    ];
    const lists = await Promise.all(queries);

    const keySet = new Set(words);
    const scores = new Map();
    const defs = new Map();

    lists.forEach((list, i) => {
      const weight = i === 0 ? 2 : 1; // the full-description query counts double
      const n = list.length;
      list.forEach((item, rank) => {
        const word = item.word;
        if (!/^[a-z][a-z'-]*$/i.test(word) || keySet.has(word.toLowerCase())) return;
        // Top of a list is worth 1, bottom is worth close to 0.
        scores.set(word, (scores.get(word) || 0) + (weight * (n - rank)) / n);
        if (i === 0 && item.defs && !defs.has(word)) {
          defs.set(word, item.defs[0].split("\t").pop()); // "n\tdefinition" -> "definition"
        }
      });
    });

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([word]) => ({ word, def: defs.get(word) || "" }));
  }

  function render(items) {
    resultsEl.textContent = "";
    if (!items.length) {
      errorEl.textContent = "Nothing came up. Try describing it differently, or add a hint.";
      return;
    }
    for (const { word, def } of items) {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = word;
      li.append(strong);
      if (def) {
        const span = document.createElement("span");
        span.className = "def";
        span.textContent = " — " + def;
        li.append(span);
      }
      resultsEl.append(li);
    }
  }

  async function search() {
    errorEl.textContent = "";
    resultsEl.textContent = "";
    const description = descEl.value.trim();
    if (!description) {
      errorEl.textContent = "Describe the word first.";
      return;
    }
    const pattern = letterPattern(startsEl.value, parseInt(lenEl.value, 10));
    searchBtn.disabled = true;
    searchBtn.textContent = "Searching…";
    try {
      render(await findWords(description, pattern));
    } catch (err) {
      errorEl.textContent = err.message || "Something went wrong.";
    } finally {
      searchBtn.disabled = false;
      searchBtn.textContent = "Find it";
    }
  }

  searchBtn.addEventListener("click", search);
  descEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) search();
  });

  // ---------- Voice input (Web Speech API; Chrome, Edge, Safari) ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    micBtn.disabled = true;
    statusEl.textContent = "Voice input isn't supported in this browser. Type your description instead.";
    return;
  }

  const recognizer = new SR();
  recognizer.lang = "en-US";
  recognizer.continuous = true;
  recognizer.interimResults = true;

  let listening = false;
  let baseText = "";
  let finalText = "";

  function setListening(on) {
    listening = on;
    micBtn.classList.toggle("listening", on);
    statusEl.textContent = on ? "Listening… tap again when you're done." : "Tap the mic and describe the word.";
  }

  recognizer.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      if (result.isFinal) finalText += result[0].transcript + " ";
      else interim += result[0].transcript;
    }
    descEl.value = (baseText + finalText + interim).trim();
  };

  recognizer.onerror = (e) => {
    if (e.error === "not-allowed") statusEl.textContent = "Microphone access was blocked. Allow it in your browser settings.";
    else if (e.error !== "no-speech" && e.error !== "aborted") statusEl.textContent = "Couldn't hear that. Try again.";
  };

  recognizer.onend = () => setListening(false);

  micBtn.addEventListener("click", () => {
    if (listening) {
      recognizer.stop();
      return;
    }
    baseText = descEl.value.trim();
    if (baseText) baseText += " ";
    finalText = "";
    try {
      recognizer.start();
      setListening(true);
    } catch (err) {
      statusEl.textContent = "Already listening. Give it a second.";
    }
  });
})();

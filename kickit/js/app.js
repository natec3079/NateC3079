// Browser wiring: renders the feed, plan banner, filter chips, info sheet and toast.
// All logic lives in the other modules; this file only connects them to the DOM.
(function () {
  const K = window.KICKIT;
  const IDEAS = K.IDEAS;
  const DOUBLE_TAP_MS = 300; // how long to wait to tell a single tap from a double
  const TOAST_MS = 3500;

  const store = K.createOfficialStore(window.localStorage, IDEAS);
  const state = { tag: K.ALL_TAG, official: store.get() };

  const $ = (id) => document.getElementById(id);
  const els = {
    chips: $('chips'),
    plan: $('plan'),
    feed: $('feed'),
    empty: $('empty'),
    info: $('info'),
    toast: $('toast'),
  };

  // Small helper to build elements without innerHTML (keeps text safe).
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---------- Official plan ----------

  // Sets the official plan (or clears it with null) and re-renders.
  function applyOfficial(idea) {
    if (idea) store.set(idea);
    else store.clear();
    state.official = idea;
    renderPlan();
    renderFeed();
  }

  function makeOfficial(idea) {
    if (!idea) return;
    if (state.official && state.official.id === idea.id) {
      showToast(`${idea.title} is already the plan 😎`);
      return;
    }
    const prev = state.official;
    applyOfficial(idea);
    showToast(`🔒 Locked in: ${idea.title}`, () => {
      applyOfficial(prev);
      showToast('Undone ↩️');
    });
  }

  function clearOfficial() {
    const prev = state.official;
    if (!prev) return;
    applyOfficial(null);
    showToast('Plan cleared 🧹', () => {
      applyOfficial(prev);
      showToast('Plan restored 🙌');
    });
  }

  function renderPlan() {
    const idea = state.official;
    els.plan.hidden = !idea;
    els.plan.replaceChildren();
    if (!idea) return;

    const head = el('div', 'plan-head');
    head.append(el('span', 'plan-label', '🏆 The plan'), makeClearButton());
    const row = el('div', 'plan-row');
    row.append(el('span', 'plan-emoji', idea.emoji), el('span', 'plan-title', idea.title));
    els.plan.append(head, row);
  }

  function makeClearButton() {
    const btn = el('button', 'ghost small', 'Clear');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Clear the plan');
    btn.addEventListener('click', clearOfficial);
    return btn;
  }

  // ---------- Filter chips ----------

  function renderChips() {
    els.chips.replaceChildren();
    [K.ALL_TAG, ...K.TAGS].forEach((tag) => {
      const btn = el('button', 'chip', tag);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(tag === state.tag));
      btn.addEventListener('click', () => {
        state.tag = tag;
        renderChips();
        renderFeed();
      });
      els.chips.append(btn);
    });
  }

  // ---------- Feed ----------

  function renderFeed() {
    const ideas = K.filterIdeas(IDEAS, state.tag);
    els.feed.replaceChildren(...ideas.map(ideaItem));
    els.empty.hidden = ideas.length > 0;
  }

  function ideaItem(idea) {
    const isOfficial = Boolean(state.official && state.official.id === idea.id);
    const li = el('li');
    // A real <button> gives keyboard support and a large tap target.
    const btn = el('button', 'idea' + (isOfficial ? ' is-official' : ''));
    btn.type = 'button';
    btn.dataset.id = idea.id;

    const body = el('span', 'idea-body');
    const meta = el('span', 'idea-meta');
    meta.append(
      el('span', 'pill tag', idea.tag),
      el('span', 'pill size', K.GROUP_SIZES[idea.groupSize])
    );
    body.append(el('span', 'idea-title', idea.title), meta);

    btn.append(el('span', 'idea-emoji', idea.emoji), body);
    if (isOfficial) btn.append(el('span', 'badge', '✅ plan'));
    li.append(btn);
    return li;
  }

  // ---------- Info sheet ----------

  let infoIdea = null;

  function openInfo(idea) {
    if (!idea) return;
    infoIdea = idea;
    $('info-emoji').textContent = idea.emoji;
    $('info-title').textContent = idea.title;
    setPill($('info-tag'), 'tag', idea.tag);
    setPill($('info-size'), 'size', K.GROUP_SIZES[idea.groupSize]);
    $('info-desc').textContent = idea.description;

    const isOfficial = Boolean(state.official && state.official.id === idea.id);
    const btn = $('info-official');
    btn.textContent = isOfficial ? 'Already the plan ✅' : 'Make it official 🔒';
    btn.disabled = isOfficial;

    els.info.showModal();
  }

  function setPill(node, kind, text) {
    node.className = `pill ${kind}`;
    node.textContent = text;
    if (kind === 'tag') node.dataset.tag = text;
    else delete node.dataset.tag;
  }

  $('info-official').addEventListener('click', () => {
    const idea = infoIdea;
    els.info.close();
    makeOfficial(idea);
  });
  $('info-close').addEventListener('click', () => els.info.close());
  // Close on a tap outside the sheet (the backdrop area of the dialog element).
  els.info.addEventListener('click', (e) => {
    if (e.target === els.info) els.info.close();
  });

  // ---------- Toast ----------

  let toastTimer = null;

  // Shows a short message. Pass `onUndo` to add an Undo button.
  function showToast(message, onUndo) {
    els.toast.replaceChildren(el('span', 'toast-text', message));
    if (onUndo) {
      const undo = el('button', 'toast-undo', 'Undo');
      undo.type = 'button';
      undo.addEventListener('click', () => {
        hideToast();
        onUndo();
      });
      els.toast.append(undo);
    }
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, TOAST_MS);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    els.toast.hidden = true;
  }

  // ---------- Tap handling ----------

  const taps = K.createTapHandler({
    delayMs: DOUBLE_TAP_MS,
    onSingle: (id) => openInfo(K.findIdea(IDEAS, id)),
    onDouble: (id) => makeOfficial(K.findIdea(IDEAS, id)),
  });

  els.feed.addEventListener('click', (e) => {
    const btn = e.target.closest('.idea');
    if (btn) taps.tap(btn.dataset.id);
  });

  // ---------- Start ----------

  renderChips();
  renderPlan();
  renderFeed();
})();

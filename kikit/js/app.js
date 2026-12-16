// Browser wiring: tabs, feed, plan banner, saved list, profile, info sheet and toast.
// Logic lives in the other modules; this file connects them to the DOM.
(function () {
  const K = window.KIKIT;
  const IDEAS = K.IDEAS;
  const DOUBLE_TAP_MS = 300; // how long to wait to tell a single tap from a double
  const TOAST_MS = 3500;
  const VIEWS = ['feed', 'saved', 'profile'];

  const officialStore = K.createOfficialStore(window.localStorage, IDEAS);
  const savedStore = K.createSavedStore(window.localStorage, IDEAS);
  const profileStore = K.createProfileStore(window.localStorage);

  const state = {
    tag: K.ALL_TAG,
    official: officialStore.get(),
    saved: savedStore.list(),
    profile: profileStore.get(),
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    chips: $('chips'),
    plan: $('plan'),
    feed: $('feed'),
    empty: $('empty'),
    savedList: $('saved-list'),
    savedEmpty: $('saved-empty'),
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

  const isOfficial = (idea) => Boolean(state.official && state.official.id === idea.id);
  const isSaved = (idea) => state.saved.some((saved) => saved.id === idea.id);

  // Re-reads storage-backed state and redraws everything that depends on it.
  function refreshSaved() {
    state.saved = savedStore.list();
  }

  function renderAll() {
    renderTagline();
    renderPlan();
    renderFeed();
    renderSaved();
    renderTabCounts();
    renderProfileStats();
  }

  // ---------- Tabs ----------

  function showView(name) {
    VIEWS.forEach((view) => {
      $(`view-${view}`).hidden = view !== name;
    });
    document.querySelectorAll('.tab').forEach((tab) => {
      const active = tab.dataset.view === name;
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (name === 'profile') $('profile-name').value = state.profile.name;
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => showView(tab.dataset.view));
  });

  function renderTabCounts() {
    $('saved-count').textContent = state.saved.length ? `Saved (${state.saved.length})` : 'Saved';
  }

  function renderTagline() {
    $('tagline').textContent = state.profile.name
      ? `hey ${state.profile.name} 👋 what are we doing??`
      : 'what are we doing?? pick a vibe 👇';
  }

  // ---------- Official plan ----------

  // Sets the official plan (or clears it with null) and redraws.
  function applyOfficial(idea) {
    if (idea) officialStore.set(idea);
    else officialStore.clear();
    state.official = idea;
    renderAll();
  }

  function makeOfficial(idea) {
    if (!idea) return;
    if (isOfficial(idea)) {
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

  // ---------- Saved list ----------

  function toggleSaved(idea) {
    if (isSaved(idea)) {
      savedStore.remove(idea.id);
      refreshSaved();
      renderAll();
      showToast(`Removed ${idea.title}`);
    } else {
      savedStore.add(idea.id);
      refreshSaved();
      renderAll();
      showToast(`🔖 Saved: ${idea.title}`);
    }
    refreshSheetButtons();
  }

  function clearSaved() {
    const prev = savedStore.ids();
    if (!prev.length) {
      showToast('Nothing to clear yet');
      return;
    }
    savedStore.clear();
    refreshSaved();
    renderAll();
    showToast('Saved list cleared 🧹', () => {
      savedStore.setIds(prev);
      refreshSaved();
      renderAll();
      showToast('Saved list restored 🙌');
    });
  }

  function renderSaved() {
    els.savedList.replaceChildren(...state.saved.map(ideaItem));
    els.savedEmpty.hidden = state.saved.length > 0;
  }

  function renderProfileStats() {
    $('stat-plan').textContent = state.official
      ? `🏆 Plan: ${state.official.emoji} ${state.official.title}`
      : '🏆 No plan yet';
    $('stat-saved').textContent = `🔖 Saved: ${state.saved.length}`;
  }

  $('clear-saved').addEventListener('click', clearSaved);

  // ---------- Profile ----------

  $('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    profileStore.set({ name: $('profile-name').value });
    state.profile = profileStore.get();
    $('profile-name').value = state.profile.name;
    renderAll();
    showToast(state.profile.name ? `Hey ${state.profile.name} 👋` : 'Name cleared');
  });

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

  // Used by both the feed and the saved list.
  function ideaItem(idea) {
    const li = el('li');
    // A real <button> gives keyboard support and a large tap target.
    const btn = el('button', 'idea' + (isOfficial(idea) ? ' is-official' : ''));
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
    if (isOfficial(idea)) btn.append(el('span', 'badge', '✅ plan'));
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
    refreshSheetButtons();
    els.info.showModal();
  }

  // Updates the sheet's two buttons to match the idea's current state.
  function refreshSheetButtons() {
    if (!infoIdea) return;
    const official = $('info-official');
    official.textContent = isOfficial(infoIdea) ? 'Already the plan ✅' : 'Make it official 🔒';
    official.disabled = isOfficial(infoIdea);

    const save = $('info-save');
    save.textContent = isSaved(infoIdea) ? 'Remove from saved ✕' : 'Save for later 🔖';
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
  $('info-save').addEventListener('click', () => {
    if (infoIdea) toggleSaved(infoIdea);
  });
  $('info-close').addEventListener('click', () => els.info.close());
  // Close on a tap on the backdrop (clicks on the dialog itself, outside the content).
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

  // ---------- Tap handling (feed and saved list) ----------

  const taps = K.createTapHandler({
    delayMs: DOUBLE_TAP_MS,
    onSingle: (id) => openInfo(K.findIdea(IDEAS, id)),
    onDouble: (id) => makeOfficial(K.findIdea(IDEAS, id)),
  });

  document.querySelector('main').addEventListener('click', (e) => {
    const btn = e.target.closest('.idea');
    if (btn) taps.tap(btn.dataset.id);
  });

  // ---------- Start ----------

  renderChips();
  renderAll();
  showView('feed');
})();

'use strict';

(function () {
  const api = window.HivePublic;
  if (!api?.requestJSON) return;
  var form = document.getElementById('hello-form');
  var topic = form.elements.topic, message = form.elements.message;
  var status = form.querySelector('.hello-status'), button = form.querySelector('button[type="submit"]');
  var pendingLetter;
  function updateMessage() {
    var feedback = topic.value === 'feedback';
    document.getElementById('hello-feedback').hidden = !feedback;
    if (feedback) message.setAttribute('aria-describedby', 'hello-feedback');
    else message.removeAttribute('aria-describedby');
    message.required = feedback || topic.value === 'cause' || topic.value === 'question';
    document.getElementById('hello-optional').hidden = message.required;
  }
  topic.addEventListener('change', updateMessage);
  updateMessage();
  document.getElementById('suggest-cause').addEventListener('click', function () {
    if (!button.disabled && !message.value.trim()) {
      topic.value = 'cause';
      updateMessage();
    }
  });
  function showFeedback() {
    if (location.hash !== '#feedback' || button.disabled) return;
    topic.value = 'feedback';
    updateMessage();
  }
  document.querySelector('a[href="#feedback"]').addEventListener('click', function () {
    if (button.disabled) return;
    topic.value = 'feedback';
    updateMessage();
  });
  addEventListener('hashchange', showFeedback);
  showFeedback();
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    if (!form.elements.name.value.trim()) {
      status.textContent = 'Please add your name.';
      form.elements.name.focus();
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.elements.email.value.trim())) {
      status.textContent = 'Please check your email address.';
      form.elements.email.focus();
      return;
    }
    if (message.required && !message.value.trim()) {
      status.textContent = 'Please add a message.';
      message.focus();
      return;
    }
    var data = Object.fromEntries(new FormData(form).entries());
    var snapshot = JSON.stringify(data);
    if (!pendingLetter || pendingLetter.snapshot !== snapshot) {
      pendingLetter = { snapshot: snapshot, id: api.newOperationId() };
    }
    data.operationId = pendingLetter.id;
    var fields = form.querySelectorAll('input, select, textarea, button');
    fields.forEach(function (el) { el.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending\u2026';
    try {
      const { ok, status: code, body } = await api.requestJSON('/api/hello', data);
      if (code === 429) {
        status.textContent = 'Please wait a few minutes before trying again. Your message is still here.';
        return;
      }
      if (code === 400 && body?.error === 'cause_details_required') {
        status.textContent = 'Please tell us which local cause or organization you’re suggesting.';
        return;
      }
      if (!ok || !body?.ok) {
        if (body?.mailAccepted) {
          status.textContent = 'We received your email. Try again to finish saving the feedback card.';
          return;
        }
        throw new Error('not sent');
      }
      pendingLetter = null;
      form.reset(); updateMessage();
      status.textContent = 'Thanks \u2014 your message was sent.';
    } catch (_) {
      status.textContent = 'We couldn’t confirm delivery. Your message is here to retry.';
    } finally {
      form.removeAttribute('aria-busy');
      fields.forEach(function (el) { el.disabled = false; });
    }
  });
  form.hidden = false;
  document.getElementById('hello-fallback').hidden = true;
})();

// One Studio source. Only load while the reader is open and keep the same
// DOM on an unchanged response so a screen reader doesn't repeat the text.
(function () {
  const details = document.getElementById('ethos-details');
  const ethosText = document.getElementById('ethostext');
  let loading = false, current = '', timer;

  function renderEthos(entries) {
    const fragment = document.createDocumentFragment();
    for (const { title, lines } of entries) {
      if (typeof title !== 'string' || !title.trim() || !Array.isArray(lines) || !lines.length) throw new Error('Incomplete text');
      const item = document.createElement('div');
      item.className = 'ethos-item';
      const rule = document.createElement('h3');
      rule.className = 'ethos-rule';
      rule.textContent = title;
      item.appendChild(rule);
      for (const line of lines) {
        if (typeof line !== 'string' || !line.trim()) throw new Error('Incomplete text');
        const detail = document.createElement('p');
        detail.className = line.startsWith('Reference:') ? 'ethos-footnote' : 'ethos-detail';
        detail.textContent = line;
        item.appendChild(detail);
      }
      fragment.appendChild(item);
    }
    ethosText.replaceChildren(fragment);
  }

  async function loadEthos() {
    if (loading || !details.open || document.hidden || !window.HivePublic?.requestJSON) return;
    loading = true;
    if (!current) ethosText.textContent = 'Opening the Studio Ethos…';
    try {
      const { ok, body } = await window.HivePublic.requestJSON('https://savedyouaseatstudios.com/api/ethos');
      if (!ok || !Array.isArray(body?.entries) || !body.entries.length) throw new Error('Unavailable');
      const revision = JSON.stringify(body.entries);
      if (revision !== current) renderEthos(body.entries);
      current = revision;
    } catch {
      current = '';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn';
      retry.textContent = 'Try again';
      retry.addEventListener('click', loadEthos);
      const note = document.createElement('p');
      note.textContent = 'The Studio Ethos couldn’t load. Check your connection and try again.';
      ethosText.replaceChildren(note, retry);
    } finally {
      loading = false;
    }
  }
  function onReaderChange() {
    clearInterval(timer);
    if (!details.open || document.hidden) return;
    loadEthos();
    timer = setInterval(loadEthos, 60000);
  }
  details.addEventListener('toggle', onReaderChange);
  document.addEventListener('visibilitychange', onReaderChange);
  window.addEventListener('pageshow', event => { if (event.persisted) onReaderChange(); });
  function openFromLink() {
    if (location.hash === '#ethos') details.open = true;
  }
  addEventListener('hashchange', openFromLink);
  document.querySelectorAll('a[href="#ethos"]').forEach(link => {
    link.addEventListener('click', event => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) details.open = true;
    });
  });
  if (details.open) onReaderChange();
  openFromLink();
})();

// Both branches stay in the DOM so switching preserves email drafts and retry IDs.
(function () {
  const guide = document.getElementById('hives');
  const chapters = guide.querySelectorAll('article');
  const links = guide.querySelectorAll('.picker a');
  const destinations = new Map([['#legacy-h', 'legacy'], ['#tech-h', 'tech'], ['#hives', 'both']]);
  const sheets = new Map(['letter', 'wins-2026'].map(id => ['#' + id, document.getElementById(id)]));
  const seal = document.querySelector('.wax');
  const modal = typeof sheets.get('#letter').showModal === 'function';
  let returnLink;

  // A normal fragment link still opens a readable, in-flow letter without JS.
  if (modal) {
    for (const [hash, sheet] of sheets) {
      sheet.dataset.modal = '';
      document.querySelectorAll('a[href="' + hash + '"]').forEach(link => link.setAttribute('aria-haspopup', 'dialog'));
      const dismiss = () => {
        if (history.state?.hiveLetter) history.back();
        else {
          history.replaceState(null, '', location.pathname + location.search);
          sheet.close();
          seal.focus();
        }
      };
      sheet.querySelector('.close-letter').addEventListener('click', event => {
        event.preventDefault();
        dismiss();
      });
      sheet.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
      sheet.addEventListener('click', event => {
        if (event.target === sheet) dismiss();
      });
    }
  }

  function choose(hash, focus) {
    const next = modal && sheets.get(hash);
    const previous = [...sheets.values()].find(sheet => sheet.open);
    if (previous && previous !== next) previous.close();
    if (next) {
      if (!next.open) next.showModal();
      next.querySelector('div').scrollTop = 0;
      return;
    }
    if (previous && !focus && returnLink) {
      returnLink.focus({ preventScroll: true });
      returnLink = null;
      return;
    }
    returnLink = null;
    if (hash && !destinations.has(hash)) return;
    const view = destinations.get(hash) || 'both';
    guide.dataset.view = view;
    for (const chapter of chapters) chapter.hidden = view !== 'both' && !chapter.classList.contains(view);
    for (const link of links) {
      if (destinations.get(link.hash) === view) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    if (destinations.has(hash)) {
      if (focus) document.getElementById(view === 'both' ? 'hives-h' : hash.slice(1)).focus({ preventScroll: true });
      guide.scrollIntoView({ block: 'start' });
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const openLetter = modal && sheets.has(link.hash);
    if (!destinations.has(link.hash) && !openLetter) return;
    event.preventDefault();
    if (location.hash !== link.hash) {
      // Turning the page stays one history step away from the original opener.
      if (link.closest('dialog')) history.replaceState(openLetter ? history.state : null, '', link.hash);
      else {
        if (openLetter) returnLink = link;
        history.pushState(openLetter ? { hiveLetter: true } : null, '', link.hash);
      }
    }
    choose(link.hash, true);
  });
  addEventListener('hashchange', () => choose(location.hash, false));
  choose(location.hash, false);
  addEventListener('load', () => {
    if (destinations.has(location.hash)) guide.scrollIntoView({ block:'start' });
  }, { once:true });

  const paper = document.querySelector('.envelope');
  function showFallback() {
    paper.closest('.hero').classList.toggle('no-art', !paper.naturalWidth);
  }
  paper.addEventListener('load', showFallback);
  paper.addEventListener('error', showFallback);
  if (paper.complete) showFallback();
})();

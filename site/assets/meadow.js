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
    message.required = feedback || topic.value === 'wish' || topic.value === 'question';
    document.getElementById('hello-optional').hidden = message.required;
  }
  topic.addEventListener('change', updateMessage);
  updateMessage();
  document.getElementById('suggest-cause').addEventListener('click', function () {
    if (!button.disabled && !message.value.trim()) {
      topic.value = 'wish';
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

// Read only the existing public text, on demand. There is no second copy of the rules.
(function () {
  const details = document.getElementById('ethos-details');
  const ethosText = document.getElementById('ethostext');
  let loading = false, loaded = false;

  function unmark(line) {
    return line.replace(/^\*\*/, '').replace(/\*\*$/, '').replace(/^\*/, '').replace(/\*$/, '').replace(/\*/g, '');
  }

  function renderEthos(content) {
    var lines = content.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    ethosText.textContent = '';
    var currentCard = null;
    lines.forEach(function (line) {
      if (line === '---' || line.indexOf('This page is the creed.') === 0 || line.indexOf('This page is the ethos.') === 0) return;
      if (line.indexOf('Some of this comes from') === 0) {
        currentCard = null;
        var fn = document.createElement('p');
        fn.className = 'ethos-footnote';
        fn.textContent = unmark(line);
        ethosText.appendChild(fn);
      } else if (/^\*\*.*\*\*$/.test(line)) {
        currentCard = document.createElement('div');
        currentCard.className = 'ethos-item';
        var rule = document.createElement('p');
        rule.className = 'ethos-rule';
        rule.textContent = unmark(line);
        currentCard.appendChild(rule);
        ethosText.appendChild(currentCard);
      } else if (/^\*.*\*$/.test(line)) {
        currentCard = null;
        var stamp = document.createElement('p');
        stamp.className = 'ethos-stamp';
        stamp.textContent = unmark(line);
        ethosText.appendChild(stamp);
      } else {
        var detail = document.createElement('p');
        detail.className = 'ethos-detail';
        detail.textContent = unmark(line);
        if (currentCard) currentCard.appendChild(detail);
        else ethosText.appendChild(detail);
      }
    });
    ethosText.classList.remove('loading');
  }
  async function loadEthos() {
    if (loaded || loading || !details.open) return;
    loading = true;
    ethosText.textContent = 'Opening the Ethos…';
    try {
      const { ok, body: result } = await window.HivePublic.requestJSON('/api/creed');
      if (!ok) throw new Error('Unavailable');
      if (!result?.creed?.content?.trim()) throw new Error('Empty response');
      renderEthos(result.creed.content);
      loaded = true;
    } catch {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn';
      retry.textContent = 'Try again';
      retry.addEventListener('click', loadEthos);
      const note = document.createElement('p');
      note.textContent = 'The Ethos couldn’t load. Check your connection and try again.';
      ethosText.replaceChildren(note, retry);
    } finally {
      loading = false;
    }
  }
  details.addEventListener('toggle', loadEthos);
  function openFromLink() {
    if (location.hash === '#ethos') details.open = true;
  }
  addEventListener('hashchange', openFromLink);
  document.querySelectorAll('a[href="#ethos"]').forEach(link => {
    link.addEventListener('click', event => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) details.open = true;
    });
  });
  openFromLink();
  if (details.open) loadEthos();
})();

// Native links and both forms remain in the document. Choosing a room changes
// only the guide, preserving unfinished entries and each form's retry key.
(function () {
  const guide = document.getElementById('hives');
  const chapters = guide.querySelectorAll('article');
  const links = guide.querySelectorAll('.picker a');
  const destinations = new Map([['#legacy-h', 'legacy'], ['#tech-h', 'tech'], ['#hives', 'both']]);

  // Start just the intended room when someone approaches a door. Data
  // savers keep the native lazy load until the room is actually visible.
  if (!navigator.connection?.saveData) {
    for (const link of document.querySelectorAll('a[href="#legacy-h"], a[href="#tech-h"]')) {
      const room = guide.querySelector('.' + destinations.get(link.hash) + ' .inside');
      const prepare = () => { room.loading = 'eager'; };
      link.addEventListener('pointerenter', prepare, { once: true });
      link.addEventListener('focus', prepare, { once: true });
    }
  }

  function choose(hash, focus) {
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
    if (destinations.has(link.hash)) {
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      choose(link.hash, true);
    }
  });
  addEventListener('hashchange', () => {
    if (!location.hash || destinations.has(location.hash)) choose(location.hash, false);
  });
  if (destinations.has(location.hash)) {
    choose(location.hash, false);
    addEventListener('load', () => {
      if (destinations.has(location.hash)) guide.scrollIntoView({ block:'start' });
    }, { once:true });
  }
})();

// The labels and forms work even if a visitor can't load the paintings.
(function () {
  const meadow = document.querySelector('.meadow');
  const picture = meadow.querySelector('.landscape');
  function reflectImage() {
    meadow.parentElement.classList.toggle('without-scene', !picture.naturalWidth);
  }
  picture.addEventListener('load', reflectImage);
  picture.addEventListener('error', reflectImage);
  if (picture.complete) reflectImage();
  for (const img of document.querySelectorAll('.cover img')) {
    function useFallback() {
      img.classList.add('missing');
      if (img.classList.contains('inside')) {
        img.parentElement.classList.add('use-comb');
      }
    }
    img.addEventListener('error', useFallback);
    if (img.complete && !img.naturalWidth) useFallback();
  }
})();

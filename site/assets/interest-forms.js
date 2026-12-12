/* Both choices can share one address. Each submission has its own retry key. */
(function () {
  'use strict';
  const api = window.HivePublic;
  if (!api?.requestJSON) return;
  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const both = document.getElementById('invitation');
  if (both) both.hidden = false;
  document.querySelectorAll('[data-hive-interest]').forEach(function (form) {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[role="status"]');
    const hive = form.getAttribute('data-hive-interest');
    const terms = document.getElementById(hive + '-terms');
    const prefilled = input.readOnly;
    let pending;

    function finish(message) {
      terms.hidden = input.hidden = button.hidden = form.querySelector('label').hidden = true;
      if (both) both.hidden = true;
      status.textContent = message;
    }

    function checkDeadline() {
      if (button.hidden || button.disabled || !api.interestClosed(hive)) return;
      finish(api.legacyClosedMessage);
    }
    if (!hive || hive === 'default') {
      // Stay correct when the page spans midnight, including sleeping tabs and Back.
      const schedule = () => {
        checkDeadline();
        const remaining = api.legacyCloseAt - Date.now();
        if (!button.hidden && remaining > 0) setTimeout(schedule, Math.min(remaining, 2147483647));
      };
      schedule();
      window.addEventListener('pageshow', checkDeadline);
      document.addEventListener('visibilitychange', checkDeadline);
    }

    input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      status.textContent = '';
    });
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      checkDeadline();
      if (button.disabled || button.hidden) return;
      const email = input.value.trim().toLowerCase();
      if (!emailPattern.test(email) || email.length > 254) {
        input.setAttribute('aria-invalid', 'true');
        status.textContent = 'That email looks off. Check it and try again.';
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      if (email !== pending?.email) {
        pending = { hive, email, operationId: api.newOperationId() };
        if (form.getAttribute('data-source') === 'newsletter') {
          pending.source = 'newsletter';
          pending.name = form.getAttribute('data-name') || '';
        }
      }
      button.disabled = true;
      input.readOnly = true;
      form.setAttribute('aria-busy', 'true');
      status.textContent = 'Sending your interest…';
      try {
        const response = await api.requestJSON('/api/interested', pending);
        if (response.body?.code === 'legacy_closed') {
          finish(api.legacyClosedMessage);
          return;
        }
        if (!response.ok || !response.body?.ok) throw new Error('Unconfirmed');
        finish(api.confirmationFor(hive));
      } catch {
        status.textContent = 'We couldn’t confirm your interest. Your email is still here. Please try again.';
      } finally {
        input.readOnly = prefilled;
        button.disabled = false;
        form.removeAttribute('aria-busy');
        checkDeadline();
      }
    });
    form.hidden = false;
  });
  document.getElementById('interest-fallback').hidden = true;
})();

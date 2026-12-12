/* Each public branch uses its own waiting list and retry key. */
(function () {
  'use strict';
  const api = window.HivePublic;
  if (!api?.requestJSON) return;
  const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  document.querySelectorAll('[data-hive-interest]').forEach(function (form) {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('[role="status"]');
    const hive = form.getAttribute('data-hive-interest');
    let pending;

    input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      status.textContent = '';
    });
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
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
      }
      button.disabled = true;
      input.readOnly = true;
      form.setAttribute('aria-busy', 'true');
      status.textContent = 'Sending your interest…';
      try {
        const response = await api.requestJSON('/api/interested', pending);
        if (!response.ok || !response.body?.ok) throw new Error('Unconfirmed');
        input.hidden = true;
        form.querySelector('label').hidden = true;
        button.hidden = true;
        status.textContent = api.confirmationFor(hive);
      } catch {
        status.textContent = 'We couldn’t confirm your interest. Your email is still here. Please try again.';
      } finally {
        input.readOnly = false;
        button.disabled = false;
        form.removeAttribute('aria-busy');
      }
    });
    form.hidden = false;
  });
  document.getElementById('interest-fallback').hidden = true;
})();

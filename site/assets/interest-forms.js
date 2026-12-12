/* Homepage forms use the same waiting list and acknowledgment as newsletter links. */
(function () {
  'use strict';
  var emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  document.querySelectorAll('[data-hive-interest]').forEach(function (form) {
    var input = form.querySelector('input[type="email"]');
    var button = form.querySelector('button[type="submit"]');
    var status = form.querySelector('[role="status"]');
    var hive = form.getAttribute('data-hive-interest');
    var operationId, lastEmail;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (button.disabled) return;
      var email = input.value.trim();
      if (!emailPattern.test(email) || email.length > 254) {
        input.setAttribute('aria-invalid', 'true');
        status.textContent = 'That email looks off. Check it and try again.';
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      if (email.toLowerCase() !== lastEmail) {
        lastEmail = email.toLowerCase();
        operationId = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : undefined;
      }
      button.disabled = true;
      status.textContent = 'Sending your interest…';
      fetch('/api/interested', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hive: hive, email: email, operationId: operationId })
      })
        .then(function (response) { return response.json(); })
        .then(function (result) {
          if (!result || !result.ok) throw new Error('Request was not saved');
          input.hidden = true;
          form.querySelector('label').hidden = true;
          button.hidden = true;
          status.textContent = result.message || window.HivePublic.confirmationFor(hive);
        })
        .catch(function () {
          button.disabled = false;
          status.textContent = 'That did not go through. Your email is still here. Please try again.';
        });
    });
  });
})();

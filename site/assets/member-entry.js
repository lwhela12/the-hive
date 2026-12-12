'use strict';

(function () {
  const header = document.querySelector('.topbar');
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--clearance', header.offsetHeight + 'px');
    }).observe(header);
  }
  const menu = header.querySelector('.mobile-nav');
  const opener = menu.querySelector('summary');
  document.addEventListener('click', event => {
    if (event.target.closest('a[href]') || !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') { menu.open = false; opener.focus(); }
  });
  document.addEventListener('focusin', event => { if (menu.open && !menu.contains(event.target)) menu.open = false; });

  const login = header.querySelector('.login');
  const caption = login.querySelector('span');
  const idle = caption.textContent;
  let reset;
  function ready() {
    clearTimeout(reset);
    login.removeAttribute('aria-busy');
    caption.textContent = idle;
  }
  login.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
    if (login.hasAttribute('aria-busy')) { event.preventDefault(); return; }
    login.setAttribute('aria-busy', 'true');
    caption.textContent = 'Opening…';
    reset = setTimeout(ready, 12000);
  });
  addEventListener('pageshow', ready);
})();

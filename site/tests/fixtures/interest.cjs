// Run the same scripts served to both interest forms with a synthetic clock and HTTP transport.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const read = file => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');

const before = Date.parse('2026-12-31T23:59:59.999-08:00');
const after = before + 1;

function clock(time) {
  return class extends Date { static now() { return time.now; } };
}

function loadHandler(fetch, time = { now: before }) {
  const context = vm.createContext({
    signupLimit: require("../../lib/signup-limit.js"), Date: clock(time), AbortSignal, fetch, metric: () => {},
    process: { env: { SUPABASE_URL: 'https://offline.invalid', SUPABASE_ANON_KEY: 'offline-fixture' } },
  });
  vm.runInContext(read('assets/public-hives.js'), context);
  const handler = vm.runInContext(
    read('api/interested.js').replace(/^import .*;$/gm, '')
      .replace('export default async function handler', 'async function handler') + '\nhandler;',
    Object.assign(context, { interest: context.HivePublic })
  );
  return async (method, query, body, headers = {}) => {
    const response = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      status(code) { this.statusCode = code; return this; },
      send(body) { this.body = body; return this; },
      json(body) { this.body = body; return this; },
    };
    await handler({ method, query, body, headers }, response);
    return response;
  };
}

function fakeElement() {
  const attributes = new Map();
  const handlers = {};
  return {
    attributes, handlers, disabled: false, hidden: false, readOnly: false, value: '',
    addEventListener(type, handler) { handlers[type] = handler; },
    getAttribute: key => attributes.get(key),
    setAttribute: (key, value) => attributes.set(key, value),
    removeAttribute: key => attributes.delete(key),
    focus() { this.focused = true; }
  };
}

function createForms(fetch, html = read('index.html'), time = { now: before }) {
  const all = [...html.matchAll(/<form [^>]*data-hive-interest="([^"]*)"[^>]*>[\s\S]*?<\/form>/g)].map(([markup, key]) => {
    const form = fakeElement();
    const input = fakeElement(), button = fakeElement(), status = fakeElement(), label = fakeElement();
    form.setAttribute('data-hive-interest', key);
    for (const attr of ['data-name', 'data-source']) {
      const match = markup.match(new RegExp(attr + '="([^"]*)"'));
      if (match) form.setAttribute(attr, match[1]);
    }
    input.value = markup.match(/<input [^>]*value="([^"]*)"/)?.[1] || '';
    input.readOnly = /<input [^>]* readonly/.test(markup);
    form.querySelector = selector => ({
      'input[type="email"]': input, 'button[type="submit"]': button, '[role="status"]': status, label
    })[selector];
    const submit = () => form.handlers.submit({ preventDefault() {} });
    return { form, input, button, status, submit };
  });
  const events = {};
  const on = (name, fn) => { events[name] = fn; };
  const context = vm.createContext({
    crypto: { getRandomValues: bytes => webcrypto.getRandomValues(bytes) },
    fetch, AbortController, Date: clock(time), addEventListener: on,
    setTimeout(fn, delay) { if (delay !== 25000) events.timer = fn; },
    clearTimeout() {},
    document: {
      addEventListener: on,
      querySelectorAll: () => all.map(item => item.form),
      getElementById: id => id === 'invitation' && all.length === 1 ? null : fakeElement()
    }
  });
  context.window = context;
  for (const [, script] of html.matchAll(/<script src="\/(assets\/(?:public-hives|interest-forms)\.js)/g)) {
    vm.runInContext(read(script), context);
  }
  return Object.assign(all, { events });
}

module.exports = { loadHandler, createForms, before, after };

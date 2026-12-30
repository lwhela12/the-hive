// The one public form on the-hive.app. Nat, 7 Sep 2026: every public site
// gets the same short form — name, email, "How can we help?", message, Send —
// and the pick lands in the studio inbox as "<Topic> — HIVE".
//
// Sends through Resend, using RESEND_API_KEY on the hive-public Vercel project.
// The from-address must be on the-hive.app itself. send.the-hive.app carries
// the SPF and MX records Resend uses for the return path, but it is not a
// verified sending domain.

import { metric } from '@vercel/functions';
import { randomUUID } from 'node:crypto';

const PRODUCT = 'HIVE';
const FROM = 'HIVE <hello@the-hive.app>';
const TO = ['savedyouaseatstudios@gmail.com'];
const CC = ['natwalstead@gmail.com'];
// The bot trap. Never "company" — Chrome fills that from a saved address and
// real people tripped it (Nat, 2026-08-03, first thing she tested).
const HONEYPOT = 'hive-jar';
const LOGO = 'https://the-hive.app/assets/hive-logo-email.png';

// A suggested cause goes to the Studio inbox only. It is never posted to a member board.
const TOPICS = {
  feedback: { subject: 'Site feedback',label: 'Site feedback',                     needsMessage: true },
  cause:    { subject: 'HIVE Help', label: 'A local cause for HIVE Help',         needsMessage: true },
  question: { subject: 'Question', label: 'A question',                        needsMessage: true },
  hello:    { subject: 'Hello',    label: 'Just saying hello',                 needsMessage: false },
};

// A cause suggestion should not be a generic request for marketing mail.
const GENERIC_CAUSE_SIGNUP = /^(?:(?:hello|hi)[!.]?\s+)?(?:please add me (?:for|to receive) news (?:about|on) special offers|please send me news and updates by email)[!.]?(?:\s+thank you[!.]?)?(?:\s+please send me news and updates by email[!.]?)?$/i;

// Mirrors Studio src/lib/site-feedback-screen.ts before local delivery.
// Match the confirmed form campaigns as templates. Pricing questions that
// include event or service details should still get through.
const callbackPitch = /^(?:(?:hey there|hi team)[,!.]? )?you're reading this because i just filled in your contact form[.!]? if i were a (?:real )?customer\b/;
const priceTemplate = /^salam[,!.]? qiymətinizi bilmək istədim[.?!]*$/;
const marketingSignup = /^(?:(?:hello|hi)[!.]? )?(?:please add me (?:for|to receive) news (?:about|on) special offers|please send me news and updates by email)[!.]?(?: thank you[!.]?)?(?: please send me news and updates by email[!.]?)?$/;

// A link, a mention of SEO, or a question about the website by itself is
// ordinary feedback. Require all three signals for a new sales pitch.
const offer = /\b(?:we (?:offer|provide|specialize in)|i (?:offer|can (?:help you )?(?:rank|boost|increase))|our (?:seo|link building) (?:agency|services) (?:can|will|specializes? in|offers?|provides?|guarantees?))\b/;
const service = /\b(?:seo services|link building|dofollow backlinks?|high[- ]quality backlinks?|first page of google|guest post placements?)\b/;
const salesLink = /\b(?:visit|check out|order (?:at|here)|learn more at|sign up at)\b.{0,40}(?:https?:\/\/|www\.)/;
const contactPitch = /\b(?:(?:contact|message|reach) (?:me|us) (?:on|via) (?:telegram|whatsapp)|(?:send|share) (?:you )?(?:our |my )?(?:price list|packages|rates))\b/;

// HIVE and Density wrap submissions in a category and optional context.
const appCategory = /^\[(?:something is broken|an idea|this confused me|something they love|something is confusing|i have an idea|i like something)\]\s*(?:\([^)\n]{1,120}\)\s*)?/;
const appDetails = /\r?\n(?:where:|platform:|attachments:|\(screenshot attached in email\))[\s\S]*$/;

function normalizedFeedback(message) {
  const normalized = message.normalize('NFKC')
    .replace(/[\u200b-\u200d\u2060\ufeff]/gu, '')
    .trim().toLowerCase().replace(/i\u0307/g, 'i').replace(/[’‘]/g, "'");
  const body = appCategory.test(normalized)
    ? normalized.replace(appCategory, '').replace(appDetails, '')
    : normalized;
  return body.replace(/\s+/g, ' ').trim();
}

function isSiteFeedbackSpam(message) {
  const text = normalizedFeedback(message);
  return /^why choose accstores over random sellers in groups and comment threads\? you get human support/.test(text) || callbackPitch.test(text) || priceTemplate.test(text) || marketingSignup.test(text)
    || (offer.test(text) && service.test(text) && (salesLink.test(text) || contactPitch.test(text)));
}

// Hold only whole templates. A short question or a sender's identity is never a signal.
function needsContactReview(message) {
  const text = normalizedFeedback(message);
  return /^(?:hi there[!,.]? )?i'd like to hear more about your newsletter[.!]? i am interested in your latest news[.!]*(?: thank you[.!]*)?$/.test(text)
    || /^i would like more information[.!]? please contact me by email\s*[-–—:]\s*legacy hive (?:&|and) tech hive[.!]*$/.test(text);
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A few tries per address, so one bored bot cannot fill the inbox. In memory,
// per warm instance; it resets whenever the instance does.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map();
function overLimit(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) { hits.set(ip, recent); return true; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }

  // A bot filled the hidden field. Look successful and drop it.
  if (body[HONEYPOT]) return res.status(200).json({ ok: true });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (overLimit(ip)) return res.status(429).json({ error: 'That is a few tries in a row. Please come back shortly.' });

  const name = String(body.name || '').trim().slice(0, 200);
  const email = String(body.email || '').trim();
  const message = String(body.message || '').trim();
  const topicKey = String(body.topic || '');
  const topic = Object.hasOwn(TOPICS, topicKey) ? TOPICS[topicKey] : undefined;

  if (!topic) return res.status(400).json({ error: 'Pick what this is about.' });
  if (!name) return res.status(400).json({ error: 'Please add your name.' });
  if (!email || email.length > 254 || !EMAIL.test(email)) return res.status(400).json({ error: "That email doesn't look right." });
  if (topic.needsMessage && !message) return res.status(400).json({ error: 'Please add a line so we know what you mean.' });
  if (message.length > 5000) return res.status(400).json({ error: 'That message is a bit long. Trim it and try again.' });

  if (topicKey === 'cause' && GENERIC_CAUSE_SIGNUP.test(message.replace(/\s+/g, ' '))) {
    return res.status(400).json({ error: 'cause_details_required' });
  }

  if (isSiteFeedbackSpam(message)) return res.status(200).json({ ok: true });

  const key = process.env.RESEND_API_KEY;
  const operationId = 'hive-letter-' + (typeof body.operationId === 'string' && /^[a-zA-Z0-9_-]{12,80}$/.test(body.operationId)
    ? body.operationId : randomUUID());
  function record(outcome) {
    if (outcome !== 'success') console.error('[hive]', JSON.stringify({ route: '/api/hello', outcome, topic: topicKey }));
    try {
      metric('hive.contact.submitted', 1, { outcome, topic: topicKey });
    } catch {
      console.warn('[hive]', JSON.stringify({ route: '/api/hello', outcome: 'metrics_unavailable' }));
    }
  }
  if (needsContactReview(message)) {
    try {
      const response = await fetch('https://savedyouaseatstudios.com/api/studio/site-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://the-hive.app' },
        body: JSON.stringify({ reviewOnly: true, site: 'HIVE', topic: topicKey,
          senderName: name, senderEmail: email, message, operationId }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok || (await response.json())?.held !== true) throw new Error('No receipt');
      return res.status(200).json({ ok: true });
    } catch {
      record('review_unconfirmed');
      return res.status(503).json({ error: 'Please try again shortly.' });
    }
  }
  if (!key) {
    record('not_configured');
    return res.status(503).json({ error: 'not_configured' });
  }

  const subject = `${topic.subject} — ${PRODUCT}`;
  const text = `Name: ${name}\nEmail: ${email}\nTopic: ${topic.label}\nMessage: ${message || '(none)'}`;
  const row = (k, v) =>
    `<tr><td style="padding:6px 14px 6px 0;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f;vertical-align:top;white-space:nowrap">${k}</td>` +
    `<td style="padding:6px 0;font-size:15px;color:#313130;vertical-align:top">${v}</td></tr>`;
  const html = `
    <div style="background:#f6f4e5;padding:28px 16px;font-family:Lato,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#313130">
      <div style="max-width:560px;margin:0 auto;background:#fffdf5;border:1px solid rgba(189,147,72,.28);border-radius:18px;padding:28px 28px 24px">
        <img src="${LOGO}" width="64" height="64" alt="HIVE" style="display:block;width:64px;height:64px;border:0;margin:0 0 12px">
        <p style="margin:0 0 4px;font-family:'Libre Baskerville',Georgia,serif;font-weight:700;font-size:18px;letter-spacing:.06em;color:#313130">HIVE</p>
        <p style="margin:0 0 18px;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#bd9348">${esc(topic.subject)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
          ${row('Name', esc(name))}
          ${row('Email', `<a href="mailto:${esc(email)}" style="color:#8a6a2f">${esc(email)}</a>`)}
          ${row('Topic', esc(topic.label))}
          ${row('Message', message ? `<span style="white-space:pre-wrap">${esc(message)}</span>` : '<span style="color:#8e7a5e">No message.</span>')}
        </table>
        <p style="margin:20px 0 0;font-size:12px;color:#8e7a5e">Reply to this email to reach them. Sent from the-hive.app.</p>
      </div>
    </div>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': operationId },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ from: FROM, to: TO, cc: CC, reply_to: email, subject, text, html }),
    });
    const receipt = r.ok ? await r.json() : null;
    if (typeof receipt?.id !== 'string' || !receipt.id.trim()) {
      record('mail_unconfirmed');
      return res.status(502).json({ error: 'send_failed' });
    }
  } catch {
    record('mail_unconfirmed');
    return res.status(502).json({ error: 'send_failed' });
  }

  // Only the visitor's explicit feedback choice creates a Studio review card.
  // Contact details stay in the existing email. The form cannot pick a workspace.
  if (topicKey === 'feedback') {
    try {
      const response = await fetch('https://savedyouaseatstudios.com/api/studio/site-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://the-hive.app' },
        body: JSON.stringify({
          site: 'HIVE', planet: 'HIVE', pageUrl: 'https://the-hive.app/#hello',
          senderName: 'HIVE website visitor', message, operationId,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const card = response.ok ? await response.json() : null;
      if (card?.ok && card.ignored === true) return res.status(200).json({ ok: true });
      if (!card?.ok || !card.taskId || card.planet !== 'HIVE') throw new Error('Unconfirmed feedback receipt');
    } catch {
      record('card_unconfirmed');
      return res.status(503).json({ error: 'card_unconfirmed', mailAccepted: true });
    }
  }
  record('success');
  return res.status(200).json({ ok: true });
}

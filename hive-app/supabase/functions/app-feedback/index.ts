import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleCors, jsonResponse, errorResponse } from '../_shared/cors.ts';
import { verifySupabaseJwt, isAuthError } from '../_shared/auth.ts';
import { encode as encodeBase64 } from 'https://deno.land/std@0.168.0/encoding/base64.ts';
import {
  addFeedbackAttachmentBytes,
  FeedbackAttachmentValidationError,
  feedbackAttachmentsHtml,
  feedbackAttachmentStoragePath,
  validateFeedbackAttachmentList,
  type FeedbackAttachment as Attachment,
} from '../_shared/feedbackAttachments.ts';
import { hiveMark, hiveSealImg } from '../_shared/hiveMark.ts';

/**
 * App Feedback — keeps a recovery copy, then tells Nat by email.
 *
 * The screen posts here rather than writing to the table itself, and the table
 * has no insert policy, so this is the only way a row gets made. That is what
 * makes the email trustworthy: the name in the inbox is the name on the JWT, not
 * a name the caller typed. A member cannot file feedback as somebody else,
 * because they never touch the table.
 *
 * Order matters and is deliberate: STORE FIRST, then email. The stored row is
 * recovery plumbing, not a second support inbox. Resend can be down,
 * the key can be missing, a domain can be mid-move — none of that is a reason
 * to lose what somebody took the trouble to write. A stored row with no email
 * is a recoverable problem; an email with no row is a note that exists only in
 * an inbox. So the response says `stored` and `emailed` separately, and the app
 * only apologises for the second one.
 */

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
// HIVE follows the studio mail contract used by Nat's other products: the
// studio inbox is the working inbox, Nat gets her own copy, and the product's
// verified hello@ address is the sender. These are purpose-specific rather
// than reusing the broad FROM_EMAIL setting so an invitation/config change can
// never quietly redirect product feedback.
const FEEDBACK_TO = Deno.env.get('APP_FEEDBACK_TO') || 'savedyouaseatstudios@gmail.com';
const FEEDBACK_CC = Deno.env.get('APP_FEEDBACK_CC') || 'natwalstead@gmail.com';
const FEEDBACK_FROM_EMAIL = Deno.env.get('APP_FEEDBACK_FROM_EMAIL') || 'HIVE <hello@the-hive.app>';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';

/**
 * Only files this caller uploaded, and only from our own bucket.
 *
 * The screen uploads to the private `attachments/<uid>/…` folder first. The
 * stored URL still has Supabase's old `/object/public/` shape for compatibility
 * with the rest of the app, but the bucket itself is private (migration 146).
 * Either way, a URL arriving from the client is a claim, not a fact.
 *
 * Two things go wrong if we believe it. A stranger's URL under somebody else's
 * folder would file their screenshot under this person's name. And any URL at
 * all gets rendered as an <img> in an email to the two people who run the HIVE
 * — which is a tracking pixel, or an image request from Nat's mail client to a
 * server of the sender's choosing, sent from the one message she is most likely
 * to open.
 *
 * Storage already enforces that a member can only write inside their own folder
 * (`(storage.foldername(name))[1] = auth.uid()`). This function also derives the
 * object key, checks that first folder segment, and downloads with the service
 * client. Invalid, missing, or oversized claims are refused before the row is
 * stored.
 */
type EmailAttachment = { filename: string; content: string };

async function ownedAttachments(raw: unknown, userId: string, supabaseAdmin: any): Promise<{
  attachments: Attachment[];
  emailAttachments: EmailAttachment[];
}> {
  const requested = validateFeedbackAttachmentList(raw);

  const attachments: Attachment[] = [];
  const emailAttachments: EmailAttachment[] = [];
  let totalBytes = 0;

  for (let index = 0; index < requested.length; index += 1) {
    const item = requested[index] as Partial<Attachment> | null;
    const path = feedbackAttachmentStoragePath(item?.url, userId, SUPABASE_URL);
    if (!item || !path) throw new FeedbackAttachmentValidationError('An attachment is not owned by this member');

    // Download is both the existence/ownership proof and the durable email copy.
    const { data: blob, error } = await supabaseAdmin.storage.from('attachments').download(path);
    if (error || !blob) throw new FeedbackAttachmentValidationError('An attachment could not be found');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    totalBytes = addFeedbackAttachmentBytes(bytes.byteLength, totalBytes);

    const mimeType = (blob.type || 'application/octet-stream').slice(0, 100);
    const filename = String(item.filename || path.split('/').pop() || 'attachment')
      .replace(/[\r\n]/g, ' ')
      .slice(0, 200);
    const canonicalUrl = supabaseAdmin.storage.from('attachments').getPublicUrl(path).data.publicUrl;
    attachments.push({
      id: String(item.id ?? ''),
      url: canonicalUrl,
      filename,
      size: bytes.byteLength,
      mime_type: mimeType,
      ...(Number(item.width) ? { width: Number(item.width) } : {}),
      ...(Number(item.height) ? { height: Number(item.height) } : {}),
    });
    emailAttachments.push({
      filename,
      content: encodeBase64(bytes),
    });
  }

  return { attachments, emailAttachments };
}

const KINDS = ['bug', 'idea', 'confusing', 'love'] as const;
type Kind = (typeof KINDS)[number];

/** How each kind should read in a subject line, so the inbox sorts itself. */
const KIND_LABEL: Record<Kind, string> = {
  bug: 'Something is broken',
  idea: 'An idea',
  confusing: 'This confused me',
  love: 'Something they love',
};

const KIND_EMOJI: Record<Kind, string> = {
  bug: '🐞',
  idea: '💡',
  confusing: '🤔',
  love: '💛',
};

/**
 * Whatever the member wrote is text, never markup — the same rule `notify`
 * learned the hard way. This email goes to the people who can act on it, so a
 * link smuggled into a bug report would be a link from our verified sending
 * domain, in the one inbox most likely to trust it.
 */
function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Newlines survive into the email; they are usually the shape of the report. */
function paragraphs(text: string): string {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 12px;">${block.replace(/\n/g, '<br />')}</p>`)
    .join('');
}

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  const auth = await verifySupabaseJwt(req.headers.get('Authorization'));
  if (isAuthError(auth)) {
    return errorResponse(auth.error, auth.status);
  }

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  let payload: {
    kind?: string;
    message?: string;
    where_in_app?: string | null;
    community_id?: string | null;
    vintage?: unknown;
    operation_id?: unknown;
    platform?: string | null;
    attachments?: unknown;
  };

  try {
    payload = await req.json();
  } catch {
    return errorResponse('Expected a JSON body', 400);
  }

  // ─── Filing one ───────────────────────────────────────────────────────────

  const kind = (KINDS as readonly string[]).includes(payload.kind ?? '')
    ? (payload.kind as Kind)
    : 'bug';

  const message = (payload.message ?? '').trim();
  if (message.length > 4000) {
    return errorResponse('That is longer than this form can take', 400);
  }

  const whereInApp = (payload.where_in_app ?? '').trim().slice(0, 300) || null;
  const platform = (payload.platform ?? '').trim().slice(0, 40) || null;
  let attachments: Attachment[];
  let emailAttachments: EmailAttachment[];
  try {
    ({ attachments, emailAttachments } = await ownedAttachments(payload.attachments, auth.userId, supabaseAdmin));
  } catch (error) {
    if (error instanceof FeedbackAttachmentValidationError) return errorResponse(error.message, 400);
    console.error('Could not inspect feedback attachments:', error);
    return errorResponse('Could not inspect the attachments', 500);
  }

  // Words or a picture. A screenshot with a red circle on it is a complete bug
  // report; an empty form is not.
  if (!message && attachments.length === 0) {
    return errorResponse('Say something, or drop in a screenshot', 400);
  }

  // Who is talking. Read from the database rather than trusted from the body —
  // the caller could claim any name, and this one goes in an email.
  const { data: author } = await supabaseAdmin
    .from('profiles')
    .select('name, email')
    .eq('id', auth.userId)
    .maybeSingle();

  const authorName = author?.name ?? 'Someone in the HIVE';

  // The HIVE they were standing in, if any. Checked rather than believed: a
  // stranger's community id in the body would otherwise file their note against
  // a HIVE they are not in, which is a small lie that would live in Nat's inbox.
  let communityId: string | null = null;
  let communityName = 'HIVE-Wide';
  let vintage: number | null = null;
  if (payload.vintage !== undefined && payload.vintage !== null) {
    if (payload.vintage !== 2027 || !payload.community_id) return errorResponse('Choose your 2027 HIVE before sending feedback', 400);
    const caller = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: `Bearer ${auth.token}` } },
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: area, error: areaError } = await caller.rpc('hive_vintage_selected_area', {p_community: payload.community_id, p_vintage: 2027});
    if (areaError) return errorResponse('Could not verify your HIVE access. Try again.', 503);
    if (area !== 'legacy' && area !== 'tech') return errorResponse('This HIVE is not available to your account', 403);
    const { data: selected, error: communityError } = await supabaseAdmin.from('communities').select('name').eq('id', payload.community_id).maybeSingle();
    if (communityError || !selected) return errorResponse('Could not verify your HIVE access. Try again.', 503);
    communityId = payload.community_id;
    communityName = `${selected.name ?? 'HIVE'} · 2027`;
    vintage = 2027;
  } else if (payload.community_id) {
    const { data: membership } = await supabaseAdmin
      .from('community_memberships')
      .select('community_id, communities(name)')
      .eq('community_id', payload.community_id)
      .eq('user_id', auth.userId)
      .maybeSingle();
    if (membership) {
      communityId = membership.community_id as string;
      communityName = (membership as any).communities?.name ?? 'a HIVE';
    }
  }

  // 1. Store it. If this fails, nothing else happens — there is no point
  //    announcing a report we did not keep.
  let stored: {id:string}|null = null;
  let storeError: unknown = null;
  if (vintage === 2027 && payload.operation_id !== undefined) {
    if (typeof payload.operation_id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(payload.operation_id)) return errorResponse('Invalid feedback operation',400);
    const record = {author_name:authorName,author_email:author?.email ?? null,community_id:communityId,vintage,kind,message,where_in_app:whereInApp,platform,attachments};
    const result = await supabaseAdmin.rpc('hive_save_annual_feedback',{p_actor:auth.userId,p_operation:payload.operation_id,p_payload:record});
    storeError = result.error;
    const receipt = Array.isArray(result.data) ? result.data[0] : null;
    if (!storeError && receipt && typeof receipt.feedback_id === 'string' && typeof receipt.created === 'boolean') {
      stored = {id:receipt.feedback_id};
      // The first request may still be sending or may have failed after saving.
      // A retry must not send a second email without a delivery reconciliation.
      if (!receipt.created) return jsonResponse({id:stored.id,stored:true,emailed:false});
    }
  } else {
    const result = await supabaseAdmin.from('app_feedback').insert({
      author_id:auth.userId,author_name:authorName,author_email:author?.email ?? null,
      community_id:communityId,...(vintage !== null ? {vintage} : {}),kind,message,
      where_in_app:whereInApp,platform,attachments,
    }).select('id, created_at').single();
    stored=result.data; storeError=result.error;
  }
  if (storeError || !stored) {
    console.error('Could not store app feedback:', storeError);
    return errorResponse('Could not save that. Try again in a moment.', 500);
  }

  // 2. Tell Nat through the studio's normal product-feedback route. This is
  //    deliberately separate from activity mail: Lucas may choose to hear
  //    about HIVE activity later without becoming a recipient of Nat's product
  //    inbox. The stored row is a recovery copy if delivery ever fails.
  let emailed = false;
  if (RESEND_API_KEY) {
    try {
      if (FEEDBACK_TO) {
        const subject = `${KIND_EMOJI[kind]} ${KIND_LABEL[kind]} — ${authorName}`;
        const mark = hiveMark(null, null);
        const html = `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;color:#313130;">
            <div style="text-align:center;padding:8px 0 6px;">${hiveSealImg(mark, 88)}</div>
            <p style="font-size:12px;letter-spacing:1.5px;text-align:center;text-transform:uppercase;color:${mark.accent};margin:0 0 4px;">${escapeHtml(communityName)} · App Feedback</p>
            <h1 style="font-size:20px;margin:0 0 16px;color:#313130;">${escapeHtml(KIND_LABEL[kind])}</h1>
            <div style="background:#fffdf5;border:1px solid rgba(189,147,72,0.3);border-radius:14px;padding:18px;">
              ${message ? paragraphs(message) : '<p style="margin:0;color:#8e7a5e;font-style:italic;">No words — see the attached screenshot or file.</p>'}
            </div>
            ${feedbackAttachmentsHtml(attachments)}
            <table style="margin-top:16px;font-size:13px;color:#8e7a5e;">
              <tr><td style="padding-right:12px;">From</td><td style="color:#313130;">${escapeHtml(authorName)}</td></tr>
              <tr><td style="padding-right:12px;">Standing in</td><td style="color:#313130;">${escapeHtml(communityName)}</td></tr>
              ${whereInApp ? `<tr><td style="padding-right:12px;">Where</td><td style="color:#313130;">${escapeHtml(whereInApp)}</td></tr>` : ''}
              ${platform ? `<tr><td style="padding-right:12px;">On</td><td style="color:#313130;">${escapeHtml(platform)}</td></tr>` : ''}
            </table>
          </div>
        `;

        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: FEEDBACK_FROM_EMAIL,
            to: [FEEDBACK_TO],
            ...(FEEDBACK_CC && FEEDBACK_CC.toLowerCase() !== FEEDBACK_TO.toLowerCase()
              ? { cc: [FEEDBACK_CC] }
              : {}),
            subject,
            html,
            attachments: emailAttachments,
            // So a reply goes to the person who wrote it rather than into the
            // sending domain, where nobody is reading.
            ...(author?.email ? { reply_to: author.email } : {}),
          }),
        });

        emailed = response.ok;
        if (!response.ok) {
          console.error('Resend refused the feedback email:', await response.text());
        }
      } else {
        console.error('APP_FEEDBACK_TO is empty; feedback stored but unannounced');
      }
    } catch (error) {
      // Stored is stored. An email that did not send is not worth failing over.
      console.error('Could not email the feedback:', error);
    }
  } else {
    console.error('RESEND_API_KEY is not set; feedback stored but unannounced');
  }

  return jsonResponse({ id: stored.id, stored: true, emailed });
});

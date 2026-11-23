// Resolve only an attachment recorded on the already-imported source record.
// Never fetch its URL directly: callers use the returned key with Supabase Storage.
const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function legacyAttachmentSource({attachment, projectRef}) {
  if (!/^[a-z0-9]{20}$/.test(projectRef ?? '') || !attachment || !UUID.test(attachment.id ?? '') || typeof attachment.url !== 'string') throw new Error('Invalid legacy attachment');
  let url;
  try { url = new URL(attachment.url); } catch { throw new Error('Invalid legacy attachment URL'); }
  if (url.protocol !== 'https:' || url.hostname !== `${projectRef}.supabase.co` || url.port || url.username || url.password || url.hash) throw new Error('Unexpected legacy attachment origin');
  const prefix = '/storage/v1/object/public/attachments/';
  if (!url.pathname.startsWith(prefix)) throw new Error('Unexpected legacy attachment bucket');
  let key;
  try { key = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { throw new Error('Invalid attachment key'); }
  const parts = key.split('/');
  if (parts.length !== 2 || !UUID.test(parts[0]) || !parts[1] || parts[1] === '.' || parts[1] === '..' || parts[1].includes('\\') || /[\x00-\x1f\x7f]/.test(parts[1])) throw new Error('Invalid attachment key');
  // Legacy uploads use either <attachment-id>.<ext> or <attachment-id>-<name>.
  if (!parts[1].toLowerCase().startsWith(attachment.id.toLowerCase() + '.') && !parts[1].toLowerCase().startsWith(attachment.id.toLowerCase() + '-')) throw new Error('Attachment ID does not match stored key');
  return {bucket:'attachments', key};
}
module.exports = {legacyAttachmentSource};

const {createHash} = require('node:crypto');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

/** The caller supplies a trusted job and adapters. Never accept a client path. */
async function copyVerified(job, {read, write, complete}) {
  if (!job || typeof job.source !== 'string' || typeof job.destination !== 'string' || !job.source || !job.destination || job.source === job.destination) throw new Error('Invalid file copy job');
  const source = await read(job.source);
  if (!Buffer.isBuffer(source)) throw new Error('Source file unavailable');
  let destination = await read(job.destination);
  if (destination === null) {
    try { await write(job.destination, source); } catch { /* A retry may find a completed copy. */ }
    destination = await read(job.destination);
  }
  if (!Buffer.isBuffer(destination) || destination.length !== source.length || digest(destination) !== digest(source)) throw new Error('Copied file did not match');
  return complete(job.id, digest(source));
}
module.exports = {copyVerified};

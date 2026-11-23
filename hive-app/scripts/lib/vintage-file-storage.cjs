const {copyVerified} = require('./vintage-file-copy.cjs');
const BUCKET = 'hive-vintage-attachments';
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);

/** Trusted server-side client only. A single explicitly named job is processed. */
async function processFileCopy(client, jobId) {
  if (!uuid(jobId)) throw new Error('Invalid copy job');
  const jobResult = await client.from('hive_vintage_file_copy_jobs').select('id,source_file_id,destination_key,status').eq('id',jobId).maybeSingle();
  if (jobResult.error || !jobResult.data) throw new Error('Copy job unavailable');
  const sourceResult = await client.from('hive_vintage_files').select('object_key').eq('id',jobResult.data.source_file_id).maybeSingle();
  if (sourceResult.error || !sourceResult.data) throw new Error('Source file unavailable');
  const bucket = client.storage.from(BUCKET);
  const read = async path => {
    const result = await bucket.download(path);
    if (result.error) {
      if (Number(result.error.statusCode ?? result.error.status) === 404) return null;
      throw new Error('Could not read file');
    }
    if (!result.data) throw new Error('Could not read file');
    return Buffer.from(await result.data.arrayBuffer());
  };
  const write = async (path, bytes) => {
    const result = await bucket.upload(path,bytes,{upsert:false});
    if (result.error) throw new Error('Could not copy file');
  };
  const complete = async id => {
    const result = await client.rpc('hive_complete_approved_file_copy',{p_job:id});
    if (result.error || !result.data) throw new Error('Could not finish file copy');
    return result.data;
  };
  return copyVerified({id:jobResult.data.id,source:sourceResult.data.object_key,destination:jobResult.data.destination_key},{read,write,complete});
}
module.exports = {processFileCopy};

const {copyVerified} = require('./vintage-file-copy.cjs');
const {legacyAttachmentSource} = require('./legacy-attachment-source.cjs');
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
// Jobs are service-owned and sourced from imported board records, never caller-supplied URLs.
async function processLegacyFile(client, jobId, projectRef) {
  if (!uuid(jobId)) throw new Error('Invalid legacy file job');
  const result = await client.from('hive_legacy_file_import_jobs').select('id,source_attachment,destination_key').eq('id',jobId).maybeSingle();
  if (result.error || !result.data) throw new Error('Legacy file job unavailable');
  const job=result.data, source=legacyAttachmentSource({attachment:job.source_attachment,projectRef});
  const sourceBucket=client.storage.from(source.bucket), destinationBucket=client.storage.from('hive-vintage-attachments');
  async function download(bucket,key) {
    const response=await bucket.download(key);
    if (response.error) { if (Number(response.error.statusCode ?? response.error.status)===404) return null; throw new Error('Could not read file'); }
    if (!response.data) throw new Error('Could not read file');
    return Buffer.from(await response.data.arrayBuffer());
  }
  // Distinct sentinels select the bucket; no arbitrary URL is fetched.
  return copyVerified({id:job.id,source:'source',destination:'destination'}, {
    read:which => which==='source' ? download(sourceBucket,source.key) : download(destinationBucket,job.destination_key),
    write:async (_which,bytes) => { const response=await destinationBucket.upload(job.destination_key,bytes,{upsert:false,contentType:job.source_attachment.mime_type || 'application/octet-stream'}); if(response.error) throw new Error('Could not copy file'); },
    complete:async id => { const response=await client.rpc('hive_complete_legacy_file_import',{p_job:id}); if(response.error || !response.data) throw new Error('Could not finish file import'); return response.data; }
  });
}
module.exports={processLegacyFile};

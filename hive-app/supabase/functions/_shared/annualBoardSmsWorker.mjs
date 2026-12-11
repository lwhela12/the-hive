import { deliverAnnualBoardNotice } from './annualBoardDelivery.mjs';

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Trusted callers only. No scheduling or external requests are created here.
// Claims one SMS notice per iteration so a slow provider call cannot hold other leases.
export async function runAnnualBoardSmsWorker({
  repository,
  resolveContact,
  provider,
  origin,
  maxCount = 10,
  newLease = () => crypto.randomUUID(),
}) {
  if (!Number.isInteger(maxCount) || maxCount < 1 || maxCount > 10) {
    throw Error('Invalid worker limit');
  }
  const counts = { processed: 0, accepted: 0, held: 0 };
  for (let i = 0; i < maxCount; i++) {
    const lease = newLease();
    if (typeof lease !== 'string' || !UUID.test(lease)) {
      throw Error('Invalid worker lease');
    }
    const batch = await repository.claimSmsBatch(lease, 1);
    if (!Array.isArray(batch) || batch.length > 1 || batch.some((id) => typeof id !== 'string' || !UUID.test(id))) {
      throw Error('Invalid notice batch');
    }
    if (batch.length === 0) break;
    const result = await deliverAnnualBoardNotice({
      id: batch[0],
      lease,
      origin,
      repository,
      resolveContact,
      provider,
    });
    counts.processed++;
    if (result.status === 'accepted') counts.accepted++;
    else counts.held++;
  }
  return counts;
}

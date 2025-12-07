import { Usage, UsageRecord } from '../collections/Usage';
import { estimateCost } from './pricing';

export async function recordUsage(partial: Omit<UsageRecord, '_id' | 'createdAt'>) {
  const base: UsageRecord = {
    ...partial,
    createdAt: new Date(),
  };
  const { tokens, usd } = estimateCost(base);
  base.estimatedTokens = tokens;
  base.estimatedUsd = usd;
  await Usage.insertAsync(base);
}

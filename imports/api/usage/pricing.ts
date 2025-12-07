import type { UsageRecord } from '../collections/Usage';

export interface PricingRule {
  provider: 'runway' | 'luma';
  model?: string;
  endpoint: string;
  unit: 'image' | 'second' | 'call';
  unitPriceUsd: number;
}

export const PRICING_RULES: PricingRule[] = [
  {
    provider: 'runway',
    model: 'gen4_image',
    endpoint: 'textToImage',
    unit: 'image',
    unitPriceUsd: 0.02,
  },
  {
    provider: 'luma',
    model: 'ray-2',
    endpoint: 'imageToVideo',
    unit: 'second',
    unitPriceUsd: 0.05,
  },
  {
    provider: 'luma',
    model: 'ray-2',
    endpoint: 'imagePairToVideo',
    unit: 'second',
    unitPriceUsd: 0.05,
  },
];

export function estimateCost(record: UsageRecord): { tokens?: number; usd?: number } {
  const rule = PRICING_RULES.find(
    r =>
      r.provider === record.provider &&
      r.endpoint === record.endpoint &&
      (!r.model || r.model === record.model)
  );
  if (!rule) return {};

  let units = 1;
  if (rule.unit === 'second') {
    units = record.outputDurationSeconds ?? 5;
  }

  const usd = units * rule.unitPriceUsd;
  const tokens = Math.round(usd * 1000);
  return { tokens, usd };
}

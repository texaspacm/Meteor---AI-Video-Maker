import type { UsageRecord } from '../collections/Usage';

export interface PricingRule {
  provider: 'runway' | 'luma' | 'openai' | 'gemini';
  model?: string;
  endpoint: string;
  unit: 'image' | 'second' | 'call' | 'token';
  unitPriceUsd: number;
  inputPricePerMillion?: number;
  outputPricePerMillion?: number;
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
    provider: 'runway',
    model: 'gen3a_turbo',
    endpoint: 'imageToVideo',
    unit: 'second',
    unitPriceUsd: 0.05,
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
  // OpenAI GPT-4o
  {
    provider: 'openai',
    model: 'gpt-4o',
    endpoint: 'chatCompletion',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 2.50,
    outputPricePerMillion: 10.00,
  },
  {
    provider: 'openai',
    model: 'gpt-4o',
    endpoint: 'visionAnalysis',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 2.50,
    outputPricePerMillion: 10.00,
  },
  {
    provider: 'openai',
    model: 'gpt-4o',
    endpoint: 'enhancePrompt',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 2.50,
    outputPricePerMillion: 10.00,
  },
  // OpenAI GPT-4o-mini
  {
    provider: 'openai',
    model: 'gpt-4o-mini',
    endpoint: 'chatCompletion',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.60,
  },
  // Google Gemini 2.0 Flash
  {
    provider: 'gemini',
    model: 'gemini-2.0-flash-exp',
    endpoint: 'geminiGenerate',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.0-flash-exp',
    endpoint: 'geminiVision',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.0-flash-exp',
    endpoint: 'geminiEnhancePrompt',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  // Google Gemini 1.5 Flash
  {
    provider: 'gemini',
    model: 'gemini-1.5-flash-latest',
    endpoint: 'geminiGenerate',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.30,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-flash-latest',
    endpoint: 'geminiVision',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.30,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-flash-latest',
    endpoint: 'geminiEnhancePrompt',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.30,
  },
  // Google Gemini 1.5 Pro
  {
    provider: 'gemini',
    model: 'gemini-1.5-pro-latest',
    endpoint: 'geminiGenerate',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.00,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-pro-latest',
    endpoint: 'geminiVision',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.00,
  },
  // Google Gemini 2.5 Flash Lite (pricing TBD; treat as free/preview)
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-lite',
    endpoint: 'geminiGenerate',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-lite',
    endpoint: 'geminiVision',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-lite',
    endpoint: 'geminiEnhancePrompt',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  // Google Gemini 2.5 Flash Image (pricing TBD; treat as free/preview)
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-image',
    endpoint: 'geminiGenerate',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 0,
    outputPricePerMillion: 0,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-pro-latest',
    endpoint: 'geminiEnhancePrompt',
    unit: 'token',
    unitPriceUsd: 0,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.00,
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
  let usd = 0;

  if (rule.unit === 'second') {
    units = record.outputDurationSeconds ?? 5;
    usd = units * rule.unitPriceUsd;
  } else if (rule.unit === 'token' && rule.inputPricePerMillion && rule.outputPricePerMillion) {
    // OpenAI token-based pricing
    const inputTokens = record.inputTokens || 0;
    const outputTokens = record.outputTokens || 0;
    const inputCost = (inputTokens / 1_000_000) * rule.inputPricePerMillion;
    const outputCost = (outputTokens / 1_000_000) * rule.outputPricePerMillion;
    usd = inputCost + outputCost;
  } else {
    usd = units * rule.unitPriceUsd;
  }

  const tokens = Math.round(usd * 1000);
  return { tokens, usd };
}

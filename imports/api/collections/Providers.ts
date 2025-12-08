import { Mongo } from 'meteor/mongo';

export type ProviderKind = 'runway' | 'luma' | 'openai' | 'gemini';

export interface ProviderModelConfig {
  id: string;
  label?: string;
  kind: 'image' | 'video' | 'text';
  defaultAspectRatio?: string;
  aspectRatios?: string[];
  resolutions?: string[];
  defaultResolution?: string;
  defaultDurationSeconds?: number;
  maxTokens?: number;
  temperature?: number;
  enabled?: boolean;
}

export interface ProviderConfig {
  _id?: string;
  provider: ProviderKind;
  label?: string;
  enabled: boolean;
  apiKey?: string;
  baseUrl?: string;
  models: ProviderModelConfig[];
  updatedAt?: Date;
  createdAt?: Date;
}

export const Providers = new Mongo.Collection<ProviderConfig>('providers');


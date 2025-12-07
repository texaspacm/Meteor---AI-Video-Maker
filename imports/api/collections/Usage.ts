import { Mongo } from 'meteor/mongo';

export interface UsageRecord {
  _id?: string;
  runId: string;
  nodeId: string;
  workflowId: string;
  provider: 'runway' | 'luma';
  model?: string;
  endpoint: string;
  inputChars: number;
  outputDurationSeconds?: number;
  outputResolution?: string;
  estimatedTokens?: number;
  estimatedUsd?: number;
  createdAt: Date;
}

export const Usage = new Mongo.Collection<UsageRecord>('usage');

import { Mongo } from 'meteor/mongo';

export interface Run {
  _id?: string;
  workflowId: string;
  runId: string;
  parentRunId?: string | null;
  userId?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  errorMessage?: string;
  errorNodeId?: string;
  createdAt: Date;
  completedAt?: Date;
  input?: Record<string, any>;
  estimatedUsd?: number;
  estimatedTokens?: number;
  currentNodeId?: string | null;
  currentNodeIndex?: number;
  totalNodes?: number;
  updatedAt?: Date;
  deletedAt?: Date | null;
}

export const Runs = new Mongo.Collection<Run>('runs');

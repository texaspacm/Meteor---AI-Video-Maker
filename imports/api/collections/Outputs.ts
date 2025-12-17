import { Mongo } from 'meteor/mongo';

export type OutputKind = 'image' | 'video' | 'text';

export interface GenerationOutput {
  _id?: string;
  runId: string;
  workflowId: string;
  nodeId: string;
  kind: OutputKind;
  url: string;
  thumbnailUrl?: string;
  meta?: Record<string, any>;
  likedAt?: Date | null;
  deletedAt?: Date | null;
  userId?: string;
  createdAt: Date;
}

export const Outputs = new Mongo.Collection<GenerationOutput>('outputs');

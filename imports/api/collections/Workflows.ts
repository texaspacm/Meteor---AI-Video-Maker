import { Mongo } from 'meteor/mongo';

export interface WorkflowMeta {
  _id?: string;
  workflowId: string;
  label: string;
  description?: string;
}

export const Workflows = new Mongo.Collection<WorkflowMeta>('workflows');

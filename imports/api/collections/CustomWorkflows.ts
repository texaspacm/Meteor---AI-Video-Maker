import { Mongo } from 'meteor/mongo';

export interface CustomWorkflowNode {
  id: string;
  type: string;
  inputs: Record<string, string>;
  config: Record<string, any>;
}

export interface CustomWorkflowField {
  name: string;
  label: string;
  type: 'textarea' | 'text' | 'select' | 'number' | 'image';
  options?: string[];
  default?: any;
}

export interface CustomWorkflowDefinition {
  _id?: string;
  id: string;
  meta: {
    label: string;
    description: string;
    ui?: {
      primaryMediaInput?: { field: string; type: string; provider?: string; model?: string; aspectRatio?: string };
      primaryMediaInputs?: { field: string; label: string }[];
      fields?: CustomWorkflowField[];
    };
  };
  nodes: CustomWorkflowNode[];
  // Metadata
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
  isPublic: boolean;
  version: number;
  // System workflow flag - true for workflows seeded from code definitions
  isSystemWorkflow?: boolean;
}

export const CustomWorkflows = new Mongo.Collection<CustomWorkflowDefinition>('customWorkflows');



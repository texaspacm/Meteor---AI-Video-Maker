import { Meteor } from 'meteor/meteor';
import { runWorkflow } from './workflows/engine';
import { Outputs } from './collections/Outputs';
import { Runs } from './collections/Runs';
import { isDuplicateRequest } from './workflows/runGuards';

Meteor.methods({
  async 'workflows.run'(workflowId: string, input: any, requestId?: string, parentRunId?: string | null) {
    if (isDuplicateRequest(requestId)) {
      throw new Meteor.Error('duplicate-run', 'This run request was already received.');
    }

    const userId = this.userId || undefined;
    const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    return await runWorkflow(workflowId, input, { runId, userId, workflowId, parentRunId: parentRunId || null });
  },

  'workflows.estimate'(workflowId: string, input: any) {
    // Placeholder for static estimate; currently returns dummy numbers
    return { estimatedUsd: 0.05, estimatedTokens: 50 };
  },

  async 'outputs.heart'(outputId: string) {
    const userId = this.userId || undefined;
    await Outputs.updateAsync(
      { _id: outputId, ...(userId && { userId }) },
      { $set: { likedAt: new Date() } }
    );
  },

  async 'outputs.unheart'(outputId: string) {
    const userId = this.userId || undefined;
    await Outputs.updateAsync(
      { _id: outputId, ...(userId && { userId }) },
      { $set: { likedAt: null } }
    );
  },

  async 'outputs.delete'(outputId: string) {
    const userId = this.userId || undefined;
    await Outputs.updateAsync(
      { _id: outputId, ...(userId && { userId }) },
      { $set: { deletedAt: new Date() } }
    );
  },

  async 'runs.delete'(runId: string) {
    const userId = this.userId || undefined;
    await Runs.updateAsync(
      { runId, ...(userId && { userId }) },
      { $set: { deletedAt: new Date() } }
    );
  },
});

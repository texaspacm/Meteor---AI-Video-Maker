import { Meteor } from 'meteor/meteor';
import { runWorkflow } from './workflows/engine';
import { Outputs } from './collections/Outputs';
import { Runs } from './collections/Runs';
import { CustomWorkflows, CustomWorkflowDefinition } from './collections/CustomWorkflows';
import { isDuplicateRequest } from './workflows/runGuards';
import { recordUsage } from './usage/usageRecorder';
import { nodeRunners } from './workflows/nodeRunners';
import { resetSystemWorkflow } from './workflows/seedWorkflows';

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

  // ============ Custom Workflows Methods ============

  async 'customWorkflows.save'(workflow: Partial<CustomWorkflowDefinition>) {
    const userId = this.userId || undefined;
    const now = new Date();

    if (workflow._id) {
      // Update existing workflow
      const existing = await CustomWorkflows.findOneAsync({ _id: workflow._id });
      if (!existing) {
        throw new Meteor.Error('not-found', 'Workflow not found');
      }
      // Only allow owner to update (or if no owner)
      if (existing.createdBy && existing.createdBy !== userId) {
        throw new Meteor.Error('not-authorized', 'Not authorized to update this workflow');
      }

      await CustomWorkflows.updateAsync(
        { _id: workflow._id },
        {
          $set: {
            id: workflow.id,
            meta: workflow.meta,
            nodes: workflow.nodes,
            updatedAt: now,
            version: (existing.version || 0) + 1,
          },
        }
      );
      return workflow._id;
    } else {
      // Create new workflow
      const docId = await CustomWorkflows.insertAsync({
        id: workflow.id || `workflow-${Date.now()}`,
        meta: workflow.meta || { label: 'Untitled', description: '' },
        nodes: workflow.nodes || [],
        createdBy: userId,
        createdAt: now,
        updatedAt: now,
        isPublic: true, // Default to public so everyone can access
        version: 1,
      });
      return docId;
    }
  },

  async 'customWorkflows.delete'(workflowId: string) {
    const userId = this.userId || undefined;
    const workflow = await CustomWorkflows.findOneAsync({ 
      $or: [{ _id: workflowId }, { id: workflowId }] 
    });
    
    if (!workflow) {
      throw new Meteor.Error('not-found', 'Workflow not found');
    }
    
    if (workflow.createdBy && workflow.createdBy !== userId) {
      throw new Meteor.Error('not-authorized', 'Not authorized to delete this workflow');
    }

    // Prevent deletion of system workflows
    if (workflow.isSystemWorkflow) {
      throw new Meteor.Error('not-allowed', 'Cannot delete system workflows. Use reset instead.');
    }

    await CustomWorkflows.removeAsync({ _id: workflow._id });
    return true;
  },

  async 'customWorkflows.reset'(workflowId: string) {
    // Reset a system workflow to its default definition from code
    return await resetSystemWorkflow(workflowId);
  },

  async 'customWorkflows.runDirect'(
    workflowDef: Omit<CustomWorkflowDefinition, '_id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'isPublic' | 'version'>,
    input: Record<string, any>
  ) {
    // Run a workflow directly without saving it to the database
    // This is for testing workflows in the editor
    const userId = this.userId || undefined;
    const runId = `direct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const workflowId = workflowDef.id || 'direct-run';

    console.log('🚀 [Direct Run] Starting workflow execution');
    console.log('  workflowId:', workflowId);
    console.log('  runId:', runId);
    console.log('  input:', input);
    console.log('  nodes:', workflowDef.nodes?.length || 0);

    const totalNodes = workflowDef.nodes?.length || 0;

    // Create a run record
    const runDocId = await Runs.insertAsync({
      workflowId,
      runId,
      parentRunId: null,
      input,
      userId,
      status: 'running',
      createdAt: new Date(),
      totalNodes,
      currentNodeIndex: -1,
    });

    const results: Record<string, any> = {};
    let currentNodeId: string | undefined;

    // Helper to resolve input expressions
    function resolveInputs(node: any, results: Record<string, any>, initial: any) {
      const resolved: Record<string, any> = {};
      for (const [key, expr] of Object.entries(node.inputs || {})) {
        if (typeof expr !== 'string') {
          resolved[key] = expr;
          continue;
        }
        if (expr.startsWith('$input.')) {
          const path = expr.slice('$input.'.length);
          resolved[key] = initial[path];
        } else if (expr.includes('.')) {
          const [nodeId, outKey] = expr.split('.');
          resolved[key] = results[nodeId]?.[outKey];
        } else {
          resolved[key] = expr;
        }
      }
      return resolved;
    }

    try {
      for (const [idx, node] of (workflowDef.nodes || []).entries()) {
        currentNodeId = node.id;
        console.log(`\n⚙️  [Node ${idx + 1}/${totalNodes}] Executing: ${node.id} (type: ${node.type})`);

        await Runs.updateAsync(runDocId, {
          $set: {
            status: 'running',
            currentNodeId,
            currentNodeIndex: idx,
            totalNodes,
            updatedAt: new Date(),
          },
        });

        const runner = (nodeRunners as any)[node.type];
        if (!runner) {
          throw new Meteor.Error('not-implemented', `No runner for node type: ${node.type}`);
        }

        const inputs = resolveInputs(node, results, input);
        console.log('  resolved inputs:', inputs);

        const context = {
          runId,
          workflowId,
          userId,
          recordUsage,
          recordOutput: async (kind: 'image' | 'video' | 'text', url: string, meta?: any) => {
            console.log(`  📝 Recording output: ${kind}`);
            await Outputs.insertAsync({
              runId,
              workflowId,
              nodeId: node.id,
              kind,
              url,
              meta,
              userId,
              createdAt: new Date(),
            });
          },
        };

        const output = await runner(node, inputs, context);
        console.log(`  ✅ Node ${node.id} completed. Output:`, output);
        results[node.id] = output;
      }

      await Runs.updateAsync(runDocId, {
        $set: {
          status: 'completed',
          completedAt: new Date(),
          currentNodeId: null,
          currentNodeIndex: totalNodes,
        },
      });

      console.log('\n🎉 [Direct Run] Workflow completed successfully!');
      return { runId, results };
    } catch (e: any) {
      console.error('\n❌ [Direct Run] Workflow failed!');
      console.error('  Error at node:', currentNodeId);
      console.error('  Error message:', e?.message ?? String(e));

      await Runs.updateAsync(runDocId, {
        $set: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage: e?.message ?? String(e),
          errorNodeId: currentNodeId,
        },
      });
      throw e;
    }
  },
});

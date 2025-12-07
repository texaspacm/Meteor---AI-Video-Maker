import { Meteor } from 'meteor/meteor';
import { Runs } from '../collections/Runs';
import { Outputs } from '../collections/Outputs';
import { recordUsage } from '../usage/usageRecorder';
import { nodeRunners } from './nodeRunners';
import { workflowsById } from './definitions';

interface RunContext {
  runId: string;
  userId?: string;
  workflowId: string;
}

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

export async function runWorkflow(
  workflowId: string,
  initialInput: any,
  context: RunContext
) {
  const workflow = workflowsById[workflowId];
  if (!workflow) throw new Meteor.Error('not-found', 'Unknown workflow');

  const totalNodes = workflow.nodes?.length || 0;
  const runDocId = await Runs.insertAsync({
    workflowId,
    runId: context.runId,
    userId: context.userId,
    status: 'running',
    createdAt: new Date(),
    totalNodes,
    currentNodeIndex: -1,
  });

  const results: Record<string, any> = {};
  let currentNodeId: string | undefined;

  try {
    for (const [idx, node] of workflow.nodes.entries()) {
      currentNodeId = node.id;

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
      if (!runner) throw new Meteor.Error('not-implemented', `No runner for ${node.type}`);

      const inputs = resolveInputs(node, results, initialInput);

      const output = await runner(node, inputs, {
        ...context,
        recordUsage,
        recordOutput: async (kind: 'image' | 'video', url: string, meta?: any) => {
          await Outputs.insertAsync({
            runId: context.runId,
            workflowId,
            nodeId: node.id,
            kind,
            url,
            meta,
            userId: context.userId,
            createdAt: new Date(),
          });
        },
      });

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

    return { runId: context.runId, results };
  } catch (e: any) {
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
}

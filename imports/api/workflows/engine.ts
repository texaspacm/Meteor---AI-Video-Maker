import { Meteor } from 'meteor/meteor';
import { Runs } from '../collections/Runs';
import { Outputs } from '../collections/Outputs';
import { CustomWorkflows } from '../collections/CustomWorkflows';
import { recordUsage } from '../usage/usageRecorder';
import { nodeRunners } from './nodeRunners';

interface RunContext {
  runId: string;
  userId?: string;
  workflowId: string;
  parentRunId?: string | null;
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
  console.log('🚀 [Workflow Engine] Starting workflow execution');
  console.log('  workflowId:', workflowId);
  console.log('  runId:', context.runId);
  console.log('  initialInput:', initialInput);
  
  // Look up workflow from MongoDB (single source of truth)
  const workflow = await CustomWorkflows.findOneAsync({ id: workflowId });
  if (!workflow) throw new Meteor.Error('not-found', `Unknown workflow: ${workflowId}`);

  const totalNodes = workflow.nodes?.length || 0;
  console.log('  totalNodes:', totalNodes);
  
  const runDocId = await Runs.insertAsync({
    workflowId,
    runId: context.runId,
    parentRunId: context.parentRunId || null,
    input: initialInput,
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
      console.log(`\n⚙️  [Node ${idx + 1}/${totalNodes}] Executing: ${node.id} (type: ${node.type})`);
      console.log('  node config:', node.config);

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
      console.log('  resolved inputs:', inputs);

      console.log('  → calling node runner...');
      const output = await runner(node, inputs, {
        ...context,
        recordUsage,
        recordOutput: async (kind: 'image' | 'video', url: string, meta?: any) => {
          console.log(`  📝 Recording output: ${kind} - ${url}`);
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

    console.log('\n🎉 [Workflow Engine] Workflow completed successfully!');
    console.log('  Final results:', results);
    return { runId: context.runId, results };
  } catch (e: any) {
    console.error('\n❌ [Workflow Engine] Workflow failed!');
    console.error('  Error at node:', currentNodeId);
    console.error('  Error message:', e?.message ?? String(e));
    console.error('  Full error:', e);
    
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

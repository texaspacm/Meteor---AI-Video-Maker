import { Meteor } from 'meteor/meteor';
import { CustomWorkflows, CustomWorkflowDefinition } from '../collections/CustomWorkflows';

// Import all workflow definitions
import { realEstateImageToVideo } from './definitions/realEstateImageToVideo';
import { realEstateImageToVideoRunway } from './definitions/realEstateImageToVideoRunway';
import { realEstateImageToVideoRunwayGen4 } from './definitions/realEstateImageToVideoRunwayGen4';
import { imageToAngles } from './definitions/imageToAngles';
import { closetStageAndAnimate } from './definitions/closetStageAndAnimate';
import { smartRealEstateVideo } from './definitions/smartRealEstateVideo';
import { geminiRealEstateVideo } from './definitions/geminiRealEstateVideo';
import { fillTheCloset } from './definitions/fillTheCloset';
import { geminiImageEdit } from './definitions/geminiImageEdit';

// All system workflow definitions from code
const systemWorkflowDefinitions = [
  realEstateImageToVideo,
  realEstateImageToVideoRunway,
  realEstateImageToVideoRunwayGen4,
  imageToAngles,
  closetStageAndAnimate,
  smartRealEstateVideo,
  geminiRealEstateVideo,
  fillTheCloset,
  geminiImageEdit,
];

/**
 * Seeds the CustomWorkflows collection with system workflow definitions.
 * - Inserts workflows that don't exist yet
 * - Optionally updates existing system workflows if forceUpdate is true
 * - Never touches user-created workflows (isSystemWorkflow: false)
 */
export async function seedSystemWorkflows(options: { forceUpdate?: boolean } = {}) {
  const { forceUpdate = false } = options;
  const now = new Date();

  console.log('🌱 [Workflow Seed] Starting workflow seeding...');
  console.log(`   Found ${systemWorkflowDefinitions.length} system workflow definitions`);

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const workflowDef of systemWorkflowDefinitions) {
    try {
      // Check if workflow already exists by ID
      const existing = await CustomWorkflows.findOneAsync({ id: workflowDef.id });

      if (!existing) {
        // Insert new workflow
        await CustomWorkflows.insertAsync({
          id: workflowDef.id,
          meta: workflowDef.meta,
          nodes: workflowDef.nodes,
          createdAt: now,
          updatedAt: now,
          isPublic: true,
          version: 1,
          isSystemWorkflow: true,
        } as CustomWorkflowDefinition);
        
        console.log(`   ✅ Inserted: ${workflowDef.meta.label} (${workflowDef.id})`);
        inserted++;
      } else if (forceUpdate && existing.isSystemWorkflow) {
        // Update existing system workflow (only if forceUpdate and it's a system workflow)
        await CustomWorkflows.updateAsync(
          { _id: existing._id },
          {
            $set: {
              meta: workflowDef.meta,
              nodes: workflowDef.nodes,
              updatedAt: now,
              isSystemWorkflow: true,
            },
            $inc: { version: 1 },
          }
        );
        
        console.log(`   🔄 Updated: ${workflowDef.meta.label} (${workflowDef.id})`);
        updated++;
      } else {
        // Skip - already exists
        skipped++;
      }
    } catch (error: any) {
      console.error(`   ❌ Error seeding ${workflowDef.id}:`, error.message);
    }
  }

  console.log(`🌱 [Workflow Seed] Complete: ${inserted} inserted, ${updated} updated, ${skipped} skipped`);
  
  return { inserted, updated, skipped };
}

/**
 * Resets a specific system workflow to its default definition.
 * Only works for system workflows.
 */
export async function resetSystemWorkflow(workflowId: string): Promise<boolean> {
  const workflowDef = systemWorkflowDefinitions.find(w => w.id === workflowId);
  
  if (!workflowDef) {
    throw new Meteor.Error('not-found', 'No system workflow definition found for this ID');
  }

  const existing = await CustomWorkflows.findOneAsync({ id: workflowId });
  
  if (!existing) {
    throw new Meteor.Error('not-found', 'Workflow not found in database');
  }

  if (!existing.isSystemWorkflow) {
    throw new Meteor.Error('not-allowed', 'Cannot reset a user-created workflow');
  }

  await CustomWorkflows.updateAsync(
    { _id: existing._id },
    {
      $set: {
        meta: workflowDef.meta,
        nodes: workflowDef.nodes,
        updatedAt: new Date(),
      },
      $inc: { version: 1 },
    }
  );

  return true;
}

// Export the list of system workflow IDs for reference
export const systemWorkflowIds = systemWorkflowDefinitions.map(w => w.id);


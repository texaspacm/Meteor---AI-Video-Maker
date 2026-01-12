import { Node, Edge } from '@xyflow/react';
import type { CustomWorkflowDefinition } from '/imports/api/collections/CustomWorkflows';

// Node type configurations for the editor
interface NodeTypeConfig {
  label: string;
  icon: string;
  inputs: { name: string; type: 'text' | 'image' | 'video'; optional?: boolean }[];
  outputs: { name: string; type: 'text' | 'image' | 'video' }[];
  defaultConfig: Record<string, any>;
}

export const NODE_TYPE_CONFIGS: Record<string, NodeTypeConfig> = {
  'prompt-builder': {
    label: 'Prompt Builder',
    icon: '📝',
    inputs: [{ name: 'prompt', type: 'text' }],
    outputs: [{ name: 'prompt', type: 'text' }],
    defaultConfig: { template: '{{prompt}}' },
  },
  'prompt-enhancer': {
    label: 'Prompt Enhancer',
    icon: '✨',
    inputs: [
      { name: 'prompt', type: 'text' },
      { name: 'imageUrl', type: 'image', optional: true },
    ],
    outputs: [{ name: 'prompt', type: 'text' }],
    defaultConfig: { model: 'gpt-4o', temperature: 0.8 },
  },
  'gemini-prompt-enhancer': {
    label: 'Gemini Enhancer',
    icon: '💎',
    inputs: [
      { name: 'prompt', type: 'text' },
      { name: 'imageUrl', type: 'image', optional: true },
    ],
    outputs: [{ name: 'prompt', type: 'text' }],
    defaultConfig: { model: 'gemini-2.5-flash-lite', temperature: 0.8 },
  },
  'text-generator': {
    label: 'Text Generator',
    icon: '📄',
    inputs: [
      { name: 'prompt', type: 'text' },
      { name: 'systemPrompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'text', type: 'text' }],
    defaultConfig: { model: 'gpt-4o', temperature: 0.7, maxTokens: 500 },
  },
  'gemini-text-generator': {
    label: 'Gemini Text',
    icon: '💬',
    inputs: [
      { name: 'prompt', type: 'text' },
      { name: 'systemPrompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'text', type: 'text' }],
    defaultConfig: { model: 'gemini-2.5-flash-lite', temperature: 0.7, maxTokens: 500 },
  },
  'image-analyzer': {
    label: 'Image Analyzer',
    icon: '👁️',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'prompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'analysis', type: 'text' }, { name: 'text', type: 'text' }],
    defaultConfig: { model: 'gpt-4o', maxTokens: 500, prompt: 'Describe this image in detail.' },
  },
  'gemini-image-analyzer': {
    label: 'Gemini Vision',
    icon: '🔍',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'prompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'analysis', type: 'text' }, { name: 'text', type: 'text' }],
    defaultConfig: { model: 'gemini-2.5-flash-lite', maxTokens: 500, prompt: 'Describe this image in detail.' },
  },
  'image-gen': {
    label: 'Image Generator',
    icon: '🖼️',
    inputs: [{ name: 'prompt', type: 'text' }],
    outputs: [{ name: 'imageUrl', type: 'image' }],
    defaultConfig: { model: 'gen4_image', aspectRatio: '16:9', resolution: '1080p' },
  },
  'image-edit': {
    label: 'Image Edit',
    icon: '✏️',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'editPrompt', type: 'text' },
    ],
    outputs: [{ name: 'imageUrl', type: 'image' }],
    defaultConfig: { model: 'gen4_image' },
  },
  'image-variation': {
    label: 'Image Variation',
    icon: '🔄',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'anglePrompt', type: 'text' },
    ],
    outputs: [{ name: 'imageUrl', type: 'image' }],
    defaultConfig: { model: 'gen4_image' },
  },
  'gemini-image-fill': {
    label: 'Gemini Fill',
    icon: '🎨',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'prompt', type: 'text' },
    ],
    outputs: [{ name: 'imageUrl', type: 'image' }],
    defaultConfig: { model: 'gemini-2.5-flash-image' },
  },
  'image-to-video': {
    label: 'Image to Video',
    icon: '🎬',
    inputs: [
      { name: 'imageUrl', type: 'image' },
      { name: 'imageUrl2', type: 'image', optional: true },
      { name: 'prompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'videoUrl', type: 'video' }],
    defaultConfig: {
      provider: 'luma',
      model: 'ray-2',
      duration: 5,
      aspectRatio: '9:16',
      resolution: '720p',
    },
  },
  'image-pair-to-video': {
    label: 'Keyframe Video',
    icon: '🎞️',
    inputs: [
      { name: 'image1Url', type: 'image' },
      { name: 'image2Url', type: 'image' },
      { name: 'motionPrompt', type: 'text', optional: true },
    ],
    outputs: [{ name: 'videoUrl', type: 'video' }],
    defaultConfig: {
      provider: 'luma',
      model: 'ray-2',
      duration: 5,
      aspectRatio: '16:9',
    },
  },
};

export function getNodeTypeConfig(nodeType: string): NodeTypeConfig {
  return NODE_TYPE_CONFIGS[nodeType] || {
    label: nodeType,
    icon: '⚙️',
    inputs: [],
    outputs: [],
    defaultConfig: {},
  };
}

// Convert CustomWorkflowDefinition to React Flow format
export function workflowToReactFlow(workflow: CustomWorkflowDefinition): {
  initialNodes: Node[];
  initialEdges: Edge[];
} {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Create input node from workflow UI config
  const inputFields: { name: string; type: string; label: string }[] = [];
  
  if (workflow.meta?.ui?.primaryMediaInput) {
    inputFields.push({
      name: workflow.meta.ui.primaryMediaInput.field,
      type: 'image',
      label: 'Image',
    });
  }
  
  if (workflow.meta?.ui?.primaryMediaInputs) {
    workflow.meta.ui.primaryMediaInputs.forEach((p, i) => {
      if (!inputFields.find(f => f.name === p.field)) {
        inputFields.push({
          name: p.field,
          type: 'image',
          label: p.label || `Frame ${i + 1}`,
        });
      }
    });
  }
  
  if (workflow.meta?.ui?.fields) {
    workflow.meta.ui.fields.forEach((f) => {
      if (!inputFields.find((i) => i.name === f.name)) {
        inputFields.push({
          name: f.name,
          type: f.type === 'textarea' ? 'text' : f.type,
          label: f.label,
        });
      }
    });
  }

  // Default fields if none defined
  if (inputFields.length === 0) {
    inputFields.push(
      { name: 'imageUrl', type: 'image', label: 'Image' },
      { name: 'prompt', type: 'text', label: 'Prompt' }
    );
  }

  nodes.push({
    id: 'input',
    type: 'inputNode',
    position: { x: 100, y: 100 },
    data: {
      label: 'Workflow Input',
      fields: inputFields,
    },
  });

  // Create workflow nodes
  workflow.nodes.forEach((wfNode, idx) => {
    const nodeConfig = getNodeTypeConfig(wfNode.type);
    
    // Separate literal values from reference expressions in inputs
    const inputLiterals: Record<string, string> = {};
    
    Object.entries(wfNode.inputs || {}).forEach(([inputKey, expr]) => {
      if (typeof expr !== 'string') return;
      
      // Check if it's a reference (starts with $input. or contains a dot for node.output)
      const isReference = expr.startsWith('$input.') || 
        (expr.includes('.') && !expr.includes(' ')); // Contains dot but not a sentence
      
      if (!isReference) {
        // This is a literal value (actual prompt text)
        inputLiterals[inputKey] = expr;
      }
    });

    nodes.push({
      id: wfNode.id,
      type: 'workflowNode',
      position: { x: 400, y: 100 + idx * 180 },
      data: {
        nodeType: wfNode.type,
        label: nodeConfig.label,
        icon: nodeConfig.icon,
        inputs: nodeConfig.inputs,
        outputs: nodeConfig.outputs,
        config: { ...nodeConfig.defaultConfig, ...wfNode.config },
        inputLiterals, // Store literal prompts/values separately
      },
    });

    // Create edges from inputs (only for references that have matching handles)
    // Get the valid input handle names for this node type
    const validInputHandles = nodeConfig.inputs.map(i => i.name);
    
    Object.entries(wfNode.inputs || {}).forEach(([inputKey, expr]) => {
      if (typeof expr !== 'string') return;

      // Skip creating edge if the target node doesn't have a matching input handle
      // (e.g., aspectRatio, resolution, duration are passed as config, not visual connections)
      if (!validInputHandles.includes(inputKey)) {
        return;
      }

      let sourceId: string;
      let sourceHandle: string;

      if (expr.startsWith('$input.')) {
        sourceId = 'input';
        sourceHandle = expr.slice('$input.'.length);
      } else if (expr.includes('.') && !expr.includes(' ')) {
        // Only treat as reference if it looks like "nodeId.outputKey" (no spaces)
        const [nodeId, outputKey] = expr.split('.');
        sourceId = nodeId;
        sourceHandle = outputKey;
      } else {
        // This is a literal value, skip edge creation
        return;
      }

      edges.push({
        id: `${sourceId}-${wfNode.id}-${inputKey}`,
        source: sourceId,
        target: wfNode.id,
        sourceHandle,
        targetHandle: inputKey,
      });
    });
  });

  return { initialNodes: nodes, initialEdges: edges };
}

// Convert React Flow format back to CustomWorkflowDefinition
export function reactFlowToWorkflow(
  nodes: Node[],
  edges: Edge[],
  meta: { id: string; label: string; description: string }
): Omit<CustomWorkflowDefinition, '_id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'isPublic' | 'version'> {
  const inputNode = nodes.find((n) => n.type === 'inputNode');
  const workflowNodes = nodes.filter((n) => n.type === 'workflowNode');

  // Build input references from edges
  const edgesByTarget: Record<string, Edge[]> = {};
  edges.forEach((e) => {
    if (!edgesByTarget[e.target]) {
      edgesByTarget[e.target] = [];
    }
    edgesByTarget[e.target].push(e);
  });

  // Sort nodes by Y position (top to bottom execution order)
  workflowNodes.sort((a, b) => a.position.y - b.position.y);

  // Build fields from input node
  const fields = ((inputNode?.data as any)?.fields || []).map((f: any) => ({
    name: f.name,
    label: f.label,
    type: f.type === 'text' ? 'textarea' : f.type,
    default: f.default || '',
  }));

  // Find image fields for primaryMediaInput
  const imageFields = fields.filter((f: any) => f.type === 'image');
  
  const workflowDef: Omit<CustomWorkflowDefinition, '_id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'isPublic' | 'version'> = {
    id: meta.id,
    meta: {
      label: meta.label,
      description: meta.description,
      ui: {
        fields: fields.filter((f: any) => f.type !== 'image'),
      },
    },
    nodes: workflowNodes.map((node) => {
      const inputs: Record<string, string> = {};
      const nodeData = node.data as any;

      // Build inputs from edges (references)
      (edgesByTarget[node.id] || []).forEach((edge) => {
        const inputKey = edge.targetHandle || 'input';
        if (edge.source === 'input') {
          inputs[inputKey] = `$input.${edge.sourceHandle}`;
        } else {
          inputs[inputKey] = `${edge.source}.${edge.sourceHandle}`;
        }
      });

      // Add literal input values (prompts stored as direct text)
      // These can come from either inputLiterals or from config._inputLiterals (when edited via ConfigPanel)
      const inputLiterals = nodeData.config?._inputLiterals || nodeData.inputLiterals || {};
      Object.entries(inputLiterals).forEach(([key, value]) => {
        if (typeof value === 'string' && value.trim()) {
          // Only add if not already set by an edge (edges take precedence)
          if (!inputs[key]) {
            inputs[key] = value;
          }
        }
      });

      // Clean up the config - remove the _inputLiterals helper property
      const cleanConfig = { ...nodeData.config };
      delete cleanConfig._inputLiterals;

      return {
        id: node.id,
        type: nodeData.nodeType,
        inputs,
        config: cleanConfig,
      };
    }),
  };

  // Set primaryMediaInput(s) based on image fields
  if (imageFields.length === 1) {
    workflowDef.meta.ui!.primaryMediaInput = {
      field: imageFields[0].name,
      type: 'image',
    };
  } else if (imageFields.length > 1) {
    workflowDef.meta.ui!.primaryMediaInputs = imageFields.map((f: any, i: number) => ({
      field: f.name,
      label: f.label || `Frame ${i + 1}`,
    }));
  }

  return workflowDef;
}

// Generate a unique ID for new workflows
export function generateWorkflowId(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}-${Date.now().toString(36)}`;
}



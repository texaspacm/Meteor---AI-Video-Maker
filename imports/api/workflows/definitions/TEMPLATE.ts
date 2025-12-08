/**
 * WORKFLOW TEMPLATE
 * 
 * Copy this file and rename it to create a new workflow.
 * 
 * Steps:
 * 1. Copy this file: TEMPLATE.ts → yourWorkflowName.ts
 * 2. Update the export name, id, and meta
 * 3. Configure UI fields for user input
 * 4. Define nodes for processing steps
 * 5. Register in index.ts
 * 6. Restart Meteor server
 */

export const workflowTemplate = {
  // REQUIRED: Unique workflow identifier (kebab-case)
  id: 'your-workflow-id',

  meta: {
    // REQUIRED: Display name shown in UI dropdown
    label: 'Your Workflow Name',
    
    // REQUIRED: Short description
    description: 'What this workflow does.',

    ui: {
      // ===== CHOOSE ONE: Single OR Multiple image inputs =====
      
      // Option A: Single image input
      primaryMediaInput: {
        field: 'imageUrl',           // Input field name
        type: 'image',
        provider: 'luma',             // 'luma' or 'runway'
        model: 'ray-2',               // 'ray-2' for Luma, 'gen4_image' for Runway
        aspectRatio: '9:16',          // Default aspect
      },

      // Option B: Multiple image inputs (uncomment to use)
      // primaryMediaInputs: [
      //   { field: 'imageUrl', label: 'Frame 1' },
      //   { field: 'imageUrl2', label: 'Frame 2 (optional)' },
      // ],

      // ===== User Input Fields =====
      fields: [
        // Prompt field (recommended)
        {
          name: 'prompt',
          label: 'Prompt',
          type: 'textarea',
          default: 'Your default prompt with {{variables}}.',
        },

        // Aspect ratio selector (recommended for video)
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['9:16', '16:9', '1:1', '4:5', '21:9'],
          default: '9:16',
        },

        // Resolution selector (recommended for video)
        {
          name: 'resolution',
          label: 'Resolution',
          type: 'select',
          options: ['720p', '1080p', '4k'],
          default: '720p',
        },

        // Duration (for video workflows)
        {
          name: 'duration',
          label: 'Duration (seconds)',
          type: 'number',
          default: 5,
        },

        // Custom text field example
        {
          name: 'customField',
          label: 'Custom Field Label',
          type: 'text',
          default: '',
        },

        // Custom select field example
        // {
        //   name: 'style',
        //   label: 'Style',
        //   type: 'select',
        //   options: ['Modern', 'Classic', 'Minimalist'],
        //   default: 'Modern',
        // },
      ],
    },
  },

  // ===== Processing Nodes =====
  nodes: [
    // === Example Node 1: Prompt Builder (Optional but useful) ===
    {
      id: 'build-prompt',
      type: 'prompt-builder',
      inputs: {
        // Reference user inputs with $input.fieldName
        prompt: '$input.prompt',
        customField: '$input.customField',
      },
      config: {
        // Template with {{variable}} placeholders
        template: 'Your template text with {{customField}} variables.',
      },
    },

    // === Example Node 2: Image Generation ===
    // {
    //   id: 'generate-image',
    //   type: 'image-gen',
    //   inputs: {
    //     prompt: 'build-prompt.prompt',  // Use output from previous node
    //   },
    //   config: {
    //     provider: 'runway',
    //     model: 'gen4_image',
    //     aspectRatio: '16:9',
    //     resolution: '1080p',
    //   },
    // },

    // === Example Node 3: Image Edit ===
    // {
    //   id: 'edit-image',
    //   type: 'image-edit',
    //   inputs: {
    //     imageUrl: '$input.imageUrl',
    //     prompt: 'build-prompt.prompt',
    //   },
    //   config: {
    //     provider: 'runway',
    //     model: 'gen4_image',
    //   },
    // },

    // === Example Node 4: Image Variation ===
    // {
    //   id: 'create-variation',
    //   type: 'image-variation',
    //   inputs: {
    //     imageUrl: '$input.imageUrl',
    //     prompt: 'build-prompt.prompt',
    //   },
    //   config: {
    //     provider: 'runway',
    //     model: 'gen4_image',
    //   },
    // },

    // === Example Node 5: Image to Video (Single Image) ===
    {
      id: 'animate-image',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'build-prompt.prompt',
        aspectRatio: '$input.aspectRatio',
        resolution: '$input.resolution',
        duration: '$input.duration',
      },
      config: {
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '9:16',
        resolution: '720p',
        duration: '5s',
      },
    },

    // === Example Node 6: Image Pair to Video (Keyframes) ===
    // {
    //   id: 'transition-video',
    //   type: 'image-pair-to-video',
    //   inputs: {
    //     image1Url: '$input.imageUrl',
    //     image2Url: '$input.imageUrl2',  // Or use: 'previous-node.imageUrl'
    //     motionPrompt: 'build-prompt.prompt',
    //     aspectRatio: '$input.aspectRatio',
    //     resolution: '$input.resolution',
    //     duration: '$input.duration',
    //   },
    //   config: {
    //     provider: 'luma',
    //     model: 'ray-2',
    //     aspectRatio: '9:16',
    //     resolution: '720p',
    //     duration: '5s',
    //   },
    // },
  ],
};


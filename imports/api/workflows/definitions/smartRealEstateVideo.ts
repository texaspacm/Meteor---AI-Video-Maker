/**
 * Smart Real Estate Video Workflow
 * 
 * This workflow uses OpenAI GPT-4o to:
 * 1. Analyze the uploaded image
 * 2. Generate an optimized prompt for Luma
 * 3. Create a cinematic video
 */

export const smartRealEstateVideo = {
  id: 'smart-real-estate-video',
  meta: {
    label: '🧠 Smart Real Estate Video (AI-Enhanced)',
    description: 'AI analyzes your photo and creates an optimized cinematic video.',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '9:16',
      },
      fields: [
        {
          name: 'userPrompt',
          label: 'Prompt (optional)',
          type: 'textarea',
          default: 'Create a slow, cinematic camera movement that showcases this space.',
        },
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['9:16', '16:9', '1:1', '4:5', '21:9'],
          default: '9:16',
        },
        {
          name: 'resolution',
          label: 'Resolution',
          type: 'select',
          options: ['720p', '1080p', '4k'],
          default: '720p',
        },
        {
          name: 'duration',
          label: 'Duration (seconds)',
          type: 'number',
          default: 5,
        },
      ],
    },
  },
  nodes: [
    // Step 1: Use GPT-4o Vision to analyze the image
    {
      id: 'analyze-image',
      type: 'image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'Look at this photo and write a prompt to add a pink flamingo pool float.',
      },
      config: {
        model: 'gpt-4o',
        maxTokens: 300,
        temperature: 0.7,
      },
    },

    // Step 2: Enhance the user's prompt with GPT insights
    {
      id: 'enhance-prompt',
      type: 'prompt-enhancer',
      inputs: {
        prompt: '$input.userPrompt',
        imageUrl: '$input.imageUrl',
        targetProvider: 'luma',
        targetModel: 'ray-2',
        aspectRatio: '$input.aspectRatio',
      },
      config: {
        model: 'gpt-4o',
        temperature: 0.8,
        maxTokens: 200,
      },
    },

    // Step 3: Generate video with enhanced prompt
    {
      id: 'generate-video',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'enhance-prompt.prompt',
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
  ],
};


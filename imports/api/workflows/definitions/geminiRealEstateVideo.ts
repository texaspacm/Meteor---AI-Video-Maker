/**
 * Gemini Real Estate Video Workflow
 * 
 * Uses Google Gemini (FREE) instead of OpenAI:
 * 1. Gemini Vision analyzes the image
 * 2. Gemini enhances the prompt
 * 3. Luma generates the video
 */

export const geminiRealEstateVideo = {
  id: 'gemini-real-estate-video',
  meta: {
    label: '💎 Gemini Real Estate Video (FREE)',
    description: 'AI analyzes your photo with Gemini and creates an optimized video.',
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
    // Step 1: Use Gemini Vision to analyze the image
    {
      id: 'analyze-image',
      type: 'gemini-image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
      },
      config: {
        model: 'gemini-2.5-flash-lite',
        maxTokens: 300,
        temperature: 0.7,
        prompt: 'Analyze this real estate photo. Identify: room type, architectural features, lighting conditions, notable design elements, and best camera movement for video. Respond with a brief analysis (2-3 sentences).',
        systemPrompt: 'You are an expert real estate photographer and videographer.',
      },
    },

    // Step 2: Enhance the user's prompt with Gemini
    {
      id: 'enhance-prompt',
      type: 'gemini-prompt-enhancer',
      inputs: {
        prompt: '$input.userPrompt',
        imageUrl: '$input.imageUrl',
        targetProvider: 'luma',
        targetModel: 'ray-2',
        aspectRatio: '$input.aspectRatio',
      },
      config: {
        model: 'gemini-2.5-flash-lite',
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


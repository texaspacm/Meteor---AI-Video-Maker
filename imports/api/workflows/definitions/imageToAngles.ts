export const imageToAngles = {
  id: 'real-estate-image-to-multi-angle',
  meta: {
    label: 'Image → Re-Angle (Luma)',
    description: 'Upload a photo, Gemini analyzes it and writes a creative re-angle prompt, then Luma creates a video showing the new perspective.',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '16:9',
      },
      fields: [
        {
          name: 'roomType',
          label: 'Room/Scene Type',
          type: 'text',
          default: 'interior space',
        },
        {
          name: 'angleDirection',
          label: 'Angle Direction',
          type: 'select',
          options: ['left', 'right', 'up', 'down', 'orbit', 'zoom in', 'zoom out', 'dolly forward'],
          default: 'orbit',
        },
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['16:9', '9:16', '1:1'],
          default: '16:9',
        },
        {
          name: 'duration',
          label: 'Duration (seconds)',
          type: 'select',
          options: [5, 9],
          default: 5,
        },
      ],
    },
  },
  nodes: [
    {
      id: 'build-analysis-prompt',
      type: 'prompt-builder',
      inputs: {
        roomType: '$input.roomType',
        angleDirection: '$input.angleDirection',
      },
      config: {
        template: 'Analyze this image of a {{roomType}}. Write a short, cinematic camera movement prompt that moves the camera {{angleDirection}}. Describe what the camera reveals as it moves. Keep it under 50 words. Output ONLY the prompt.',
      },
    },
    {
      id: 'analyze-and-prompt',
      type: 'gemini-image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'build-analysis-prompt.prompt',
      },
      config: {
        model: 'gemini-2.5-flash-lite',
        temperature: 0.8,
        maxTokens: 200,
        systemPrompt: 'You are an expert cinematographer. Write camera movement prompts for AI video generators. Be specific and cinematic. Output only the prompt, nothing else.',
      },
    },
    {
      id: 'create-angle-video',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'analyze-and-prompt.analysis',
        aspectRatio: '$input.aspectRatio',
        duration: '$input.duration',
      },
      config: {
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '16:9',
        resolution: '1080p',
        duration: '5s',
      },
    },
  ],
};

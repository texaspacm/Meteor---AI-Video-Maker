export const realEstateImageToVideoRunwayGen4 = {
  id: 'real-estate-image-to-video-runway-gen4',
  meta: {
    label: 'Runway (gen4_turbo)',
    description: 'Turn a listing photo into a cinematic video using Runway Gen-4 Turbo. Note: Gen4 only supports a single input image (no end keyframe).',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        label: 'Input Frame',
        provider: 'runway',
        model: 'gen4_turbo',
        aspectRatio: '16:9',
      },
      fields: [
        {
          name: 'prompt',
          label: 'Prompt',
          type: 'textarea',
          default: 'Create a slow cinematic camera move for a {{propertyType}}. Style: {{styleHint}}.',
        },
        { name: 'propertyType', label: 'Property Type', type: 'text', default: 'modern home' },
        { name: 'styleHint', label: 'Style Hint', type: 'text', default: 'elegant and smooth' },
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['9:16', '16:9', '1:1'],
          default: '16:9',
        },
        {
          name: 'resolution',
          label: 'Resolution',
          type: 'select',
          options: ['720p', '1080p'],
          default: '720p',
        },
        {
          name: 'duration',
          label: 'Duration (seconds)',
          type: 'select',
          options: [5, 10],
          default: 5,
        },
      ],
    },
  },
  nodes: [
    {
      id: 'motion-prompt',
      type: 'prompt-builder',
      inputs: {
        prompt: '$input.prompt',
        propertyType: '$input.propertyType',
        styleHint: '$input.styleHint',
      },
      config: {
        template: 'Create a slow cinematic camera move for a {{propertyType}}. Style: {{styleHint}}.',
      },
    },
    {
      id: 'video-from-image',
      type: 'image-to-video',
      inputs: {
        imageUrl: '$input.imageUrl',
        // Note: Gen4 does not support end keyframe (imageUrl2)
        prompt: 'motion-prompt.prompt',
        aspectRatio: '$input.aspectRatio',
        resolution: '$input.resolution',
        duration: '$input.duration',
      },
      config: {
        provider: 'runway',
        model: 'gen4_turbo',
        aspectRatio: '16:9',
        resolution: '720p',
        duration: '5s',
      },
    },
  ],
};


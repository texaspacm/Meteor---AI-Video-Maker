export const realEstateImageToVideo = {
  id: 'real-estate-image-to-video',
  meta: {
    label: 'Animate Real Estate Photo',
    description: 'Turn a listing photo into a subtle cinematic video.',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'luma',
        model: 'ray-2',
        aspectRatio: '9:16',
      },
      // Optional second keyframe for models that support multiple images (e.g., Ray-2)
      primaryMediaInputs: [
        { field: 'imageUrl', label: 'Frame 1' },
        { field: 'imageUrl2', label: 'Frame 2 (optional)' },
      ],
      fields: [
        { name: 'propertyType', label: 'Property Type', type: 'text' },
        { name: 'styleHint', label: 'Style Hint', type: 'text' },
        {
          name: 'aspectRatio',
          label: 'Aspect Ratio',
          type: 'select',
          options: ['16:9', '9:16', '1:1', '4:5', '21:9'],
          default: '16:9',
        },
        {
          name: 'resolution',
          label: 'Resolution',
          type: 'select',
          options: ['720p', '1080p', '4k'],
          default: '1080p',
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
    {
      id: 'motion-prompt',
      type: 'prompt-builder',
      inputs: {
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
        imageUrl2: '$input.imageUrl2',
        prompt: 'motion-prompt.prompt',
        aspectRatio: '$input.aspectRatio',
        resolution: '$input.resolution',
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

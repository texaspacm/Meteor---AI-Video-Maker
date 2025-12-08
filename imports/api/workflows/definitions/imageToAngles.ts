export const imageToAngles = {
  id: 'real-estate-image-to-multi-angle',
  meta: {
    label: 'Image → Multiple Angles',
    description: 'Generate multiple angles of a listing photo.',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'runway',
        model: 'gen4_image',
        aspectRatio: '16:9',
      },
      // Allow a second frame (optional) for providers that accept multiple images
      primaryMediaInputs: [
        { field: 'imageUrl', label: 'Frame 1' },
        { field: 'imageUrl2', label: 'Frame 2 (optional)' },
      ],
      fields: [
        {
          name: 'prompt',
          label: 'Prompt',
          type: 'textarea',
          default: 'Reimagine this {{roomType}} photo from a slightly different perspective.',
        },
        { name: 'roomType', label: 'Room Type', type: 'text' },
      ],
    },
  },
  nodes: [
    {
      id: 'angle1-prompt',
      type: 'prompt-builder',
      inputs: {
        prompt: '$input.prompt',
        roomType: '$input.roomType',
      },
      config: {
        template: 'Reimagine this {{roomType}} photo from a slightly left-side perspective.',
      },
    },
    {
      id: 'angle1-image',
      type: 'image-variation',
      inputs: {
        imageUrl: '$input.imageUrl',
        anglePrompt: 'angle1-prompt.prompt',
      },
      config: {
        provider: 'runway',
      },
    },
    {
      id: 'angle2-prompt',
      type: 'prompt-builder',
      inputs: {
        roomType: '$input.roomType',
      },
      config: {
        template: 'Reimagine this {{roomType}} photo from a slightly right-side perspective.',
      },
    },
    {
      id: 'angle2-image',
      type: 'image-variation',
      inputs: {
        imageUrl: '$input.imageUrl2',
        anglePrompt: 'angle2-prompt.prompt',
      },
      config: {
        provider: 'runway',
      },
    },
  ],
};

export const closetStageAndAnimate = {
  id: 'closet-image-to-staged-and-video',
  meta: {
    label: 'Closet Staging & Transition Video',
    description: 'Empty closet → staged closet → transition video.',
    ui: {
      primaryMediaInput: {
        field: 'image1Url',
        type: 'image',
        provider: 'runway',
        model: 'gen4_image',
        aspectRatio: '16:9',
      },
      fields: [
        { name: 'closetType', label: 'Closet Type', type: 'text' },
        { name: 'clothingStyle', label: 'Clothing Style', type: 'text' },
      ],
    },
  },
  nodes: [
    {
      id: 'edit-prompt',
      type: 'prompt-builder',
      inputs: {
        clothingStyle: '$input.clothingStyle',
        closetType: '$input.closetType',
      },
      config: {
        template: 'Add neatly arranged clothes to this {{closetType}} in a {{clothingStyle}} style.',
      },
    },
    {
      id: 'closet-staged-image',
      type: 'image-edit',
      inputs: {
        imageUrl: '$input.image1Url',
        editPrompt: 'edit-prompt.prompt',
      },
      config: {
        provider: 'runway',
      },
    },
    {
      id: 'motion-prompt',
      type: 'prompt-builder',
      inputs: {
        closetType: '$input.closetType',
      },
      config: {
        template: 'Smoothly transition from empty {{closetType}} to staged version, highlighting space.',
      },
    },
    {
      id: 'closet-transition-video',
      type: 'image-pair-to-video',
      inputs: {
        image1Url: '$input.image1Url',
        image2Url: 'closet-staged-image.imageUrl',
        motionPrompt: 'motion-prompt.prompt',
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

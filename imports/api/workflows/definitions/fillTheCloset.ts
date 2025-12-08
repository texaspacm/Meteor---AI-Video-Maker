/**
 * Fill The Closet
 *
 * 1) Gemini vision: analyze closet photo and craft a fill-closet prompt
 * 2) Gemini image-to-image: apply the prompt to fill the closet
 * 3) Luma ray-2: transition from original to filled closet
 */

export const fillTheCloset = {
  id: 'fill-the-closet',
  meta: {
    label: 'Fill The Closet (Gemini + Luma)',
    description: 'Analyze a closet photo, fill it with clothes, then create a transition video.',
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
          name: 'userPrompt',
          label: 'Style Notes (optional)',
          type: 'textarea',
          default: 'Style it for a high-end interior design magazine with coordinated outfits.',
        },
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
          options: ['720p', '1080p'],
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
    // Step 1: Analyze closet to craft a fill prompt
    {
      id: 'analyze-closet',
      type: 'gemini-image-analyzer',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt:
          "Analyze this closet photo and write a concise prompt to fill it with coordinated clothes, shoes, and accessories, ready for a professional interior design magazine. Keep it tasteful and realistic.",
        systemPrompt:
          'You are an expert visual stylist for high-end interior design magazines. Keep results photorealistic.',
      },
      config: {
        model: 'gemini-2.5-flash-lite',
        maxTokens: 200,
        temperature: 0.7,
      },
    },

    // Step 2: Fill the closet using Gemini image-to-image
    {
      id: 'fill-closet-image',
      type: 'gemini-image-fill',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'analyze-closet.text',
        systemPrompt:
          'You are an expert visual editor. Fill the closet realistically with coordinated clothes, shoes, and accessories.',
      },
      config: {
        model: 'gemini-2.5-flash-image',
        maxTokens: 200,
        temperature: 0.7,
      },
    },

    // Step 3: Transition video original -> filled
    {
      id: 'closet-transition-video',
      type: 'image-pair-to-video',
      inputs: {
        image1Url: '$input.imageUrl',
        image2Url: 'fill-closet-image.imageUrl',
        motionPrompt:
          'Smooth, elegant transition from the empty/original closet to the professionally filled closet. Gentle camera move suitable for an interior design magazine feature.',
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



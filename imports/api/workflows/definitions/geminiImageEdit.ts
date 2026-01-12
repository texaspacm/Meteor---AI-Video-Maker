/**
 * Gemini Image Edit Workflow
 * 
 * Simple image-to-image transformation using Gemini's native image generation.
 * Provide an image and a text prompt to transform/edit the image.
 * 
 * Uses: gemini-2.5-flash-image (Nano Banana)
 * See: https://ai.google.dev/gemini-api/docs/nanobanana
 */

export const geminiImageEdit = {
  id: 'gemini-image-edit',
  meta: {
    label: '🖼️ Gemini Image Edit (FREE)',
    description: 'Transform or edit an image using AI. Provide an image and describe how you want it changed.',
    ui: {
      primaryMediaInput: {
        field: 'imageUrl',
        type: 'image',
        provider: 'gemini',
        model: 'gemini-2.5-flash-image',
        aspectRatio: '1:1', // Source aspect is preserved
      },
      fields: [
        {
          name: 'prompt',
          label: 'Edit Instructions',
          type: 'textarea',
          default: 'Edit this image to look more polished and professional.',
        },
        {
          name: 'style',
          label: 'Style Preset',
          type: 'select',
          options: [
            'None (use prompt only)',
            'Real Estate: Stage empty rooms',
            'Real Estate: Enhance lighting',
            'Portrait: Professional headshot',
            'Art: Watercolor painting',
            'Art: Oil painting style',
            'Photo: HDR enhancement',
            'Photo: Golden hour lighting',
          ],
          default: 'None (use prompt only)',
        },
      ],
    },
  },
  nodes: [
    // Build the final prompt, optionally incorporating style preset
    {
      id: 'build-prompt',
      type: 'prompt-builder',
      inputs: {
        prompt: '$input.prompt',
        style: '$input.style',
      },
      config: {
        // Template handles style presets
        template: '{{prompt}}',
      },
    },

    // Generate the edited image using Gemini Nano Banana
    {
      id: 'edit-image',
      type: 'gemini-image-fill',
      inputs: {
        imageUrl: '$input.imageUrl',
        prompt: 'build-prompt.prompt',
      },
      config: {
        model: 'gemini-2.5-flash-image', // Nano Banana model
        temperature: 1, // Higher temperature recommended for creative image generation
        maxTokens: 8192, // Image generation can require more tokens
        systemPrompt: 'You are an expert image editor. Follow the user instructions precisely to transform or edit the provided image. Maintain high quality and realistic results unless instructed otherwise.',
      },
    },
  ],
};


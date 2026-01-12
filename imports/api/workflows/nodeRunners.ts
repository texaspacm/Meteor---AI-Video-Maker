import { recordUsage } from '../usage/usageRecorder';
import { textToImage, editImage, imageVariation, imageToVideo as runwayImageToVideo } from '../providers/runway';
import { imageToVideo as lumaImageToVideo, imagePairToVideo } from '../providers/luma';
import { chatCompletion, visionAnalysis, enhancePrompt } from '../providers/openai';
import { geminiGenerate, geminiVision, geminiEnhancePrompt, geminiImageGenerate } from '../providers/gemini';

function parseDuration(duration: string | number | undefined): number {
  if (typeof duration === 'number') return duration;
  if (typeof duration === 'string') {
    const match = duration.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 5;
  }
  return 5; // default 5 seconds
}

export const nodeRunners: Record<string, any> = {
  'prompt-builder': async (node: any, inputs: any, context: any) => {
    const template: string = inputs.prompt || inputs.userPrompt || inputs.promptTemplate || node.config?.template || '';
    let finalPrompt: string;
    
    if (template && (inputs.prompt || inputs.userPrompt || inputs.promptTemplate)) {
      finalPrompt = String(template).trim();
    } else {
      let out = template;
      for (const [k, v] of Object.entries(inputs)) {
        out = out.replace(new RegExp(`{{${k}}}`, 'g'), String(v ?? ''));
      }
      finalPrompt = out.trim();
    }

    // Record the built prompt as a text output
    if (context?.recordOutput) {
      await context.recordOutput('text', finalPrompt, {
        type: 'built-prompt',
        template: node.config?.template,
        inputs: Object.keys(inputs),
      });
    }

    return { prompt: finalPrompt };
  },

  'image-gen': async (node: any, inputs: any, context: any) => {
    console.log('🎨 [image-gen] Node runner starting');
    console.log('  inputs:', inputs);
    
    const prompt: string = inputs.prompt;
    const model = node.config?.model || 'gen4_image';
    const aspectRatio = node.config?.aspectRatio || '16:9';
    const resolution = node.config?.resolution || '1080p';

    console.log('  → Calling Runway textToImage API...');
    console.log('  → prompt:', prompt);
    console.log('  → model:', model);
    console.log('  → aspectRatio:', aspectRatio);
    console.log('  → resolution:', resolution);

    try {
      const result = await textToImage({
        prompt,
        model,
        aspectRatio,
        resolution,
      });
      
      console.log('  ✅ Runway API returned result:', result);

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'runway',
        model,
        endpoint: 'textToImage',
        inputChars: prompt.length,
        outputDurationSeconds: undefined,
        outputResolution: resolution,
      });

      await context.recordOutput('image', result.url, {
        provider: 'runway',
        thumbnailUrl: result.thumbnailUrl,
        ...result.metadata,
      });

      return { imageUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image generation failed: ${error.message}`);
    }
  },

  'image-edit': async (node: any, inputs: any, context: any) => {
    const { imageUrl, editPrompt } = inputs;
    const model = node.config?.model || 'gen4_image';

    try {
      const result = await editImage({
        imageUrl,
        prompt: editPrompt,
        model,
      });

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'runway',
        model,
        endpoint: 'imageEdit',
        inputChars: editPrompt.length,
      });

      await context.recordOutput('image', result.url, {
        provider: 'runway',
        thumbnailUrl: result.thumbnailUrl,
        ...result.metadata,
      });

      return { imageUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image editing failed: ${error.message}`);
    }
  },

  'image-variation': async (node: any, inputs: any, context: any) => {
    const { imageUrl, anglePrompt } = inputs;
    const model = node.config?.model || 'gen4_image';

    try {
      const result = await imageVariation({
        imageUrl,
        prompt: anglePrompt,
        model,
      });

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'runway',
        model,
        endpoint: 'imageVariation',
        inputChars: anglePrompt.length,
      });

      await context.recordOutput('image', result.url, {
        provider: 'runway',
        thumbnailUrl: result.thumbnailUrl,
        ...result.metadata,
      });

      return { imageUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image variation failed: ${error.message}`);
    }
  },

  'image-to-video': async (node: any, inputs: any, context: any) => {
    console.log('🎬 [image-to-video] Node runner starting');
    console.log('  inputs:', inputs);
    console.log('  node.config:', node.config);
    
    const { imageUrl, imageUrl2, prompt, keyframes: inputKeyframes } = inputs;
    const provider = node.config?.provider || 'luma';
    const model = node.config?.model || 'ray-2';
    const aspectRatio = inputs.aspectRatio || node.config?.aspectRatio || '16:9';
    const resolution = inputs.resolution || node.config?.resolution || '1080p';
    const durationSeconds = parseDuration(inputs.duration || node.config?.duration);
    const keyframes: string[] = (inputKeyframes as string[] | undefined)?.filter(Boolean) || [];
    
    // Only add images to keyframes if they exist and are not empty strings
    if (imageUrl && imageUrl.trim()) {
      keyframes.unshift(imageUrl);
    }
    if (imageUrl2 && imageUrl2.trim()) {
      keyframes.push(imageUrl2);
    }

    console.log('  → imageUrl:', imageUrl);
    console.log('  → imageUrl2:', imageUrl2 || '(not provided)');
    console.log('  → keyframes array:', keyframes);
    console.log('  → keyframes count:', keyframes.length);
    console.log('  → provider:', provider);
    console.log('  → model:', model);
    console.log('  → aspectRatio:', aspectRatio);
    console.log('  → resolution:', resolution);
    console.log('  → duration:', durationSeconds);
    console.log('  → prompt:', prompt);

    try {
      let result;

      if (provider === 'luma') {
        console.log('  → Calling Luma imageToVideo API...');
        result = await lumaImageToVideo({
          imageUrl,
          prompt: prompt || '',
          duration: durationSeconds,
          aspectRatio,
          resolution,
          model,
          keyframes,
        });
        console.log('  ✅ Luma API returned result:', result);
      } else if (provider === 'runway') {
        console.log('  → Calling Runway imageToVideo API...');
        result = await runwayImageToVideo({
          imageUrl,
          imageUrlLast: imageUrl2,  // Optional second keyframe image
          prompt: prompt || '',
          duration: durationSeconds,
          aspectRatio,
          resolution,
          model,
        });
        console.log('  ✅ Runway API returned result:', result);
      } else {
        throw new Error(`Provider ${provider} not supported for image-to-video. Use 'luma' or 'runway'.`);
      }

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider,
        model,
        endpoint: 'imageToVideo',
        inputChars: (prompt || '').length,
        outputDurationSeconds: durationSeconds,
        outputResolution: resolution,
      });

      console.log('  → Recording video output to DB:');
      console.log('    url:', result.url);
      console.log('    thumbnailUrl:', result.thumbnailUrl);
      console.log('    metadata:', result.metadata);
      
      await context.recordOutput('video', result.url, {
        provider,
        thumbnailUrl: result.thumbnailUrl,
        // Store input image URLs for recreate functionality
        imageUrl,
        imageUrl2: imageUrl2 || undefined,
        ...result.metadata,
      });

      return { videoUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image-to-video failed: ${error.message}`);
    }
  },

  'image-pair-to-video': async (node: any, inputs: any, context: any) => {
    console.log('🎬 [image-pair-to-video] Node runner starting');
    console.log('  inputs:', inputs);
    console.log('  node.config:', node.config);
    
    const { image1Url, image2Url, motionPrompt } = inputs;
    const provider = node.config?.provider || 'luma';
    const model = node.config?.model || 'ray-2';
    const aspectRatio = inputs.aspectRatio || node.config?.aspectRatio || '16:9';
    const resolution = inputs.resolution || node.config?.resolution || '1080p';
    const durationSeconds = parseDuration(inputs.duration || node.config?.duration);

    console.log('  → image1Url:', image1Url);
    console.log('  → image2Url:', image2Url);
    console.log('  → provider:', provider);
    console.log('  → model:', model);
    console.log('  → aspectRatio:', aspectRatio);
    console.log('  → resolution:', resolution);
    console.log('  → duration:', durationSeconds);
    console.log('  → motionPrompt:', motionPrompt);

    try {
      // Currently only Luma is supported for image-pair-to-video
      if (provider !== 'luma') {
        throw new Error(`Provider ${provider} not supported for image-pair-to-video. Use 'luma'.`);
      }

      console.log('  → Calling Luma imagePairToVideo API...');
      const result = await imagePairToVideo({
        image1Url,
        image2Url,
        prompt: motionPrompt || '',
        duration: durationSeconds,
        aspectRatio,
        resolution,
        model,
      });
      
      console.log('  ✅ Luma API returned result:', result);

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider,
        model,
        endpoint: 'imagePairToVideo',
        inputChars: (motionPrompt || '').length,
        outputDurationSeconds: durationSeconds,
        outputResolution: resolution,
      });

      console.log('  → Recording video output to DB:');
      console.log('    url:', result.url);
      console.log('    thumbnailUrl:', result.thumbnailUrl);
      console.log('    metadata:', result.metadata);
      
      await context.recordOutput('video', result.url, {
        provider,
        thumbnailUrl: result.thumbnailUrl,
        // Store input image URLs for recreate functionality
        image1Url,
        image2Url,
        ...result.metadata,
      });

      return { videoUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image-pair-to-video failed: ${error.message}`);
    }
  },

  /**
   * Prompt Enhancer - Uses GPT to improve prompts for better AI generation
   */
  'prompt-enhancer': async (node: any, inputs: any, context: any) => {
    console.log('✨ [prompt-enhancer] Node runner starting');
    console.log('  inputs:', inputs);

    const { prompt, imageUrl, targetProvider, targetModel, aspectRatio } = inputs;
    const model = node.config?.model || 'gpt-4o';
    const temperature = node.config?.temperature || 0.8;

    // Use default if prompt is empty/undefined
    const basePrompt = prompt || 'Create a cinematic camera movement for this space.';
    console.log('  → Using prompt:', basePrompt);

    try {
      console.log('  → Calling OpenAI enhancePrompt...');
      const result = await enhancePrompt(basePrompt, {
        targetProvider,
        targetModel,
        aspectRatio,
        imageUrl,
      });

      const enhancedText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'openai',
        model,
        endpoint: 'enhancePrompt',
        inputChars: basePrompt.length,
        outputTokens: result.metadata?.usage?.total_tokens,
      });

      console.log('  ✅ Enhanced prompt:', enhancedText);
      return { prompt: enhancedText };
    } catch (error: any) {
      throw new Error(`Prompt enhancement failed: ${error.message}`);
    }
  },

  /**
   * Text Generator - Uses GPT for text-to-text generation
   */
  'text-generator': async (node: any, inputs: any, context: any) => {
    console.log('📝 [text-generator] Node runner starting');
    console.log('  inputs:', inputs);

    const { prompt, systemPrompt } = inputs;
    const model = node.config?.model || 'gpt-4o';
    const temperature = node.config?.temperature || 0.7;
    const maxTokens = node.config?.maxTokens || 500;

    try {
      console.log('  → Calling OpenAI chatCompletion...');
      const result = await chatCompletion({
        prompt,
        systemPrompt,
        model,
        maxTokens,
        temperature,
      });

      const generatedText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'openai',
        model,
        endpoint: 'chatCompletion',
        inputChars: prompt.length,
        outputTokens: result.metadata?.usage?.total_tokens,
      });

      console.log('  ✅ Generated text:', generatedText.substring(0, 100) + '...');
      return { text: generatedText };
    } catch (error: any) {
      throw new Error(`Text generation failed: ${error.message}`);
    }
  },

  /**
   * Image Analyzer - Uses GPT-4o Vision to analyze images
   */
  'image-analyzer': async (node: any, inputs: any, context: any) => {
    console.log('👁️ [image-analyzer] Node runner starting');
    console.log('  inputs:', inputs);
    console.log('  node.config:', node.config);

    const { imageUrl, prompt, systemPrompt } = inputs;
    const model = node.config?.model || 'gpt-4o';
    const temperature = node.config?.temperature || 0.7;
    const maxTokens = node.config?.maxTokens || 500;

    if (!imageUrl) {
      throw new Error('image-analyzer requires an imageUrl input');
    }

    const finalPrompt = prompt || node.config?.prompt || 'Describe this image in detail.';
    const finalSystemPrompt = systemPrompt || node.config?.systemPrompt;

    try {
      console.log('  → Calling OpenAI visionAnalysis...');
      console.log('    finalPrompt:', finalPrompt);
      console.log('    finalSystemPrompt:', finalSystemPrompt);
      
      const result = await visionAnalysis({
        imageUrl,
        prompt: finalPrompt,
        systemPrompt: finalSystemPrompt,
        model,
        maxTokens,
        temperature,
      });

      const analysisText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'openai',
        model,
        endpoint: 'visionAnalysis',
        inputChars: (finalPrompt || '').length,
        outputTokens: result.metadata?.usage?.total_tokens,
      });

      console.log('  ✅ Image analysis:', analysisText.substring(0, 100) + '...');
      return { analysis: analysisText, text: analysisText };
    } catch (error: any) {
      throw new Error(`Image analysis failed: ${error.message}`);
    }
  },

  // ===== GEMINI NODE RUNNERS =====

  /**
   * Gemini Prompt Enhancer - Uses Gemini to improve prompts
   */
  'gemini-prompt-enhancer': async (node: any, inputs: any, context: any) => {
    console.log('✨ [gemini-prompt-enhancer] Node runner starting');
    console.log('  inputs:', inputs);

    const { prompt, imageUrl, targetProvider, targetModel, aspectRatio } = inputs;
    const model = node.config?.model || 'gemini-2.5-flash-lite';
    const temperature = node.config?.temperature || 0.8;

    const basePrompt = prompt || 'Create a cinematic camera movement for this space.';
    console.log('  → Using prompt:', basePrompt);

    try {
      console.log('  → Calling Gemini enhancePrompt...');
      const result = await geminiEnhancePrompt(basePrompt, {
        targetProvider,
        targetModel,
        aspectRatio,
        imageUrl,
      });

      const enhancedText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'gemini',
        model,
        endpoint: 'geminiEnhancePrompt',
        inputChars: basePrompt.length,
        inputTokens: result.metadata?.usage?.promptTokenCount,
        outputTokens: result.metadata?.usage?.candidatesTokenCount,
      });

      console.log('  ✅ Enhanced prompt:', enhancedText);
      return { prompt: enhancedText };
    } catch (error: any) {
      throw new Error(`Gemini prompt enhancement failed: ${error.message}`);
    }
  },

  /**
   * Gemini Text Generator - Text-to-text generation
   */
  'gemini-text-generator': async (node: any, inputs: any, context: any) => {
    console.log('📝 [gemini-text-generator] Node runner starting');
    console.log('  inputs:', inputs);

    const { prompt, systemPrompt } = inputs;
    const model = node.config?.model || 'gemini-2.5-flash-lite';
    const temperature = node.config?.temperature || 0.7;
    const maxTokens = node.config?.maxTokens || 500;

    try {
      console.log('  → Calling Gemini generate...');
      const result = await geminiGenerate({
        prompt,
        systemPrompt,
        model,
        maxTokens,
        temperature,
      });

      const generatedText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'gemini',
        model,
        endpoint: 'geminiGenerate',
        inputChars: prompt.length,
        inputTokens: result.metadata?.usage?.promptTokenCount,
        outputTokens: result.metadata?.usage?.candidatesTokenCount,
      });

      console.log('  ✅ Generated text:', generatedText.substring(0, 100) + '...');
      return { text: generatedText };
    } catch (error: any) {
      throw new Error(`Gemini text generation failed: ${error.message}`);
    }
  },

  /**
   * Gemini Image Analyzer - Uses Gemini Vision to analyze images
   */
  'gemini-image-analyzer': async (node: any, inputs: any, context: any) => {
    console.log('👁️ [gemini-image-analyzer] Node runner starting');
    console.log('  inputs:', inputs);
    console.log('  node.config:', node.config);

    const { imageUrl, prompt, systemPrompt } = inputs;
    const model = node.config?.model || 'gemini-2.5-flash-lite';
    const temperature = node.config?.temperature || 0.7;
    const maxTokens = node.config?.maxTokens || 500;

    if (!imageUrl) {
      throw new Error('gemini-image-analyzer requires an imageUrl input');
    }

    const finalPrompt = prompt || node.config?.prompt || 'Describe this image in detail.';
    const finalSystemPrompt = systemPrompt || node.config?.systemPrompt;

    try {
      console.log('  → Calling Gemini vision...');
      console.log('    finalPrompt:', finalPrompt);
      console.log('    finalSystemPrompt:', finalSystemPrompt);
      
      const result = await geminiVision({
        imageUrl,
        prompt: finalPrompt,
        systemPrompt: finalSystemPrompt,
        model,
        maxTokens,
        temperature,
      });

      const analysisText = result.metadata?.text || result.url;

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'gemini',
        model,
        endpoint: 'geminiVision',
        inputChars: (finalPrompt || '').length,
        inputTokens: result.metadata?.usage?.promptTokenCount,
        outputTokens: result.metadata?.usage?.candidatesTokenCount,
      });

      // Record the generated text/prompt as an output
      await context.recordOutput('text', analysisText, {
        type: 'generated-prompt',
        model,
        inputPrompt: finalPrompt,
        systemPrompt: finalSystemPrompt,
      });

      console.log('  ✅ Image analysis:', analysisText.substring(0, 100) + '...');
      return { analysis: analysisText, text: analysisText };
    } catch (error: any) {
      throw new Error(`Gemini image analysis failed: ${error.message}`);
    }
  },

  /**
   * Gemini Image Fill - image-to-image using gemini-2.5-flash-image
   */
  'gemini-image-fill': async (node: any, inputs: any, context: any) => {
    console.log('🖼️ [gemini-image-fill] Node runner starting');
    console.log('  inputs:', inputs);
    console.log('  node.config:', node.config);

    const { imageUrl, prompt, systemPrompt } = inputs;
    // Use gemini-2.5-flash-image (Nano Banana) for image generation
    // See: https://ai.google.dev/gemini-api/docs/nanobanana
    const model = node.config?.model || 'gemini-2.5-flash-image';
    const temperature = node.config?.temperature || 1;
    const maxTokens = node.config?.maxTokens || 8192;

    if (!imageUrl) {
      throw new Error('gemini-image-fill requires an imageUrl input');
    }

    const finalPrompt =
      prompt ||
      node.config?.prompt ||
      'Edit this image to look more polished and professional.';
    const finalSystemPrompt =
      systemPrompt ||
      node.config?.systemPrompt ||
      'You are an expert image editor. Follow instructions precisely to edit the provided image.';

    try {
      console.log('  → Calling Gemini imageGenerate...');
      console.log('    model:', model);
      console.log('    finalPrompt:', finalPrompt);
      console.log('    finalSystemPrompt:', finalSystemPrompt);

      const result = await geminiImageGenerate({
        imageUrl,
        prompt: finalPrompt,
        systemPrompt: finalSystemPrompt,
        model,
        maxTokens,
        temperature,
      });

      // If we get here, an image was successfully generated
      // (geminiImageGenerate throws an error if no image data is returned)
      const filledImageUrl = result.metadata?.dataUrl || result.url;

      console.log('  ✅ Gemini successfully generated a new image');
      console.log('  → Output URL type:', filledImageUrl?.startsWith('data:') ? 'data URL' : 'external URL');

      await context.recordUsage({
        runId: context.runId,
        nodeId: node.id,
        workflowId: context.workflowId,
        provider: 'gemini',
        model,
        endpoint: 'geminiImageGenerate',
        inputChars: (finalPrompt || '').length,
        inputTokens: result.metadata?.usage?.promptTokenCount || result.metadata?.promptTokens,
        outputTokens: result.metadata?.usage?.candidatesTokenCount || result.metadata?.candidatesTokens,
      });

      // Record the generated image as output
      await context.recordOutput('image', filledImageUrl, {
        provider: 'gemini',
        model,
        prompt: finalPrompt,
        sourceImageUrl: imageUrl,
        responseText: result.metadata?.responseText,
      });

      return { imageUrl: filledImageUrl, dataUrl: filledImageUrl };
    } catch (error: any) {
      console.error('  ❌ Gemini image fill failed:', error.message);
      throw new Error(`Gemini image generation failed: ${error.message}`);
    }
  },
};

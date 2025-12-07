import { recordUsage } from '../usage/usageRecorder';
import { textToImage, editImage, imageVariation } from '../providers/runway';
import { imageToVideo, imagePairToVideo } from '../providers/luma';

function parseDuration(duration: string | number | undefined): number {
  if (typeof duration === 'number') return duration;
  if (typeof duration === 'string') {
    const match = duration.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 5;
  }
  return 5; // default 5 seconds
}

export const nodeRunners: Record<string, any> = {
  'prompt-builder': async (node: any, inputs: any) => {
    const template: string = node.config?.template || '';
    let out = template;
    for (const [k, v] of Object.entries(inputs)) {
      out = out.replace(new RegExp(`{{${k}}}`, 'g'), String(v ?? ''));
    }
    return { prompt: out.trim() };
  },

  'image-gen': async (node: any, inputs: any, context: any) => {
    const prompt: string = inputs.prompt;
    const model = node.config?.model || 'gen4_image';
    const aspectRatio = node.config?.aspectRatio || '16:9';
    const resolution = node.config?.resolution || '1080p';

    try {
      const result = await textToImage({
        prompt,
        model,
        aspectRatio,
        resolution,
      });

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
    const { imageUrl, imageUrl2, prompt, keyframes: inputKeyframes } = inputs;
    const provider = node.config?.provider || 'luma';
    const model = node.config?.model || 'ray-2';
    const aspectRatio = inputs.aspectRatio || node.config?.aspectRatio || '16:9';
    const resolution = inputs.resolution || node.config?.resolution || '1080p';
    const durationSeconds = parseDuration(inputs.duration || node.config?.duration);
    const keyframes: string[] = (inputKeyframes as string[] | undefined)?.filter(Boolean) || [];
    if (imageUrl) keyframes.unshift(imageUrl);
    if (imageUrl2) keyframes.push(imageUrl2);

    try {
      // Currently only Luma is supported for image-to-video
      if (provider !== 'luma') {
        throw new Error(`Provider ${provider} not supported for image-to-video. Use 'luma'.`);
      }

      const result = await imageToVideo({
        imageUrl,
        prompt: prompt || '',
        duration: durationSeconds,
        aspectRatio,
        resolution,
        model,
        keyframes,
      });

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

      await context.recordOutput('video', result.url, {
        provider,
        thumbnailUrl: result.thumbnailUrl,
        ...result.metadata,
      });

      return { videoUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image-to-video failed: ${error.message}`);
    }
  },

  'image-pair-to-video': async (node: any, inputs: any, context: any) => {
    const { image1Url, image2Url, motionPrompt } = inputs;
    const provider = node.config?.provider || 'luma';
    const model = node.config?.model || 'ray-2';
    const aspectRatio = inputs.aspectRatio || node.config?.aspectRatio || '16:9';
    const resolution = inputs.resolution || node.config?.resolution || '1080p';
    const durationSeconds = parseDuration(inputs.duration || node.config?.duration);

    try {
      // Currently only Luma is supported for image-pair-to-video
      if (provider !== 'luma') {
        throw new Error(`Provider ${provider} not supported for image-pair-to-video. Use 'luma'.`);
      }

      const result = await imagePairToVideo({
        image1Url,
        image2Url,
        prompt: motionPrompt || '',
        duration: durationSeconds,
        aspectRatio,
        resolution,
        model,
      });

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

      await context.recordOutput('video', result.url, {
        provider,
        thumbnailUrl: result.thumbnailUrl,
        ...result.metadata,
      });

      return { videoUrl: result.url };
    } catch (error: any) {
      throw new Error(`Image-pair-to-video failed: ${error.message}`);
    }
  },
};

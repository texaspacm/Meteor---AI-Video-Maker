/// <reference path="../../../types/meteor.d.ts" />
import { Meteor } from 'meteor/meteor';
import { getProviderConfig } from './config';
import type {
  ImageGenerationOptions,
  ImageEditOptions,
  ImageVariationOptions,
  ProviderResponse,
  ProviderError,
} from './types';

async function getRunwayConfig() {
  const cfg = await getProviderConfig('runway');
  const defaultModel = cfg.models.find(m => m.enabled)?.id || 'gen4_image';
  const modelCfg = cfg.models.find(m => m.id === defaultModel);

  if (!cfg.apiKey) {
    throw new Error('RUNWAY_API_KEY not configured. Set it in environment variables, Meteor.settings.runway.apiKey, or Providers config.');
  }

  return {
    apiKey: cfg.apiKey,
    baseUrl: cfg.baseUrl || 'https://api.runwayml.com/v1',
    defaultModel,
    defaultAspectRatio: modelCfg?.defaultAspectRatio || '16:9',
    defaultResolution: modelCfg?.defaultResolution || '1080p',
  };
}

async function makeRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const cfg = await getRunwayConfig();
  const url = `${cfg.baseUrl}${endpoint}`;

  if ((options.method || 'GET').toString().toUpperCase() === 'POST') {
    try {
      const bodyPreview =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      console.log('[Runway API] POST', url, 'body:', bodyPreview);
    } catch {
      // best-effort logging; ignore serialization errors
    }
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
      'X-Runway-Version': '2024-11-06',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error: ProviderError = new Error(
      `Runway API error: ${response.status} ${response.statusText}`
    ) as ProviderError;
    error.statusCode = response.status;
    error.provider = 'runway';
    error.endpoint = endpoint;
    
    try {
      const errorData = await response.json();
      error.message = errorData.error?.message || error.message;
    } catch {
      // Ignore JSON parse errors
    }
    
    throw error;
  }

  return response.json();
}

/**
 * Generate an image from text prompt using Runway
 */
export async function textToImage(
  options: ImageGenerationOptions
): Promise<ProviderResponse> {
  const cfg = await getRunwayConfig();
  const {
    prompt,
    aspectRatio = cfg.defaultAspectRatio,
    resolution = cfg.defaultResolution,
    model = cfg.defaultModel,
  } = options;

  const response = await makeRequest('/images/generations', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      aspect_ratio: aspectRatio,
      resolution,
      model,
    }),
  });

  // Runway API typically returns: { image_url: string, ... }
  // Adjust based on actual API response structure
  return {
    url: response.image_url || response.url || response.data?.[0]?.url,
    thumbnailUrl: response.thumbnail_url,
    metadata: {
      model,
      aspectRatio,
      resolution,
      ...response,
    },
  };
}

/**
 * Edit an existing image using Runway
 */
export async function editImage(
  options: ImageEditOptions
): Promise<ProviderResponse> {
  const cfg = await getRunwayConfig();
  const { imageUrl, prompt, model = cfg.defaultModel } = options;

  const response = await makeRequest('/images/edit', {
    method: 'POST',
    body: JSON.stringify({
      image_url: imageUrl,
      prompt,
      model,
    }),
  });

  return {
    url: response.image_url || response.url || response.data?.[0]?.url,
    thumbnailUrl: response.thumbnail_url,
    metadata: {
      model,
      ...response,
    },
  };
}

/**
 * Generate a variation of an existing image using Runway
 */
export async function imageVariation(
  options: ImageVariationOptions
): Promise<ProviderResponse> {
  const cfg = await getRunwayConfig();
  const { imageUrl, prompt, model = cfg.defaultModel } = options;

  const response = await makeRequest('/images/variations', {
    method: 'POST',
    body: JSON.stringify({
      image_url: imageUrl,
      prompt,
      model,
    }),
  });

  return {
    url: response.image_url || response.url || response.data?.[0]?.url,
    thumbnailUrl: response.thumbnail_url,
    metadata: {
      model,
      ...response,
    },
  };
}

/**
 * Convert aspect ratio string to Runway-accepted format
 * Gen3 accepts: "1280:768", "768:1280"
 * Gen4 accepts: "1280:720", "720:1280", "1104:832", "832:1104", "960:960", "1584:672"
 */
function convertAspectRatioForRunway(aspectRatio: string, model: string): string {
  // Gen4 models use different ratio values
  const isGen4 = model.startsWith('gen4');
  
  if (isGen4) {
    const gen4RatioMap: Record<string, string> = {
      '16:9': '1280:720',
      '9:16': '720:1280',
      '1:1': '960:960',
      '4:5': '832:1104',
      '21:9': '1584:672',
    };
    return gen4RatioMap[aspectRatio] || '1280:720';
  }
  
  // Gen3 models
  const gen3RatioMap: Record<string, string> = {
    '16:9': '1280:768',
    '9:16': '768:1280',
    '1:1': '1280:768',   // Gen3 doesn't support 1:1, default to landscape
    '4:5': '768:1280',   // Gen3 doesn't support 4:5, use portrait
    '21:9': '1280:768',  // Gen3 doesn't support 21:9, use landscape
  };
  return gen3RatioMap[aspectRatio] || '1280:768';
}

/**
 * Generate video from image(s) using Runway (Gen-3 Alpha or Gen-4 Turbo)
 * Supports single image (first frame) or two images (first and last frame keyframes)
 */
export async function imageToVideo(options: {
  imageUrl: string;
  imageUrlLast?: string;  // Optional second image for end keyframe
  prompt?: string;
  duration?: number;
  aspectRatio?: string;
  resolution?: string;
  model?: string;
}): Promise<ProviderResponse> {
  const cfg = await getRunwayConfig();
  const {
    imageUrl,
    imageUrlLast,
    prompt = '',
    duration = 5,
    aspectRatio = '16:9',
    resolution = '720p',
    model = 'gen3a_turbo',
  } = options;

  console.log('[Runway imageToVideo] Starting video generation');
  console.log('  imageUrl (first):', imageUrl);
  console.log('  imageUrlLast (last):', imageUrlLast || '(not provided)');
  console.log('  prompt:', prompt);
  console.log('  duration:', duration);
  console.log('  aspectRatio:', aspectRatio);
  console.log('  resolution:', resolution);
  console.log('  model:', model);

  const runwayRatio = convertAspectRatioForRunway(aspectRatio, model);
  console.log('  runwayRatio:', runwayRatio);

  // Gen4 only supports single keyframe, Gen3 supports first + last keyframes
  const isGen4 = model.startsWith('gen4');
  
  // Build promptImage array with first frame, and optionally last frame (Gen3 only)
  const promptImage: Array<{ uri: string; position: 'first' | 'last' }> = [
    { uri: imageUrl, position: 'first' },
  ];
  
  if (imageUrlLast && !isGen4) {
    // Only add second keyframe for Gen3 models
    promptImage.push({ uri: imageUrlLast, position: 'last' });
    console.log('  Using two keyframes (first + last)');
  } else if (imageUrlLast && isGen4) {
    console.log('  ⚠️ Gen4 does not support two keyframes - using first image only');
  } else {
    console.log('  Using single keyframe (first only)');
  }

  // Step 1: Create the video generation task
  const createResponse = await makeRequest('/image_to_video', {
    method: 'POST',
    body: JSON.stringify({
      promptText: prompt,
      promptImage,
      model: model,
      ratio: runwayRatio,
      duration: duration,
    }),
  });

  const taskId = createResponse.id;
  console.log('[Runway imageToVideo] Task created:', taskId);

  // Step 2: Poll for completion
  let attempts = 0;
  const maxAttempts = 120; // 10 minutes max (5 sec intervals)
  
  while (attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
    attempts++;

    const statusResponse = await makeRequest(`/tasks/${taskId}`, {
      method: 'GET',
    });

    console.log(`[Runway imageToVideo] Poll ${attempts}: status=${statusResponse.status}`);

    if (statusResponse.status === 'SUCCEEDED') {
      const videoUrl = statusResponse.output?.[0] || statusResponse.artifacts?.[0]?.url;
      console.log('[Runway imageToVideo] ✅ Video generation completed');
      console.log('  videoUrl:', videoUrl);

      return {
        url: videoUrl,
        thumbnailUrl: statusResponse.thumbnailUrl || imageUrl,
        metadata: {
          provider: 'runway',
          model,
          aspectRatio,
          resolution,
          duration: `${duration}s`,
          taskId,
          ...statusResponse,
        },
      };
    } else if (statusResponse.status === 'FAILED') {
      throw new Error(`Runway video generation failed: ${statusResponse.failure || 'Unknown error'}`);
    }
    
    // Continue polling if status is PENDING or RUNNING
  }

  throw new Error('Runway video generation timed out after 10 minutes');
}


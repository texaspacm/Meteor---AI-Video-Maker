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


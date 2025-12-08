/// <reference path="../../../types/meteor.d.ts" />
import { Meteor } from 'meteor/meteor';
import { getProviderConfig } from './config';
// Buffer is available in Node/Meteor runtime
declare const Buffer: any;
import type { ProviderResponse, ProviderError } from './types';

export interface GeminiGenerateOptions {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface GeminiVisionOptions {
  imageUrl: string;
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface GeminiImageGenerateOptions {
  imageUrl: string;
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

async function getGeminiConfig() {
  const cfg = await getProviderConfig('gemini');
  const defaultModel = cfg.models.find(m => m.enabled)?.id || 'gemini-2.5-flash-lite';

  if (!cfg.apiKey) {
    throw new Error(
      'GEMINI_API_KEY not configured. Get one at https://aistudio.google.com/app/apikey and set it in environment variables, Meteor.settings.gemini.apiKey, or Providers config.'
    );
  }

  return {
    apiKey: cfg.apiKey,
    baseUrl: cfg.baseUrl || 'https://generativelanguage.googleapis.com/v1',
    defaultModel,
  };
}

async function makeRequest(
  endpoint: string,
  body: any
): Promise<any> {
  const cfg = await getGeminiConfig();
  const url = `${cfg.baseUrl}/${endpoint}?key=${cfg.apiKey}`;

  console.log('[Gemini API] POST', url);
  console.log('[Gemini API] body:', JSON.stringify(body, null, 2));

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error: ProviderError = new Error(
      `Gemini API error: ${response.status} ${response.statusText}`
    ) as ProviderError;
    error.statusCode = response.status;
    error.provider = 'gemini';
    error.endpoint = endpoint;

    try {
      const errorData = await response.json();
      error.message = errorData.error?.message || error.message;
      console.error('[Gemini API] Error details:', errorData);
    } catch {
      // Ignore JSON parse errors
    }

    throw error;
  }

  return response.json();
}

/**
 * Generate text with Gemini (text-to-text)
 */
export async function geminiGenerate(
  options: GeminiGenerateOptions
): Promise<ProviderResponse> {
  const cfg = await getGeminiConfig();
  const {
    prompt,
    systemPrompt,
    model = cfg.defaultModel,
    maxTokens = 500,
    temperature = 0.7,
  } = options;

  console.log('[Gemini] generate starting');
  console.log('  model:', model);
  console.log('  prompt:', prompt ? prompt.substring(0, 100) + '...' : 'undefined');

  if (!prompt) {
    throw new Error('geminiGenerate requires a prompt parameter');
  }

  // Build contents array
  const parts: any[] = [];
  if (systemPrompt) {
    parts.push({ text: `System: ${systemPrompt}\n\nUser: ${prompt}` });
  } else {
    parts.push({ text: prompt });
  }

  const response = await makeRequest(`models/${model}:generateContent`, {
    contents: [{ parts }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
    },
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  console.log('[Gemini] generate result:', text.substring(0, 150) + '...');

  return {
    url: text,
    metadata: {
      model,
      usage: response.usageMetadata,
      text,
      ...response,
    },
  };
}

/**
 * Analyze image with Gemini Vision (image-to-text)
 */
export async function geminiVision(
  options: GeminiVisionOptions
): Promise<ProviderResponse> {
  const cfg = await getGeminiConfig();
  const {
    imageUrl,
    prompt,
    systemPrompt,
    model = 'gemini-2.5-flash-lite',
    maxTokens = 500,
    temperature = 0.7,
  } = options;

  console.log('[Gemini] vision starting');
  console.log('  model:', model);
  console.log('  imageUrl:', imageUrl ? imageUrl.substring(0, 100) + '...' : 'undefined');
  console.log('  prompt:', prompt);

  if (!prompt) {
    throw new Error('geminiVision requires a prompt parameter');
  }

  // Fetch the image and convert to base64
  let imageData: string;
  let mimeType = 'image/jpeg';

  try {
    console.log('[Gemini] Fetching image...');
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.status}`);
    }

    const contentType = imageResponse.headers.get('content-type');
    if (contentType) {
      mimeType = contentType;
    }

    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    imageData = buffer.toString('base64');
    console.log('[Gemini] Image fetched, size:', imageData.length, 'chars, mime:', mimeType);
  } catch (error: any) {
    throw new Error(`Failed to fetch image for Gemini: ${error.message}`);
  }

  // Build parts with system prompt if provided
  const textContent = systemPrompt
    ? `System: ${systemPrompt}\n\nUser: ${prompt}`
    : prompt;

  // Use inline_data with base64 (required for external images)
  const parts: any[] = [
    { text: textContent },
    {
      inline_data: {
        mime_type: mimeType,
        data: imageData,
      },
    },
  ];

  const response = await makeRequest(`models/${model}:generateContent`, {
    contents: [{ parts }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
    },
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  console.log('[Gemini] vision result:', text.substring(0, 150) + '...');

  return {
    url: text,
    metadata: {
      model,
      usage: response.usageMetadata,
      text,
      analyzedImageUrl: imageUrl,
      ...response,
    },
  };
}

/**
 * Image-to-image generation with Gemini (returns a new image)
 */
export async function geminiImageGenerate(
  options: GeminiImageGenerateOptions
): Promise<ProviderResponse> {
  const cfg = await getGeminiConfig();
  const {
    imageUrl,
    prompt,
    systemPrompt,
    model = 'gemini-2.5-flash-image',
    maxTokens = 300,
    temperature = 0.7,
  } = options;

  console.log('[Gemini] imageGenerate starting');
  console.log('  model:', model);
  console.log('  imageUrl:', imageUrl ? imageUrl.substring(0, 100) + '...' : 'undefined');
  console.log('  prompt:', prompt);

  if (!prompt) {
    throw new Error('geminiImageGenerate requires a prompt parameter');
  }
  if (!imageUrl) {
    throw new Error('geminiImageGenerate requires an imageUrl parameter');
  }

  // Fetch the image and convert to base64
  let imageData: string;
  let mimeType = 'image/jpeg';

  try {
    console.log('[Gemini] Fetching image for imageGenerate...');
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image: ${imageResponse.status}`);
    }

    const contentType = imageResponse.headers.get('content-type');
    if (contentType) {
      mimeType = contentType;
    }

    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    imageData = buffer.toString('base64');
    console.log('[Gemini] Image fetched, size:', imageData.length, 'chars, mime:', mimeType);
  } catch (error: any) {
    throw new Error(`Failed to fetch image for Gemini: ${error.message}`);
  }

  // Build parts with system prompt if provided
  const textContent = systemPrompt
    ? `System: ${systemPrompt}\\n\\nUser: ${prompt}`
    : prompt;

  const parts: any[] = [
    { text: textContent },
    {
      inline_data: {
        mime_type: mimeType,
        data: imageData,
      },
    },
  ];

  const response = await makeRequest(`models/${model}:generateContent`, {
    contents: [{ parts }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
    },
  });

  const imagePart = response.candidates?.[0]?.content?.parts?.find((p: any) => p?.inline_data?.data);
  const base64Image = imagePart?.inline_data?.data || '';
  const imageMime = imagePart?.inline_data?.mime_type || 'image/png';
  const dataUrl = base64Image ? `data:${imageMime};base64,${base64Image}` : '';

  console.log('[Gemini] imageGenerate result: got image data?', !!base64Image);

  return {
    url: dataUrl || imageUrl, // fallback to original if something went wrong
    metadata: {
      model,
      usage: response.usageMetadata,
      promptTokens: response.usageMetadata?.promptTokenCount,
      candidatesTokens: response.usageMetadata?.candidatesTokenCount,
      imageMime,
      dataUrl,
      ...response,
    },
  };
}

/**
 * Enhance a prompt using Gemini
 */
export async function geminiEnhancePrompt(
  userPrompt: string,
  context?: {
    targetProvider?: 'runway' | 'luma';
    targetModel?: string;
    aspectRatio?: string;
    imageUrl?: string;
  }
): Promise<ProviderResponse> {
  const targetInfo = context?.targetProvider
    ? `for ${context.targetProvider} ${context.targetModel || ''} (${context.aspectRatio || 'default aspect ratio'})`
    : '';

  const systemPrompt = `You are an expert at writing prompts for AI image and video generation models.
Your job is to enhance user prompts to get better results from ${context?.targetProvider || 'AI'} models.

Rules:
- Make prompts more specific and descriptive
- Add relevant technical details (camera angles, lighting, mood)
- Keep the user's core intent intact
- Output ONLY the enhanced prompt, no explanation
- Keep it concise (under 200 words)`;

  const enhancePromptText = context?.imageUrl
    ? `Analyze this image and enhance the following prompt ${targetInfo}:\n\n"${userPrompt}"\n\nProvide a detailed, specific prompt that will produce excellent results.`
    : `Enhance the following prompt ${targetInfo}:\n\n"${userPrompt}"\n\nMake it more specific and detailed for better AI generation results.`;

  console.log('[Gemini] enhancePrompt starting');
  console.log('  userPrompt:', userPrompt);
  console.log('  context:', context);

  // Use vision if image provided, otherwise text-only
  if (context?.imageUrl) {
    return await geminiVision({
      imageUrl: context.imageUrl,
      prompt: enhancePromptText,
      systemPrompt,
      temperature: 0.8,
      maxTokens: 300,
    });
  } else {
    return await geminiGenerate({
      prompt: enhancePromptText,
      systemPrompt,
      temperature: 0.8,
      maxTokens: 300,
    });
  }
}


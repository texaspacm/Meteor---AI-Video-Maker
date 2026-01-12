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
 * Uses gemini-2.5-flash-image (Nano Banana) for native image generation
 * See: https://ai.google.dev/gemini-api/docs/nanobanana
 */
export async function geminiImageGenerate(
  options: GeminiImageGenerateOptions
): Promise<ProviderResponse> {
  const cfg = await getGeminiConfig();
  const {
    imageUrl,
    prompt,
    systemPrompt,
    // Use gemini-2.5-flash-image (Nano Banana) for image generation
    // Alternative: gemini-3-pro-image-preview (Nano Banana Pro) for higher quality
    model = 'gemini-2.5-flash-image',
    maxTokens = 8192,
    temperature = 1,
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
    if (contentType && contentType.startsWith('image/')) {
      mimeType = contentType.split(';')[0]; // Remove charset if present
    }

    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    imageData = buffer.toString('base64');
    console.log('[Gemini] Image fetched, size:', imageData.length, 'chars, mime:', mimeType);
  } catch (error: any) {
    throw new Error(`Failed to fetch image for Gemini: ${error.message}`);
  }

  // Build the prompt for image editing
  const textContent = systemPrompt
    ? `${systemPrompt}\n\n${prompt}`
    : prompt;

  // For image generation, put the image first, then the text instruction
  const parts: any[] = [
    {
      inline_data: {
        mime_type: mimeType,
        data: imageData,
      },
    },
    { text: textContent },
  ];

  // Use v1beta endpoint for image generation capabilities
  const apiKey = cfg.apiKey;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  console.log('[Gemini] Making image generation request to v1beta API...');

  const requestBody = {
    contents: [{ parts }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
      // This is the key setting for image output!
      responseModalities: ['TEXT', 'IMAGE'],
    },
  };

  console.log('[Gemini API] POST', url.replace(apiKey, '***'));
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('[Gemini API] Error:', response.status, errorData);
    throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();

  // Look for image data in the response parts
  // Gemini can return either inline_data or inlineData format
  const responseParts = data.candidates?.[0]?.content?.parts || [];
  console.log('[Gemini] Response parts count:', responseParts.length);
  console.log('[Gemini] Response part types:', responseParts.map((p: any) => Object.keys(p)));

  const imagePart = responseParts.find((p: any) => 
    p?.inline_data?.data || p?.inlineData?.data
  );
  
  const base64Image = imagePart?.inline_data?.data || imagePart?.inlineData?.data || '';
  const imageMime = imagePart?.inline_data?.mime_type || imagePart?.inlineData?.mimeType || 'image/png';
  const dataUrl = base64Image ? `data:${imageMime};base64,${base64Image}` : '';

  // Also get any text response
  const textPart = responseParts.find((p: any) => p?.text);
  const responseText = textPart?.text || '';

  console.log('[Gemini] imageGenerate result:');
  console.log('  - got image data?', !!base64Image, base64Image ? `(${base64Image.length} chars)` : '');
  console.log('  - got text response?', !!responseText, responseText ? responseText.substring(0, 100) : '');

  if (!base64Image) {
    console.log('[Gemini] Full response structure:', JSON.stringify(data, null, 2).substring(0, 2000));
    
    // Check for specific error conditions
    const finishReason = data.candidates?.[0]?.finishReason;
    const safetyRatings = data.candidates?.[0]?.safetyRatings;
    const blockReason = data.promptFeedback?.blockReason;
    
    let errorMessage = 'Gemini did not return an image. ';
    
    if (blockReason) {
      errorMessage += `Prompt was blocked: ${blockReason}. `;
    }
    
    if (finishReason === 'SAFETY') {
      errorMessage += 'Content was filtered for safety reasons. ';
    } else if (finishReason === 'RECITATION') {
      errorMessage += 'Content was blocked due to recitation policy. ';
    } else if (finishReason && finishReason !== 'STOP') {
      errorMessage += `Finish reason: ${finishReason}. `;
    }
    
    // Check if there's a text response that might explain why
    if (responseText) {
      errorMessage += `Model response: "${responseText.substring(0, 200)}"`;
    } else {
      errorMessage += 'The model gemini-2.5-flash-image may not support image output for this request, or your API key may not have access to this feature.';
    }
    
    // Throw an error so the run is marked as failed
    const error: ProviderError = new Error(errorMessage) as ProviderError;
    error.provider = 'gemini';
    error.statusCode = 422; // Unprocessable - request was valid but couldn't generate image
    throw error;
  }

  return {
    url: dataUrl,
    metadata: {
      model,
      usage: data.usageMetadata,
      promptTokens: data.usageMetadata?.promptTokenCount,
      candidatesTokens: data.usageMetadata?.candidatesTokenCount,
      imageMime,
      dataUrl,
      responseText,
      imageGenerated: true,
      ...data,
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


/// <reference path="../../../types/meteor.d.ts" />
import { Meteor } from 'meteor/meteor';
import { getProviderConfig } from './config';
import type { ProviderResponse, ProviderError } from './types';

export interface ChatCompletionOptions {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface VisionAnalysisOptions {
  imageUrl: string;
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

async function getOpenAIConfig() {
  const cfg = await getProviderConfig('openai');
  const defaultModel = cfg.models.find(m => m.enabled)?.id || 'gpt-4o';

  if (!cfg.apiKey) {
    throw new Error(
      'OPENAI_API_KEY not configured. Set it in environment variables, Meteor.settings.openai.apiKey, or Providers config.'
    );
  }

  return {
    apiKey: cfg.apiKey,
    baseUrl: cfg.baseUrl || 'https://api.openai.com/v1',
    defaultModel,
  };
}

async function makeRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const cfg = await getOpenAIConfig();
  const url = `${cfg.baseUrl}${endpoint}`;

  if ((options.method || 'GET').toString().toUpperCase() === 'POST') {
    try {
      const bodyPreview =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      console.log('[OpenAI API] POST', url, 'body:', bodyPreview);
    } catch {
      // best-effort logging
    }
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error: ProviderError = new Error(
      `OpenAI API error: ${response.status} ${response.statusText}`
    ) as ProviderError;
    error.statusCode = response.status;
    error.provider = 'openai';
    error.endpoint = endpoint;

    try {
      const errorData = await response.json();
      error.message = errorData.error?.message || error.message;
      console.error('[OpenAI API] Error details:', errorData);
    } catch {
      // Ignore JSON parse errors
    }

    throw error;
  }

  return response.json();
}

/**
 * Generate text completion using OpenAI chat models (text-to-text)
 */
export async function chatCompletion(
  options: ChatCompletionOptions
): Promise<ProviderResponse> {
  const cfg = await getOpenAIConfig();
  const {
    prompt,
    systemPrompt = 'You are a helpful assistant.',
    model = cfg.defaultModel,
    maxTokens = 500,
    temperature = 0.7,
  } = options;

  console.log('[OpenAI] chatCompletion starting');
  console.log('  model:', model);
  console.log('  prompt:', prompt ? prompt.substring(0, 100) + '...' : 'undefined');

  if (!prompt) {
    throw new Error('chatCompletion requires a prompt parameter');
  }

  const response = await makeRequest('/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      max_tokens: maxTokens,
      temperature,
    }),
  });

  const text = response.choices?.[0]?.message?.content || '';
  console.log('[OpenAI] chatCompletion result:', text.substring(0, 150) + '...');

  return {
    url: text, // For text generation, we store the text in the URL field
    metadata: {
      model,
      usage: response.usage,
      finishReason: response.choices?.[0]?.finish_reason,
      text, // Also store in metadata
      ...response,
    },
  };
}

/**
 * Analyze image with vision model (image-to-text)
 */
export async function visionAnalysis(
  options: VisionAnalysisOptions
): Promise<ProviderResponse> {
  const cfg = await getOpenAIConfig();
  const {
    imageUrl,
    prompt,
    systemPrompt = 'You are a helpful assistant that analyzes images.',
    model = 'gpt-4o',
    maxTokens = 500,
    temperature = 0.7,
  } = options;

  console.log('[OpenAI] visionAnalysis starting');
  console.log('  model:', model);
  console.log('  imageUrl:', imageUrl ? imageUrl.substring(0, 100) + '...' : 'undefined');
  console.log('  prompt:', prompt);
  console.log('  systemPrompt:', systemPrompt);

  if (!prompt) {
    throw new Error('visionAnalysis requires a prompt parameter');
  }

  const response = await makeRequest('/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageUrl } },
          ],
        },
      ],
      max_tokens: maxTokens,
      temperature,
    }),
  });

  const text = response.choices?.[0]?.message?.content || '';
  console.log('[OpenAI] visionAnalysis result:', text.substring(0, 150) + '...');

  return {
    url: text, // Store analysis text in URL field
    metadata: {
      model,
      usage: response.usage,
      finishReason: response.choices?.[0]?.finish_reason,
      text,
      analyzedImageUrl: imageUrl,
      ...response,
    },
  };
}

/**
 * Enhance a prompt for better results with image/video generation
 */
export async function enhancePrompt(
  userPrompt: string,
  context?: {
    targetProvider?: 'runway' | 'luma';
    targetModel?: string;
    aspectRatio?: string;
    imageUrl?: string;
  }
): Promise<ProviderResponse> {
  const cfg = await getOpenAIConfig();
  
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

  console.log('[OpenAI] enhancePrompt starting');
  console.log('  userPrompt:', userPrompt);
  console.log('  context:', context);

  // Use vision if image provided, otherwise text-only
  if (context?.imageUrl) {
    return await visionAnalysis({
      imageUrl: context.imageUrl,
      prompt: enhancePromptText,
      systemPrompt,
      temperature: 0.8,
      maxTokens: 300,
    });
  } else {
    return await chatCompletion({
      prompt: enhancePromptText,
      systemPrompt,
      temperature: 0.8,
      maxTokens: 300,
    });
  }
}


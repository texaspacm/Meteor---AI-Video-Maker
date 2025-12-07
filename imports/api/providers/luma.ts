/// <reference path="../../../types/meteor.d.ts" />
import { Meteor } from 'meteor/meteor';
import { getProviderConfig } from './config';
import type {
  ImageToVideoOptions,
  ImagePairToVideoOptions,
  ProviderResponse,
  ProviderError,
} from './types';

async function getLumaConfig() {
  const cfg = await getProviderConfig('luma');
  const defaultModel = cfg.models.find(m => m.enabled)?.id || 'ray-2';
  const modelCfg = cfg.models.find(m => m.id === defaultModel);

  if (!cfg.apiKey) {
    throw new Error('LUMA_API_KEY not configured. Set it in environment variables, Meteor.settings.luma.apiKey, or Providers config.');
  }

  return {
    apiKey: cfg.apiKey,
    baseUrl: cfg.baseUrl || 'https://api.lumalabs.ai/dream-machine/v1',
    defaultModel,
    defaultAspectRatio: modelCfg?.defaultAspectRatio || '16:9',
    defaultResolution: modelCfg?.defaultResolution || '1080p',
    defaultDurationSeconds: modelCfg?.defaultDurationSeconds || 5,
  };
}

async function makeRequest(
  endpoint: string,
  options: RequestInit = {},
  cfgPromise = getLumaConfig()
): Promise<any> {
  const cfg = await cfgPromise;
  const url = `${cfg.baseUrl}${endpoint}`;

  console.log(`[Luma API] Making request to: ${url}`);
  if ((options.method || 'GET').toString().toUpperCase() === 'POST') {
    try {
      const bodyPreview =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      console.log(`[Luma API] POST body:`, bodyPreview);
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
      `Luma API error: ${response.status} ${response.statusText} at ${url}`
    ) as ProviderError;
    error.statusCode = response.status;
    error.provider = 'luma';
    error.endpoint = endpoint;
    
    try {
      const errorData = await response.json();
      error.message = errorData.error?.message || errorData.message || error.message;
      console.error('Luma API error details:', errorData);
    } catch {
      // Ignore JSON parse errors
      const text = await response.text();
      console.error('Luma API error response:', text);
    }
    
    throw error;
  }

  return response.json();
}

/**
 * Poll for job completion
 */
const LUMA_MAX_POLL_MS =
  Number(process.env.LUMA_MAX_POLL_MS || (Meteor.settings as any)?.luma?.maxPollMs) ||
  150_000; // default 2.5 minutes

async function pollJobStatus(
  jobId: string,
  maxAttempts: number = 30,
  intervalMs: number = 2000,
  cfgPromise = getLumaConfig()
): Promise<any> {
  const cfg = await cfgPromise;
  const start = Date.now();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const status = await makeRequest(`/generations/${jobId}`, {}, Promise.resolve(cfg));

    if (status.state === 'completed' || status.status === 'completed') {
      return status;
    }

    if (status.state === 'failed' || status.status === 'failed') {
      throw new Error(`Luma job failed: ${status.error || 'Unknown error'}`);
    }

    const elapsed = Date.now() - start;
    if (elapsed > LUMA_MAX_POLL_MS) {
      throw new Error(`Luma job timed out (over ${Math.round(LUMA_MAX_POLL_MS / 1000)}s)`);
    }

    // Backoff after several attempts to avoid hammering the API
    const delay =
      attempt < 5
        ? intervalMs // first ~10s at 2s cadence
        : attempt < 12
        ? intervalMs * 3 // then ~6s cadence
        : intervalMs * 5; // then ~10s cadence

    await new Promise(resolve => setTimeout(resolve, delay));
  }

  throw new Error('Luma job timed out - exceeded max polling attempts');
}

/**
 * Convert an image to video using Luma Dream Machine
 */
export async function imageToVideo(
  options: ImageToVideoOptions
): Promise<ProviderResponse> {
  const cfg = await getLumaConfig();
  const {
    imageUrl,
    prompt = '',
    duration = cfg.defaultDurationSeconds,
    aspectRatio = cfg.defaultAspectRatio,
    resolution = cfg.defaultResolution,
    model = cfg.defaultModel,
    keyframes,
  } = options;

  const durationStr =
    typeof duration === 'string'
      ? duration
      : duration
      ? `${duration}s`
      : `${cfg.defaultDurationSeconds}s`;

  // Submit generation job
  const frames = (keyframes && keyframes.length ? keyframes : [imageUrl]).filter(Boolean);
  const keyframesPayload: Record<string, any> = {};
  frames.slice(0, 4).forEach((url, idx) => {
    keyframesPayload[`frame${idx}`] = { type: 'image', url };
  });

  const jobResponse = await makeRequest('/generations', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      duration: durationStr,
      generation_type: 'video',
      aspect_ratio: aspectRatio,
      resolution,
      model,
      keyframes: keyframesPayload,
    }),
  });

  const jobId = jobResponse.id || jobResponse.job_id || jobResponse.generation_id;
  if (!jobId) {
    throw new Error('Luma API did not return a job ID');
  }

  // Poll for completion
  const completedJob = await pollJobStatus(jobId, 60, 2000, Promise.resolve(cfg));

  return {
    url: completedJob.video_url || completedJob.url || completedJob.output?.[0]?.url,
    thumbnailUrl: completedJob.thumbnail_url || completedJob.thumbnail,
    metadata: {
      model,
      duration,
      aspectRatio,
      resolution,
      jobId,
      ...completedJob,
    },
  };
}

/**
 * Generate video from two images (keyframes) using Luma
 */
export async function imagePairToVideo(
  options: ImagePairToVideoOptions
): Promise<ProviderResponse> {
  const cfg = await getLumaConfig();
  const {
    image1Url,
    image2Url,
    prompt = '',
    duration = cfg.defaultDurationSeconds,
    aspectRatio = cfg.defaultAspectRatio,
    resolution = cfg.defaultResolution,
    model = cfg.defaultModel,
  } = options;

  const durationStr =
    typeof duration === 'string'
      ? duration
      : duration
      ? `${duration}s`
      : `${cfg.defaultDurationSeconds}s`;

  // Submit generation job with keyframes
  const jobResponse = await makeRequest('/generations/keyframes', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      duration: durationStr,
      generation_type: 'video',
      aspect_ratio: aspectRatio,
      resolution,
      model,
      keyframes: {
        frame0: { type: 'image', url: image1Url },
        frame1: { type: 'image', url: image2Url },
      },
    }),
  });

  const jobId = jobResponse.id || jobResponse.job_id || jobResponse.generation_id;
  if (!jobId) {
    throw new Error('Luma API did not return a job ID');
  }

  // Poll for completion
  const completedJob = await pollJobStatus(jobId, 60, 2000, Promise.resolve(cfg));

  return {
    url: completedJob.video_url || completedJob.url || completedJob.output?.[0]?.url,
    thumbnailUrl: completedJob.thumbnail_url || completedJob.thumbnail,
    metadata: {
      model,
      duration,
      aspectRatio,
      resolution,
      jobId,
      ...completedJob,
    },
  };
}


export interface ImageGenerationOptions {
  prompt: string;
  aspectRatio?: string;
  resolution?: string;
  model?: string;
}

export interface ImageEditOptions {
  imageUrl: string;
  prompt: string;
  model?: string;
}

export interface ImageVariationOptions {
  imageUrl: string;
  prompt: string;
  model?: string;
}

export interface ImageToVideoOptions {
  imageUrl: string;
  prompt?: string;
  duration?: number; // seconds
  aspectRatio?: string;
  resolution?: string;
  model?: string;
  keyframes?: string[]; // optional additional frame URLs
}

export interface ImagePairToVideoOptions {
  image1Url: string;
  image2Url: string;
  prompt?: string;
  duration?: number; // seconds
  aspectRatio?: string;
  resolution?: string;
  model?: string;
}

export interface ProviderResponse {
  url: string;
  thumbnailUrl?: string;
  metadata?: Record<string, any>;
}

export interface ProviderError extends Error {
  statusCode?: number;
  provider?: string;
  endpoint?: string;
}


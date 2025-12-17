export interface AspectRatioOption {
  id: string;
  width: number;
  height: number;
  label: string;
}

export interface ModelCapabilities {
  provider: 'runway' | 'luma' | 'openai' | 'gemini';
  model: string;
  kind: 'image' | 'video' | 'text';
  defaultAspectRatio?: string;
  aspectRatios?: AspectRatioOption[];
  resolutions?: string[];
  maxTokens?: number;
  temperature?: number;
}

export const MODEL_CAPABILITIES: ModelCapabilities[] = [
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-lite',
    kind: 'text',
    maxTokens: 1048576, // 1,048,576 input tokens per spec
    temperature: 0.7,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.5-flash-image',
    kind: 'image',
    maxTokens: 1048576,
    temperature: 0.7,
  },
  {
    provider: 'runway',
    model: 'gen4_image',
    kind: 'image',
    defaultAspectRatio: '16:9',
    aspectRatios: [
      { id: '1:1',  width: 1024, height: 1024, label: '1:1 (square)' },
      { id: '4:5',  width: 1080, height: 1350, label: '4:5 (portrait)' },
      { id: '16:9', width: 1920, height: 1080, label: '16:9 (widescreen)' },
      { id: '21:9', width: 2520, height: 1080, label: '21:9 (ultra-wide)' },
    ],
    resolutions: ['720p', '1080p'],
  },
  {
    provider: 'runway',
    model: 'gen3a_turbo',
    kind: 'video',
    defaultAspectRatio: '16:9',
    aspectRatios: [
      { id: '9:16',  width: 768, height: 1344, label: '9:16 (vertical)' },
      { id: '16:9',  width: 1344, height: 768, label: '16:9 (landscape)' },
      { id: '1:1',   width: 1024, height: 1024, label: '1:1 (square)' },
    ],
    resolutions: ['720p', '1080p'],
  },
  {
    provider: 'runway',
    model: 'gen4_turbo',
    kind: 'video',
    defaultAspectRatio: '16:9',
    aspectRatios: [
      { id: '9:16',  width: 768, height: 1344, label: '9:16 (vertical)' },
      { id: '16:9',  width: 1344, height: 768, label: '16:9 (landscape)' },
      { id: '1:1',   width: 1024, height: 1024, label: '1:1 (square)' },
    ],
    resolutions: ['720p', '1080p'],
  },
  {
    provider: 'luma',
    model: 'ray-2',
    kind: 'video',
    defaultAspectRatio: '16:9',
    aspectRatios: [
      { id: '9:16',  width: 1080, height: 1920, label: '9:16 (vertical)' },
      { id: '16:9',  width: 1920, height: 1080, label: '16:9 (landscape)' },
      { id: '1:1',   width: 1080, height: 1080, label: '1:1 (square)' },
      { id: '4:5',   width: 1080, height: 1350, label: '4:5 (portrait)' },
      { id: '21:9',  width: 2520, height: 1080, label: '21:9 (ultra-wide)' },
    ],
    resolutions: ['720p', '1080p'],
  },
  {
    provider: 'openai',
    model: 'gpt-4o',
    kind: 'text',
    maxTokens: 4096,
    temperature: 0.7,
  },
  {
    provider: 'openai',
    model: 'gpt-4o-mini',
    kind: 'text',
    maxTokens: 16384,
    temperature: 0.7,
  },
  {
    provider: 'gemini',
    model: 'gemini-2.0-flash-exp',
    kind: 'text',
    maxTokens: 8192,
    temperature: 0.7,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-pro-latest',
    kind: 'text',
    maxTokens: 8192,
    temperature: 0.7,
  },
  {
    provider: 'gemini',
    model: 'gemini-1.5-flash-latest',
    kind: 'text',
    maxTokens: 8192,
    temperature: 0.7,
  },
];

export function getModelCapabilities(provider: 'runway' | 'luma' | 'openai' | 'gemini', model: string) {
  return MODEL_CAPABILITIES.find(m => m.provider === provider && m.model === model);
}

export interface AspectRatioOption {
  id: string;
  width: number;
  height: number;
  label: string;
}

export interface ModelCapabilities {
  provider: 'runway' | 'luma';
  model: string;
  kind: 'image' | 'video';
  defaultAspectRatio: string;
  aspectRatios: AspectRatioOption[];
  resolutions: string[];
}

export const MODEL_CAPABILITIES: ModelCapabilities[] = [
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
];

export function getModelCapabilities(provider: 'runway' | 'luma', model: string) {
  return MODEL_CAPABILITIES.find(m => m.provider === provider && m.model === model);
}

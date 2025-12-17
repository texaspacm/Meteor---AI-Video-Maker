import { Meteor } from 'meteor/meteor';
import { Providers, ProviderConfig, ProviderKind } from '../collections/Providers';
import { MODEL_CAPABILITIES } from '../config/modelCapabilities';

const DEFAULT_BASE_URLS: Record<string, string> = {
  runway: 'https://api.dev.runwayml.com/v1',
  luma: 'https://api.lumalabs.ai/dream-machine/v1',
  openai: 'https://api.openai.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
};

function getEnvApiKey(provider: string): string | undefined {
  const settings = Meteor.settings as any;
  const privateSettings = settings?.private || {};
  
  if (provider === 'runway') {
    return process.env.RUNWAY_API_KEY || privateSettings.RUNWAY_API_KEY || settings?.runway?.apiKey;
  }
  if (provider === 'luma') {
    return process.env.LUMA_API_KEY || privateSettings.LUMA_API_KEY || settings?.luma?.apiKey;
  }
  if (provider === 'openai') {
    return process.env.OPENAI_API_KEY || privateSettings.OPENAI_API_KEY || settings?.openai?.apiKey;
  }
  if (provider === 'gemini') {
    return process.env.GEMINI_API_KEY || privateSettings.GEMINI_API_KEY || settings?.gemini?.apiKey;
  }
  return undefined;
}

function buildDefaultModels(provider: ProviderKind) {
  return MODEL_CAPABILITIES.filter(c => c.provider === provider).map(m => ({
    id: m.model,
    label: m.model,
    kind: m.kind,
    defaultAspectRatio: m.defaultAspectRatio,
    aspectRatios: m.aspectRatios?.map(a => a.id),
    resolutions: m.resolutions,
    defaultResolution: m.resolutions?.[0],
    enabled: true,
  }));
}

const DEFAULT_PROVIDER_LABELS: Record<string, string> = {
  runway: 'Runway',
  luma: 'Luma',
  openai: 'OpenAI',
  gemini: 'Google Gemini',
};

export function buildDefaultConfig(provider: ProviderKind): ProviderConfig {
  return {
    provider,
    label: DEFAULT_PROVIDER_LABELS[provider],
    enabled: true,
    apiKey: getEnvApiKey(provider),
    baseUrl: DEFAULT_BASE_URLS[provider],
    models: buildDefaultModels(provider),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function ensureDefaultProviders() {
  for (const provider of ['runway', 'luma', 'openai', 'gemini'] as ProviderKind[]) {
    const existing = await Providers.findOneAsync({ provider });
    if (!existing) {
      const defaults = buildDefaultConfig(provider);
      await Providers.insertAsync(defaults);
    }
  }
}

export async function getProviderConfig(provider: ProviderKind): Promise<ProviderConfig> {
  const fromDb = await Providers.findOneAsync({ provider });
  const defaults = buildDefaultConfig(provider);

  return {
    ...defaults,
    ...fromDb,
    apiKey: fromDb?.apiKey || defaults.apiKey,
    baseUrl: fromDb?.baseUrl || defaults.baseUrl,
    // For Gemini and Runway, always use current default models to avoid stale IDs
    models:
      provider === 'gemini' || provider === 'runway'
        ? defaults.models
        : fromDb?.models?.length
          ? fromDb.models
          : defaults.models,
  };
}


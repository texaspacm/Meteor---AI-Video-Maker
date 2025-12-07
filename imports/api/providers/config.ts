import { Meteor } from 'meteor/meteor';
import { Providers, ProviderConfig, ProviderKind } from '../collections/Providers';
import { MODEL_CAPABILITIES } from '../config/modelCapabilities';

const DEFAULT_BASE_URLS: Record<ProviderKind, string> = {
  runway: 'https://api.runwayml.com/v1',
  luma: 'https://api.lumalabs.ai/dream-machine/v1',
};

function getEnvApiKey(provider: ProviderKind): string | undefined {
  if (provider === 'runway') {
    return process.env.RUNWAY_API_KEY || (Meteor.settings as any)?.runway?.apiKey;
  }
  if (provider === 'luma') {
    return process.env.LUMA_API_KEY || (Meteor.settings as any)?.luma?.apiKey;
  }
  return undefined;
}

function buildDefaultModels(provider: ProviderKind) {
  return MODEL_CAPABILITIES.filter(c => c.provider === provider).map(m => ({
    id: m.model,
    label: m.model,
    kind: m.kind,
    defaultAspectRatio: m.defaultAspectRatio,
    aspectRatios: m.aspectRatios.map(a => a.id),
    resolutions: m.resolutions,
    defaultResolution: m.resolutions?.[0],
    enabled: true,
  }));
}

const DEFAULT_PROVIDER_LABELS: Record<ProviderKind, string> = {
  runway: 'Runway',
  luma: 'Luma',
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
  for (const provider of ['runway', 'luma'] as ProviderKind[]) {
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
    models: fromDb?.models?.length ? fromDb.models : defaults.models,
  };
}


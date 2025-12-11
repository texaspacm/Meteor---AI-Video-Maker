import { Meteor } from 'meteor/meteor';
import { Providers, ProviderConfig, ProviderKind } from './collections/Providers';
import { assertAdmin } from './security';
import { buildDefaultConfig } from './providers/config';

Meteor.methods({
  async 'providers.upsert'(config: ProviderConfig) {
    assertAdmin(this.userId);

    if (!config?.provider) {
      throw new Meteor.Error('invalid-config', 'provider is required');
    }

    const now = new Date();
    const { _id, ...rest } = config;
    await Providers.upsertAsync(
      { provider: config.provider },
      {
        $set: {
          ...rest,
          updatedAt: now,
          createdAt: config.createdAt || now,
        },
      }
    );
  },

  async 'providers.syncModels'(provider: ProviderKind) {
    assertAdmin(this.userId);

    const defaults = buildDefaultConfig(provider);
    const existing = await Providers.findOneAsync({ provider });

    if (!existing) {
      throw new Meteor.Error('not-found', `Provider ${provider} not found`);
    }

    await Providers.updateAsync(
      { provider },
      {
        $set: {
          models: defaults.models,
          updatedAt: new Date(),
        },
      }
    );

    return { success: true, modelCount: defaults.models.length };
  },
});


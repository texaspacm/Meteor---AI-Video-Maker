import { Meteor } from 'meteor/meteor';
import { Providers, ProviderConfig } from './collections/Providers';
import { assertAdmin } from './security';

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
});


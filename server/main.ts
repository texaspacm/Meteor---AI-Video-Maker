import { Meteor } from 'meteor/meteor';
import '/imports/api/methods';
import '/imports/api/providerMethods';
import '/imports/api/publications';
import { ensureDefaultProviders } from '/imports/api/providers/config';

Meteor.startup(async () => {
  await ensureDefaultProviders();
});

import { Meteor } from 'meteor/meteor';
import '/imports/api/methods';
import '/imports/api/providerMethods';
import '/imports/api/publications';
import { ensureDefaultProviders } from '/imports/api/providers/config';
import { seedSystemWorkflows } from '/imports/api/workflows/seedWorkflows';

Meteor.startup(async () => {
  await ensureDefaultProviders();
  
  // Seed system workflows from code definitions into the database
  // This ensures all code-defined workflows are available in CustomWorkflows
  await seedSystemWorkflows();
});

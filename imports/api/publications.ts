import { Meteor } from 'meteor/meteor';
import { Outputs } from './collections/Outputs';
import { Runs } from './collections/Runs';
import { Providers } from './collections/Providers';
import { isAdmin } from './security';

Meteor.publish('runs.byWorkflow', function (workflowId: string) {
  return Runs.find({
    workflowId,
    $or: [{ userId: this.userId }, { userId: { $exists: false } }],
  });
});

Meteor.publish('outputs.byRun', function (runId: string) {
  return Outputs.find({ runId, deletedAt: { $exists: false } });
});

Meteor.publish('outputs.favorites', function () {
  return Outputs.find({
    userId: this.userId,
    likedAt: { $exists: true, $ne: null },
    deletedAt: { $exists: false },
  });
});

Meteor.publish('providers.adminAll', function () {
  if (!isAdmin(this.userId)) {
    this.ready();
    return;
  }
  return Providers.find({});
});

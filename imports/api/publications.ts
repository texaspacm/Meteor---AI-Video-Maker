import { Meteor } from 'meteor/meteor';
import { Outputs } from './collections/Outputs';
import { Runs } from './collections/Runs';
import { Providers } from './collections/Providers';
import { CustomWorkflows } from './collections/CustomWorkflows';
import { isAdmin } from './security';

Meteor.publish('runs.byWorkflow', function (workflowId: string) {
  return Runs.find({
    workflowId,
    deletedAt: { $exists: false },
    $or: [{ userId: this.userId }, { userId: { $exists: false } }],
  });
});

Meteor.publish('runs.all', function () {
  return Runs.find({
    deletedAt: { $exists: false },
    $or: [{ userId: this.userId }, { userId: { $exists: false } }],
  }, {
    sort: { createdAt: -1 },
    limit: 50,
  });
});

Meteor.publish('outputs.byRun', function (runId: string) {
  return Outputs.find({ runId, deletedAt: { $exists: false } });
});

Meteor.publish('outputs.byRuns', function (runIds: string[]) {
  if (!Array.isArray(runIds) || runIds.length === 0) {
    this.ready();
    return;
  }
  return Outputs.find({
    runId: { $in: runIds },
    deletedAt: { $exists: false },
  });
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

Meteor.publish('usage.byRuns', function (runIds: string[]) {
  if (!Array.isArray(runIds) || runIds.length === 0) {
    this.ready();
    return;
  }
  const { Usage } = require('./collections/Usage');
  return Usage.find({
    runId: { $in: runIds },
  });
});

// Custom Workflows publications
Meteor.publish('customWorkflows.all', function () {
  const query = {
    $or: [
      { isPublic: true },
      { createdBy: this.userId },
    ],
  };
  
  // Return public workflows and user's own workflows
  return CustomWorkflows.find(query, {
    sort: { updatedAt: -1 },
  });
});

Meteor.publish('customWorkflows.byId', function (workflowId: string) {
  return CustomWorkflows.find({
    $or: [
      { _id: workflowId },
      { id: workflowId },
    ],
  });
});

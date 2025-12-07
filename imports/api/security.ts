import { Meteor } from 'meteor/meteor';

function getAdminIds(): string[] {
  const ids = (Meteor.settings as any)?.adminUserIds;
  return Array.isArray(ids) ? ids : [];
}

export function isAdmin(userId?: string | null): boolean {
  const adminIds = getAdminIds();

  if (userId && adminIds.length && adminIds.includes(userId)) {
    return true;
  }

  // Optional support for Accounts with an isAdmin flag
  try {
    const user = (Meteor.users as any)?.findOne?.(userId);
    if (user?.isAdmin) return true;
  } catch {
    // ignore if accounts not installed
  }

  // Allow development access when no admin IDs configured
  if (Meteor.isDevelopment && adminIds.length === 0) {
    return true;
  }

  return false;
}

export function assertAdmin(userId?: string | null) {
  if (!isAdmin(userId)) {
    throw new Meteor.Error('not-authorized', 'Admin access required');
  }
}


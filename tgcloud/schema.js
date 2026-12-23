import { table, integer, text, boolean, json, index } from 'sdk/db';

export const allowedUsers = table(
  'allowed_users',
  {
    userId: integer('user_id').primaryKey(),
    firstName: text('first_name').notNull().default(''),
    lastName: text('last_name').notNull().default(''),
    username: text('username').notNull().default(''),
    invitedBy: integer('invited_by').notNull().default(0),
    inviteCode: text('invite_code').notNull().default(''),
    inviteLabel: text('invite_label').notNull().default(''),
    joinedAt: text('joined_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    revoked: boolean('revoked').notNull().default(false),
    revokedAt: text('revoked_at'),
  },
  (t) => ({
    revokedIdx: index('idx_allowed_users_revoked').on(t.revoked),
  })
);

export const invites = table(
  'invites',
  {
    code: text('code').primaryKey(),
    createdBy: integer('created_by').notNull(),
    createdAt: text('created_at').notNull(),
    expiresAt: text('expires_at').notNull(),
    maxUses: integer('max_uses').notNull().default(1),
    uses: integer('uses').notNull().default(0),
    label: text('label').notNull().default(''),
    revoked: boolean('revoked').notNull().default(false),
    revokedAt: text('revoked_at'),
    usedBy: json('used_by').notNull().default([]),
  },
  (t) => ({
    activeIdx: index('idx_invites_active').on(t.revoked, t.createdAt),
  })
);

export const workbookStates = table('workbook_states', {
  userId: integer('user_id').primaryKey(),
  state: json('state').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const reminders = table(
  'reminders',
  {
    userId: integer('user_id').primaryKey(),
    enabled: boolean('enabled').notNull().default(false),
    timeLocal: text('time_local').notNull().default('20:00'),
    tzOffsetMin: integer('tz_offset_min').notNull().default(180),
    lastSentDate: text('last_sent_date').notNull().default(''),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    enabledIdx: index('idx_reminders_enabled').on(t.enabled),
  })
);

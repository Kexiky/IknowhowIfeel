import { db } from 'sdk';
import { eq } from 'sdk/db';
import { workbookStates } from '../schema.js';
import { getDefaultState, MAX_STATE_BYTES, normalizeState } from './state-core.js';

export { getDefaultState, MAX_STATE_BYTES, normalizeState };

export async function loadUserState(userId) {
  const id = Number(userId);
  const row = await db.select().from(workbookStates).where(eq(workbookStates.userId, id)).get();
  return normalizeState(row?.state);
}

export async function saveUserState(userId, incoming) {
  const id = Number(userId);
  const normalized = normalizeState(incoming);
  normalized.updatedAt = new Date().toISOString();

  await db
    .insert(workbookStates)
    .values({
      userId: id,
      state: normalized,
      updatedAt: normalized.updatedAt,
    })
    .onConflictDoUpdate({
      target: workbookStates.userId,
      set: {
        state: normalized,
        updatedAt: normalized.updatedAt,
      },
    })
    .run();

  return normalized;
}

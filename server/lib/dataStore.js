const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const {
  BlobPreconditionFailedError,
  readStateSnapshot,
  writeStateSnapshot,
} = require('./persistence');

const MAX_WRITE_RETRIES = 5;

function nowIso() {
  return new Date().toISOString();
}

function createBaseState() {
  const timestamp = nowIso();
  return {
    meta: {
      version: 1,
      created_at: timestamp,
      updated_at: timestamp,
    },
    users: [],
    lost_items: [],
    found_items: [],
    matches: [],
    claims: [],
    notifications: [],
  };
}

function normalizeState(input) {
  const base = createBaseState();
  if (!input || typeof input !== 'object') return base;

  return {
    meta: {
      ...base.meta,
      ...(input.meta || {}),
    },
    users: Array.isArray(input.users) ? input.users : [],
    lost_items: Array.isArray(input.lost_items) ? input.lost_items : [],
    found_items: Array.isArray(input.found_items) ? input.found_items : [],
    matches: Array.isArray(input.matches) ? input.matches : [],
    claims: Array.isArray(input.claims) ? input.claims : [],
    notifications: Array.isArray(input.notifications) ? input.notifications : [],
  };
}

function ensureDefaultAdmin(state) {
  const adminExists = state.users.some((user) =>
    ['admin', 'superadmin'].includes(user.role)
  );

  if (adminExists) return false;

  state.users.push({
    id: uuidv4(),
    name: 'Campus Admin',
    email: 'admin@campus.edu',
    password: bcrypt.hashSync('admin123', 10),
    role: 'admin',
    phone: null,
    department: 'Administration',
    good_samaritan_points: 0,
    created_at: nowIso(),
  });

  return true;
}

let initializationPromise = null;

async function initializeDataStore() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const snapshot = await readStateSnapshot();
      const state = normalizeState(snapshot.state);

      if (snapshot.state && ensureDefaultAdmin(structuredClone(state)) === false) {
        return;
      }

      await mutateState(async () => null);
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}

async function getState() {
  await initializeDataStore();
  const snapshot = await readStateSnapshot();
  return normalizeState(snapshot.state);
}

async function mutateState(mutator, options = {}) {
  let attempt = 0;

  while (attempt < MAX_WRITE_RETRIES) {
    attempt += 1;

    const snapshot = await readStateSnapshot();
    const draft = normalizeState(snapshot.state);
    const previousSerialized = JSON.stringify(draft);

    const changedBySeed = ensureDefaultAdmin(draft);
    const result = await mutator(draft);
    const nextSerialized = JSON.stringify(draft);
    const changed = changedBySeed || nextSerialized !== previousSerialized;

    if (!changed) {
      return {
        state: draft,
        result,
        changed: false,
      };
    }

    draft.meta.updated_at = nowIso();

    try {
      const writeResult = await writeStateSnapshot(draft, { etag: snapshot.etag });
      return {
        state: draft,
        result,
        changed: true,
        etag: writeResult.etag,
      };
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError && attempt < MAX_WRITE_RETRIES) {
        continue;
      }
      throw error;
    }
  }

  throw new Error('Failed to save application state after multiple retries');
}

module.exports = {
  getState,
  initializeDataStore,
  mutateState,
  nowIso,
};

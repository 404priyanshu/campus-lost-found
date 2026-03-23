const { v4: uuidv4 } = require('uuid');
const {
  deleteUploadedImage,
  saveUploadedImage,
} = require('./persistence');
const { getState, mutateState, nowIso } = require('./dataStore');

function isAdminRole(role) {
  return role === 'admin' || role === 'superadmin';
}

function sortByCreatedDesc(items) {
  return [...items].sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );
}

function sortMatches(items) {
  return [...items].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });
}

function toSafeUser(user) {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
}

function includesText(value, needle) {
  if (!needle) return true;
  return String(value || '').toLowerCase().includes(String(needle).toLowerCase());
}

function paginate(items, page = 1, limit = 20) {
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const safeLimit = Math.max(parseInt(limit, 10) || 20, 1);
  const start = (safePage - 1) * safeLimit;
  return {
    total: items.length,
    page: safePage,
    limit: safeLimit,
    items: items.slice(start, start + safeLimit),
  };
}

function getUserByIdFromState(state, userId) {
  return state.users.find((user) => user.id === userId) || null;
}

function getLostItemByIdFromState(state, itemId) {
  return state.lost_items.find((item) => item.id === itemId) || null;
}

function getFoundItemByIdFromState(state, itemId) {
  return state.found_items.find((item) => item.id === itemId) || null;
}

function decorateLostItem(state, item, { includePhone = false } = {}) {
  const user = getUserByIdFromState(state, item.user_id);
  return {
    ...item,
    reporter_name: user?.name || null,
    reporter_email: user?.email || null,
    reporter_phone: includePhone ? user?.phone || null : undefined,
  };
}

function decorateFoundItem(state, item, { includePhone = false } = {}) {
  const user = getUserByIdFromState(state, item.user_id);
  return {
    ...item,
    reporter_name: user?.name || null,
    reporter_email: user?.email || null,
    reporter_phone: includePhone ? user?.phone || null : undefined,
  };
}

function createNotificationRecord(state, userId, type, message, data = null) {
  state.notifications.push({
    id: uuidv4(),
    user_id: userId,
    type,
    message,
    data: data ? JSON.stringify(data) : null,
    is_read: 0,
    created_at: nowIso(),
  });
}

function buildLostItemMatches(state, lostItemId) {
  return sortMatches(
    state.matches
      .filter((match) => match.lost_item_id === lostItemId && match.status !== 'rejected')
      .map((match) => {
        const foundItem = getFoundItemByIdFromState(state, match.found_item_id);
        if (!foundItem) return null;
        const user = getUserByIdFromState(state, foundItem.user_id);
        return {
          ...match,
          found_title: foundItem.title,
          found_category: foundItem.category,
          found_color: foundItem.color,
          location_found: foundItem.location_found,
          found_image: foundItem.image_url,
          found_item_id: foundItem.id,
          finder_name: user?.name || 'Unknown',
        };
      })
      .filter(Boolean)
  );
}

function buildFoundItemMatches(state, foundItemId) {
  return sortMatches(
    state.matches
      .filter((match) => match.found_item_id === foundItemId && match.status !== 'rejected')
      .map((match) => {
        const lostItem = getLostItemByIdFromState(state, match.lost_item_id);
        if (!lostItem) return null;
        const user = getUserByIdFromState(state, lostItem.user_id);
        return {
          ...match,
          lost_title: lostItem.title,
          lost_category: lostItem.category,
          lost_color: lostItem.color,
          location_lost: lostItem.location_lost,
          lost_image: lostItem.image_url,
          lost_item_id: lostItem.id,
          owner_name: user?.name || 'Unknown',
        };
      })
      .filter(Boolean)
  );
}

async function getUserByEmail(email) {
  const state = await getState();
  return (
    state.users.find(
      (user) => user.email.toLowerCase() === String(email || '').toLowerCase()
    ) || null
  );
}

async function getUserById(userId) {
  const state = await getState();
  return getUserByIdFromState(state, userId);
}

async function createUser(user) {
  let createdUser = null;

  await mutateState(async (state) => {
    const existing = state.users.find(
      (entry) => entry.email.toLowerCase() === String(user.email).toLowerCase()
    );
    if (existing) {
      const error = new Error('Email already registered');
      error.statusCode = 409;
      throw error;
    }

    createdUser = {
      id: user.id,
      name: user.name,
      email: String(user.email).toLowerCase(),
      password: user.password,
      role: user.role || 'student',
      phone: user.phone || null,
      department: user.department || null,
      good_samaritan_points: 0,
      created_at: nowIso(),
    };

    state.users.push(createdUser);
  });

  return toSafeUser(createdUser);
}

async function listItems(kind, query = {}) {
  const state = await getState();
  const collection = kind === 'lost' ? state.lost_items : state.found_items;

  const filtered = sortByCreatedDesc(
    collection
      .filter((item) => {
        if (query.category && item.category !== query.category) return false;
        if (query.color && !includesText(item.color, query.color)) return false;

        const locationField =
          kind === 'lost' ? item.location_lost : item.location_found;
        if (query.location && !includesText(locationField, query.location)) return false;

        if (query.status) {
          if (item.status !== query.status) return false;
        } else if (item.status === 'closed') {
          return false;
        }

        if (query.search) {
          const haystack = `${item.title || ''} ${item.description || ''}`.toLowerCase();
          if (!haystack.includes(String(query.search).toLowerCase())) return false;
        }

        return true;
      })
      .map((item) =>
        kind === 'lost'
          ? decorateLostItem(state, item)
          : decorateFoundItem(state, item)
      )
  );

  return paginate(filtered, query.page, query.limit);
}

async function getItemDetail(kind, itemId) {
  const state = await getState();
  const item =
    kind === 'lost'
      ? getLostItemByIdFromState(state, itemId)
      : getFoundItemByIdFromState(state, itemId);

  if (!item) return null;

  return {
    item:
      kind === 'lost'
        ? decorateLostItem(state, item, { includePhone: true })
        : decorateFoundItem(state, item, { includePhone: true }),
    matches:
      kind === 'lost'
        ? buildLostItemMatches(state, itemId)
        : buildFoundItemMatches(state, itemId),
  };
}

async function createItem(kind, payload, file, user) {
  let imageUrl = null;
  let createdItem = null;

  if (file) {
    imageUrl = await saveUploadedImage(file);
  }

  try {
    await mutateState(async (state) => {
      createdItem =
        kind === 'lost'
          ? {
              id: uuidv4(),
              user_id: user.id,
              title: payload.title,
              description: payload.description || null,
              category: payload.category,
              color: payload.color || null,
              brand: payload.brand || null,
              date_lost: payload.date_lost || null,
              location_lost: payload.location_lost || null,
              image_url: imageUrl,
              status: 'open',
              created_at: nowIso(),
              updated_at: nowIso(),
            }
          : {
              id: uuidv4(),
              user_id: user.id,
              title: payload.title,
              description: payload.description || null,
              category: payload.category,
              color: payload.color || null,
              brand: payload.brand || null,
              date_found: payload.date_found || null,
              location_found: payload.location_found || null,
              holding_location: payload.holding_location || null,
              image_url: imageUrl,
              status: 'open',
              handed_to_admin: payload.handed_to_admin ? 1 : 0,
              created_at: nowIso(),
              updated_at: nowIso(),
            };

      if (kind === 'lost') {
        state.lost_items.push(createdItem);
      } else {
        state.found_items.push(createdItem);
      }
    });
  } catch (error) {
    if (imageUrl) {
      await deleteUploadedImage(imageUrl).catch(() => null);
    }
    throw error;
  }

  return createdItem;
}

async function updateItem(kind, itemId, payload, file, currentUser) {
  let newImageUrl = null;
  let oldImageUrl = null;
  let updatedItem = null;

  if (file) {
    newImageUrl = await saveUploadedImage(file);
  }

  try {
    await mutateState(async (state) => {
      const collection = kind === 'lost' ? state.lost_items : state.found_items;
      const item = collection.find((entry) => entry.id === itemId);

      if (!item) {
        const error = new Error('Item not found');
        error.statusCode = 404;
        throw error;
      }

      if (item.user_id !== currentUser.id && !isAdminRole(currentUser.role)) {
        const error = new Error('Not authorized');
        error.statusCode = 403;
        throw error;
      }

      oldImageUrl = item.image_url;

      item.title = payload.title || item.title;
      item.description =
        payload.description !== undefined ? payload.description : item.description;
      item.category = payload.category || item.category;
      item.color = payload.color !== undefined ? payload.color : item.color;
      item.brand = payload.brand !== undefined ? payload.brand : item.brand;
      item.image_url = newImageUrl || item.image_url;
      item.status = payload.status || item.status;
      item.updated_at = nowIso();

      if (kind === 'lost') {
        item.date_lost =
          payload.date_lost !== undefined ? payload.date_lost : item.date_lost;
        item.location_lost =
          payload.location_lost !== undefined
            ? payload.location_lost
            : item.location_lost;
      } else {
        item.date_found =
          payload.date_found !== undefined ? payload.date_found : item.date_found;
        item.location_found =
          payload.location_found !== undefined
            ? payload.location_found
            : item.location_found;
        item.holding_location =
          payload.holding_location !== undefined
            ? payload.holding_location
            : item.holding_location;
        if (payload.handed_to_admin !== undefined) {
          item.handed_to_admin =
            payload.handed_to_admin === true ||
            payload.handed_to_admin === 'true' ||
            payload.handed_to_admin === 1 ||
            payload.handed_to_admin === '1'
              ? 1
              : 0;
        }
      }

      updatedItem = { ...item };
    });
  } catch (error) {
    if (newImageUrl) {
      await deleteUploadedImage(newImageUrl).catch(() => null);
    }
    throw error;
  }

  if (newImageUrl && oldImageUrl && oldImageUrl !== newImageUrl) {
    await deleteUploadedImage(oldImageUrl).catch(() => null);
  }

  return updatedItem;
}

async function deleteItem(kind, itemId, currentUser) {
  let deletedImageUrl = null;

  await mutateState(async (state) => {
    const collection = kind === 'lost' ? state.lost_items : state.found_items;
    const itemIndex = collection.findIndex((entry) => entry.id === itemId);

    if (itemIndex === -1) {
      const error = new Error('Item not found');
      error.statusCode = 404;
      throw error;
    }

    const item = collection[itemIndex];
    if (item.user_id !== currentUser.id && !isAdminRole(currentUser.role)) {
      const error = new Error('Not authorized');
      error.statusCode = 403;
      throw error;
    }

    deletedImageUrl = item.image_url;
    collection.splice(itemIndex, 1);

    state.matches = state.matches.filter((match) =>
      kind === 'lost'
        ? match.lost_item_id !== itemId
        : match.found_item_id !== itemId
    );

    if (kind === 'found') {
      state.claims = state.claims.filter((claim) => claim.found_item_id !== itemId);
    }
  });

  if (deletedImageUrl) {
    await deleteUploadedImage(deletedImageUrl).catch(() => null);
  }
}

async function listAllMatches() {
  const state = await getState();
  return sortMatches(
    state.matches
      .map((match) => {
        const lostItem = getLostItemByIdFromState(state, match.lost_item_id);
        const foundItem = getFoundItemByIdFromState(state, match.found_item_id);
        if (!lostItem || !foundItem) return null;

        const lostUser = getUserByIdFromState(state, lostItem.user_id);
        const foundUser = getUserByIdFromState(state, foundItem.user_id);

        return {
          ...match,
          lost_title: lostItem.title,
          lost_category: lostItem.category,
          lost_color: lostItem.color,
          location_lost: lostItem.location_lost,
          lost_image: lostItem.image_url,
          lost_user_id: lostItem.user_id,
          lost_reporter: lostUser?.name || 'Unknown',
          found_title: foundItem.title,
          found_category: foundItem.category,
          found_color: foundItem.color,
          location_found: foundItem.location_found,
          found_image: foundItem.image_url,
          found_user_id: foundItem.user_id,
          found_reporter: foundUser?.name || 'Unknown',
        };
      })
      .filter(Boolean)
  );
}

async function listUserMatches(userId) {
  const state = await getState();
  return sortMatches(
    state.matches
      .map((match) => {
        const lostItem = getLostItemByIdFromState(state, match.lost_item_id);
        const foundItem = getFoundItemByIdFromState(state, match.found_item_id);
        if (!lostItem || !foundItem) return null;
        if (lostItem.user_id !== userId && foundItem.user_id !== userId) return null;

        return {
          ...match,
          lost_title: lostItem.title,
          lost_category: lostItem.category,
          lost_image: lostItem.image_url,
          found_title: foundItem.title,
          found_category: foundItem.category,
          found_image: foundItem.image_url,
          location_found: foundItem.location_found,
          holding_location: foundItem.holding_location,
        };
      })
      .filter(Boolean)
  );
}

async function updateMatchStatus(matchId, status) {
  let updatedMatch = null;

  await mutateState(async (state) => {
    const match = state.matches.find((entry) => entry.id === matchId);
    if (!match) {
      const error = new Error('Match not found');
      error.statusCode = 404;
      throw error;
    }

    match.status = status;
    updatedMatch = { ...match };
  });

  return updatedMatch;
}

async function createClaim(payload, currentUser) {
  let createdClaim = null;

  await mutateState(async (state) => {
    const foundItem = getFoundItemByIdFromState(state, payload.found_item_id);
    if (!foundItem) {
      const error = new Error('Found item not found');
      error.statusCode = 404;
      throw error;
    }

    const existing = state.claims.find(
      (claim) =>
        claim.user_id === currentUser.id &&
        claim.found_item_id === payload.found_item_id &&
        claim.status !== 'rejected'
    );

    if (existing) {
      const error = new Error('You already have a pending claim for this item');
      error.statusCode = 409;
      throw error;
    }

    createdClaim = {
      id: uuidv4(),
      user_id: currentUser.id,
      found_item_id: payload.found_item_id,
      match_id: payload.match_id || null,
      proof_text: payload.proof_text || null,
      status: 'pending',
      admin_notes: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };

    state.claims.push(createdClaim);

    createNotificationRecord(
      state,
      foundItem.user_id,
      'claim',
      `Someone has claimed your found item: "${foundItem.title}"`,
      { claimId: createdClaim.id, foundItemId: payload.found_item_id }
    );

    state.users
      .filter((user) => isAdminRole(user.role))
      .forEach((admin) => {
        createNotificationRecord(
          state,
          admin.id,
          'claim',
          `New claim submitted for found item: "${foundItem.title}"`,
          { claimId: createdClaim.id, foundItemId: payload.found_item_id }
        );
      });
  });

  return createdClaim;
}

async function listUserClaims(userId) {
  const state = await getState();
  return sortByCreatedDesc(
    state.claims
      .filter((claim) => claim.user_id === userId)
      .map((claim) => {
        const foundItem = getFoundItemByIdFromState(state, claim.found_item_id);
        if (!foundItem) return null;
        return {
          ...claim,
          item_title: foundItem.title,
          category: foundItem.category,
          image_url: foundItem.image_url,
        };
      })
      .filter(Boolean)
  );
}

async function listAllClaims() {
  const state = await getState();
  return sortByCreatedDesc(
    state.claims
      .map((claim) => {
        const claimant = getUserByIdFromState(state, claim.user_id);
        const foundItem = getFoundItemByIdFromState(state, claim.found_item_id);
        if (!claimant || !foundItem) return null;
        return {
          ...claim,
          claimant_name: claimant.name,
          claimant_email: claimant.email,
          item_title: foundItem.title,
          category: foundItem.category,
          image_url: foundItem.image_url,
          location_found: foundItem.location_found,
        };
      })
      .filter(Boolean)
  );
}

async function updateClaimStatus(claimId, status, adminNotes) {
  let updatedClaim = null;

  await mutateState(async (state) => {
    const claim = state.claims.find((entry) => entry.id === claimId);
    if (!claim) {
      const error = new Error('Claim not found');
      error.statusCode = 404;
      throw error;
    }

    claim.status = status;
    claim.admin_notes = adminNotes || null;
    claim.updated_at = nowIso();

    if (status === 'approved') {
      const foundItem = getFoundItemByIdFromState(state, claim.found_item_id);
      if (foundItem) {
        foundItem.status = 'claimed';
        foundItem.updated_at = nowIso();
      }

      createNotificationRecord(
        state,
        claim.user_id,
        'claim_approved',
        'Your claim has been approved! Please collect the item from the admin office.',
        { claimId }
      );
    } else {
      createNotificationRecord(
        state,
        claim.user_id,
        'claim_rejected',
        `Your claim was not approved.${adminNotes ? ` Admin note: ${adminNotes}` : ''}`,
        { claimId }
      );
    }

    updatedClaim = { ...claim };
  });

  return updatedClaim;
}

async function listNotifications(userId) {
  const state = await getState();
  const notifications = sortByCreatedDesc(
    state.notifications.filter((notification) => notification.user_id === userId)
  ).slice(0, 50);

  return {
    notifications,
    unreadCount: state.notifications.filter(
      (notification) => notification.user_id === userId && notification.is_read === 0
    ).length,
  };
}

async function markAllNotificationsRead(userId) {
  await mutateState(async (state) => {
    state.notifications.forEach((notification) => {
      if (notification.user_id === userId) {
        notification.is_read = 1;
      }
    });
  });
}

async function markNotificationRead(notificationId, userId) {
  await mutateState(async (state) => {
    const notification = state.notifications.find(
      (entry) => entry.id === notificationId && entry.user_id === userId
    );
    if (notification) {
      notification.is_read = 1;
    }
  });
}

async function getAdminStats() {
  const state = await getState();
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  const totalLost = state.lost_items.length;
  const totalFound = state.found_items.length;
  const openLost = state.lost_items.filter((item) => item.status === 'open').length;
  const openFound = state.found_items.filter((item) => item.status === 'open').length;
  const totalMatches = state.matches.length;
  const pendingClaims = state.claims.filter((claim) => claim.status === 'pending').length;
  const totalUsers = state.users.filter((user) => user.role === 'student').length;
  const claimedItems = state.found_items.filter((item) => item.status === 'claimed').length;

  const categoryMap = new Map();
  state.lost_items.forEach((item) => {
    categoryMap.set(item.category, (categoryMap.get(item.category) || 0) + 1);
  });

  const locationMap = new Map();
  state.lost_items.forEach((item) => {
    if (item.location_lost) {
      locationMap.set(
        item.location_lost,
        (locationMap.get(item.location_lost) || 0) + 1
      );
    }
  });

  const categoryStats = [...categoryMap.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const topLocations = [...locationMap.entries()]
    .map(([location, count]) => ({ location, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const leaderboard = state.users
    .filter(
      (user) => user.role === 'student' && (user.good_samaritan_points || 0) > 0
    )
    .sort(
      (a, b) =>
        (b.good_samaritan_points || 0) - (a.good_samaritan_points || 0)
    )
    .slice(0, 10)
    .map((user) => ({
      name: user.name,
      department: user.department,
      good_samaritan_points: user.good_samaritan_points || 0,
    }));

  const recentLost = state.lost_items.filter(
    (item) => new Date(item.created_at).getTime() >= sevenDaysAgo
  ).length;
  const recentFound = state.found_items.filter(
    (item) => new Date(item.created_at).getTime() >= sevenDaysAgo
  ).length;

  return {
    totalLost,
    totalFound,
    openLost,
    openFound,
    totalMatches,
    pendingClaims,
    totalUsers,
    claimedItems,
    recoveryRate: totalFound > 0 ? Math.round((claimedItems / totalFound) * 100) : 0,
    categoryStats,
    recentLost,
    recentFound,
    topLocations,
    leaderboard,
  };
}

async function listUsers() {
  const state = await getState();
  return sortByCreatedDesc(state.users).map((user) => toSafeUser(user));
}

async function updateUserRole(userId, role) {
  await mutateState(async (state) => {
    const user = getUserByIdFromState(state, userId);
    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }
    user.role = role;
  });
}

module.exports = {
  createClaim,
  createItem,
  createNotificationRecord,
  createUser,
  deleteItem,
  getAdminStats,
  getItemDetail,
  getState,
  getUserByEmail,
  getUserById,
  isAdminRole,
  listAllClaims,
  listAllMatches,
  listItems,
  listNotifications,
  listUserClaims,
  listUserMatches,
  listUsers,
  markAllNotificationsRead,
  markNotificationRead,
  toSafeUser,
  updateClaimStatus,
  updateItem,
  updateMatchStatus,
  updateUserRole,
  getFoundItemByIdFromState,
  getLostItemByIdFromState,
};

const { v4: uuidv4 } = require('uuid');
const {
  createNotificationRecord,
  getFoundItemByIdFromState,
  getLostItemByIdFromState,
} = require('../lib/repository');
const { mutateState } = require('../lib/dataStore');

/**
 * Weighted similarity scoring:
 *   Category match  : 30 points
 *   Color match     : 20 points
 *   Location match  : 20 points
 *   Date proximity  : 15 points  (within 7 days = full, within 14 = half)
 *   Keyword overlap : 15 points  (title + description keyword overlap)
 *
 * Total possible: 100
 * Threshold to flag: 40
 */

const WEIGHTS = {
  category: 30,
  color: 20,
  location: 20,
  date: 15,
  keywords: 15,
};

const THRESHOLD = 40;

function tokenize(text) {
  if (!text) return new Set();
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 && setB.size === 0) return 0;
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}

function dateDaysDiff(dateStr1, dateStr2) {
  if (!dateStr1 || !dateStr2) return null;
  const d1 = new Date(dateStr1);
  const d2 = new Date(dateStr2);
  if (isNaN(d1) || isNaN(d2)) return null;
  return Math.abs((d1 - d2) / (1000 * 60 * 60 * 24));
}

function computeScore(lostItem, foundItem) {
  let score = 0;
  const breakdown = {};

  // Category match
  if (
    lostItem.category &&
    foundItem.category &&
    lostItem.category.toLowerCase() === foundItem.category.toLowerCase()
  ) {
    score += WEIGHTS.category;
    breakdown.category = WEIGHTS.category;
  } else {
    breakdown.category = 0;
  }

  // Color match
  if (
    lostItem.color &&
    foundItem.color &&
    lostItem.color.toLowerCase() === foundItem.color.toLowerCase()
  ) {
    score += WEIGHTS.color;
    breakdown.color = WEIGHTS.color;
  } else {
    breakdown.color = 0;
  }

  // Location match (fuzzy: check if words overlap)
  const lostLocTokens = tokenize(lostItem.location_lost);
  const foundLocTokens = tokenize(foundItem.location_found);
  const locSim = jaccardSimilarity(lostLocTokens, foundLocTokens);
  const locationScore = Math.round(locSim * WEIGHTS.location);
  score += locationScore;
  breakdown.location = locationScore;

  // Date proximity
  const daysDiff = dateDaysDiff(lostItem.date_lost, foundItem.date_found);
  if (daysDiff !== null) {
    let dateScore = 0;
    if (daysDiff <= 7) dateScore = WEIGHTS.date;
    else if (daysDiff <= 14) dateScore = Math.round(WEIGHTS.date * 0.5);
    score += dateScore;
    breakdown.date = dateScore;
  } else {
    breakdown.date = 0;
  }

  // Keyword overlap (title + description)
  const lostKeywords = new Set([
    ...tokenize(lostItem.title),
    ...tokenize(lostItem.description),
    ...(lostItem.brand ? tokenize(lostItem.brand) : []),
  ]);
  const foundKeywords = new Set([
    ...tokenize(foundItem.title),
    ...tokenize(foundItem.description),
    ...(foundItem.brand ? tokenize(foundItem.brand) : []),
  ]);
  const kwSim = jaccardSimilarity(lostKeywords, foundKeywords);
  const kwScore = Math.round(kwSim * WEIGHTS.keywords);
  score += kwScore;
  breakdown.keywords = kwScore;

  return { score, breakdown };
}

/**
 * Run matching for a newly created item.
 * @param {string} itemType - 'lost' or 'found'
 * @param {object} newItem  - the newly created item object
 */
async function runMatching(itemType, newItem) {
  try {
    let createdMatches = 0;

    await mutateState(async (state) => {
      const candidates =
        itemType === 'lost'
          ? state.found_items.filter((item) => item.status === 'open')
          : state.lost_items.filter((item) => item.status === 'open');

      const results = [];

      for (const candidate of candidates) {
        const lostItem = itemType === 'lost' ? newItem : candidate;
        const foundItem = itemType === 'found' ? newItem : candidate;
        const { score } = computeScore(lostItem, foundItem);

        if (score >= THRESHOLD) {
          results.push({ candidate, score });
        }
      }

      results.sort((a, b) => b.score - a.score);

      const top = results.slice(0, 5);
      for (const { candidate, score } of top) {
        const lostId = itemType === 'lost' ? newItem.id : candidate.id;
        const foundId = itemType === 'found' ? newItem.id : candidate.id;

        const existing = state.matches.find(
          (match) =>
            match.lost_item_id === lostId && match.found_item_id === foundId
        );

        if (existing) {
          continue;
        }

        const matchId = uuidv4();
        state.matches.push({
          id: matchId,
          lost_item_id: lostId,
          found_item_id: foundId,
          score,
          status: 'pending',
          created_at: new Date().toISOString(),
        });

        const lostItem = getLostItemByIdFromState(state, lostId);
        const foundItem = getFoundItemByIdFromState(state, foundId);

        if (lostItem) {
          createNotificationRecord(
            state,
            lostItem.user_id,
            'match',
            `A potential match (${score}% confidence) was found for your lost item: "${lostItem.title}"`,
            { matchId, lostItemId: lostId, foundItemId: foundId }
          );
        }

        if (foundItem) {
          createNotificationRecord(
            state,
            foundItem.user_id,
            'match',
            `Your found item "${foundItem.title}" may match someone's lost item report`,
            { matchId, lostItemId: lostId, foundItemId: foundId }
          );
        }

        createdMatches += 1;
        console.log(`Match created: lost=${lostId} found=${foundId} score=${score}`);
      }
    });

    return createdMatches;
  } catch (err) {
    console.error('Matching engine error:', err.message);
    return 0;
  }
}

module.exports = { runMatching, computeScore };

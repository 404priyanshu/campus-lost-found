const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

// GET /api/matches - admin: all matches
router.get('/', authenticate, requireAdmin, (req, res) => {
  const matches = db.prepare(`
    SELECT m.*,
      li.title as lost_title, li.category as lost_category, li.color as lost_color,
      li.location_lost, li.image_url as lost_image, li.user_id as lost_user_id,
      lu.name as lost_reporter,
      fi.title as found_title, fi.category as found_category, fi.color as found_color,
      fi.location_found, fi.image_url as found_image, fi.user_id as found_user_id,
      fu.name as found_reporter
    FROM matches m
    JOIN lost_items li ON m.lost_item_id = li.id
    JOIN users lu ON li.user_id = lu.id
    JOIN found_items fi ON m.found_item_id = fi.id
    JOIN users fu ON fi.user_id = fu.id
    ORDER BY m.score DESC, m.created_at DESC
  `).all();
  res.json({ matches });
});

// GET /api/matches/my - user's matches (for their lost/found items)
router.get('/my', authenticate, (req, res) => {
  const matches = db.prepare(`
    SELECT m.*,
      li.title as lost_title, li.category as lost_category, li.image_url as lost_image,
      fi.title as found_title, fi.category as found_category, fi.image_url as found_image,
      fi.location_found, fi.holding_location
    FROM matches m
    JOIN lost_items li ON m.lost_item_id = li.id
    JOIN found_items fi ON m.found_item_id = fi.id
    WHERE li.user_id = ? OR fi.user_id = ?
    ORDER BY m.score DESC
  `).all(req.user.id, req.user.id);
  res.json({ matches });
});

// PUT /api/matches/:id - confirm or reject match (admin)
router.put('/:id', authenticate, requireAdmin, (req, res) => {
  const { status } = req.body;
  if (!['confirmed', 'rejected'].includes(status))
    return res.status(400).json({ error: 'Status must be confirmed or rejected' });

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found' });

  db.prepare('UPDATE matches SET status=? WHERE id=?').run(status, req.params.id);
  res.json({ match: db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id) });
});

module.exports = router;

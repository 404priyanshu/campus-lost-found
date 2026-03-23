const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

// POST /api/claims - submit a claim
router.post('/', authenticate, (req, res) => {
  const { found_item_id, match_id, proof_text } = req.body;
  if (!found_item_id) return res.status(400).json({ error: 'found_item_id is required' });

  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(found_item_id);
  if (!foundItem) return res.status(404).json({ error: 'Found item not found' });

  // Check duplicate
  const existing = db.prepare(
    "SELECT id FROM claims WHERE user_id = ? AND found_item_id = ? AND status != 'rejected'"
  ).get(req.user.id, found_item_id);
  if (existing) return res.status(409).json({ error: 'You already have a pending claim for this item' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO claims (id, user_id, found_item_id, match_id, proof_text)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, req.user.id, found_item_id, match_id || null, proof_text || null);

  // Notify finder
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, message, data)
    VALUES (?, ?, 'claim', ?, ?)
  `).run(
    uuidv4(), foundItem.user_id,
    `Someone has claimed your found item: "${foundItem.title}"`,
    JSON.stringify({ claimId: id, foundItemId: found_item_id })
  );

  // Notify all admins
  const admins = db.prepare("SELECT id FROM users WHERE role IN ('admin', 'superadmin')").all();
  for (const admin of admins) {
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, message, data)
      VALUES (?, ?, 'claim', ?, ?)
    `).run(
      uuidv4(), admin.id,
      `New claim submitted for found item: "${foundItem.title}"`,
      JSON.stringify({ claimId: id, foundItemId: found_item_id })
    );
  }

  res.status(201).json({ claim: db.prepare('SELECT * FROM claims WHERE id = ?').get(id) });
});

// GET /api/claims/my - user's own claims
router.get('/my', authenticate, (req, res) => {
  const claims = db.prepare(`
    SELECT c.*, fi.title as item_title, fi.category, fi.image_url
    FROM claims c
    JOIN found_items fi ON c.found_item_id = fi.id
    WHERE c.user_id = ?
    ORDER BY c.created_at DESC
  `).all(req.user.id);
  res.json({ claims });
});

// GET /api/claims - admin: all claims
router.get('/', authenticate, requireAdmin, (req, res) => {
  const claims = db.prepare(`
    SELECT c.*, u.name as claimant_name, u.email as claimant_email,
           fi.title as item_title, fi.category, fi.image_url, fi.location_found
    FROM claims c
    JOIN users u ON c.user_id = u.id
    JOIN found_items fi ON c.found_item_id = fi.id
    ORDER BY c.created_at DESC
  `).all();
  res.json({ claims });
});

// PUT /api/claims/:id - admin approve/reject
router.put('/:id', authenticate, requireAdmin, (req, res) => {
  const { status, admin_notes } = req.body;
  if (!['approved', 'rejected'].includes(status))
    return res.status(400).json({ error: 'Status must be approved or rejected' });

  const claim = db.prepare('SELECT * FROM claims WHERE id = ?').get(req.params.id);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });

  db.prepare(`
    UPDATE claims SET status=?, admin_notes=?, updated_at=datetime('now') WHERE id=?
  `).run(status, admin_notes || null, req.params.id);

  // If approved, mark found item and related lost items as closed
  if (status === 'approved') {
    db.prepare("UPDATE found_items SET status='claimed', updated_at=datetime('now') WHERE id=?").run(claim.found_item_id);

    // Notify claimant
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, message, data)
      VALUES (?, ?, 'claim_approved', ?, ?)
    `).run(
      uuidv4(), claim.user_id,
      'Your claim has been approved! Please collect the item from the admin office.',
      JSON.stringify({ claimId: req.params.id })
    );
  } else {
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, message, data)
      VALUES (?, ?, 'claim_rejected', ?, ?)
    `).run(
      uuidv4(), claim.user_id,
      `Your claim was not approved. ${admin_notes ? 'Admin note: ' + admin_notes : ''}`,
      JSON.stringify({ claimId: req.params.id })
    );
  }

  res.json({ claim: db.prepare('SELECT * FROM claims WHERE id = ?').get(req.params.id) });
});

module.exports = router;

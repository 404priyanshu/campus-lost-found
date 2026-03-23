const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { runMatching } = require('../services/matchingEngine');

// GET /api/found
router.get('/', (req, res) => {
  const { category, color, location, status, search, page = 1, limit = 20 } = req.query;
  let query = `
    SELECT fi.*, u.name as reporter_name, u.email as reporter_email
    FROM found_items fi
    JOIN users u ON fi.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (category) { query += ' AND fi.category = ?'; params.push(category); }
  if (color) { query += ' AND LOWER(fi.color) LIKE ?'; params.push(`%${color.toLowerCase()}%`); }
  if (location) { query += ' AND LOWER(fi.location_found) LIKE ?'; params.push(`%${location.toLowerCase()}%`); }
  if (status) { query += ' AND fi.status = ?'; params.push(status); }
  else { query += " AND fi.status != 'closed'"; }
  if (search) {
    query += ' AND (LOWER(fi.title) LIKE ? OR LOWER(fi.description) LIKE ?)';
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }

  query += ' ORDER BY fi.created_at DESC';

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM (${query})`).get(...params).cnt;
  query += ' LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const items = db.prepare(query).all(...params);
  res.json({ items, total, page: parseInt(page), limit: parseInt(limit) });
});

// GET /api/found/:id
router.get('/:id', (req, res) => {
  const item = db.prepare(`
    SELECT fi.*, u.name as reporter_name, u.email as reporter_email, u.phone as reporter_phone
    FROM found_items fi
    JOIN users u ON fi.user_id = u.id
    WHERE fi.id = ?
  `).get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const matches = db.prepare(`
    SELECT m.*, li.title as lost_title, li.category as lost_category,
           li.color as lost_color, li.location_lost, li.image_url as lost_image,
           li.id as lost_item_id, u.name as owner_name
    FROM matches m
    JOIN lost_items li ON m.lost_item_id = li.id
    JOIN users u ON li.user_id = u.id
    WHERE m.found_item_id = ? AND m.status != 'rejected'
    ORDER BY m.score DESC
  `).all(req.params.id);

  res.json({ item, matches });
});

// POST /api/found
router.post('/', authenticate, upload.single('image'), (req, res) => {
  const { title, description, category, color, brand, date_found, location_found, holding_location } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'Title and category are required' });

  const id = uuidv4();
  const image_url = req.file ? `/uploads/${req.file.filename}` : null;

  db.prepare(`
    INSERT INTO found_items (id, user_id, title, description, category, color, brand, date_found, location_found, holding_location, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user.id, title, description || null, category, color || null, brand || null, date_found || null, location_found || null, holding_location || null, image_url);

  // Award good samaritan point
  db.prepare('UPDATE users SET good_samaritan_points = good_samaritan_points + 1 WHERE id = ?').run(req.user.id);

  const newItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(id);

  setImmediate(() => runMatching('found', newItem));

  res.status(201).json({ item: newItem });
});

// PUT /api/found/:id
router.put('/:id', authenticate, upload.single('image'), (req, res) => {
  const item = db.prepare('SELECT * FROM found_items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (item.user_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Not authorized' });

  const { title, description, category, color, brand, date_found, location_found, holding_location, status, handed_to_admin } = req.body;
  const image_url = req.file ? `/uploads/${req.file.filename}` : item.image_url;

  db.prepare(`
    UPDATE found_items SET title=?, description=?, category=?, color=?, brand=?, date_found=?,
    location_found=?, holding_location=?, image_url=?, status=?, handed_to_admin=?,
    updated_at=datetime('now') WHERE id=?
  `).run(
    title || item.title, description ?? item.description, category || item.category,
    color ?? item.color, brand ?? item.brand, date_found ?? item.date_found,
    location_found ?? item.location_found, holding_location ?? item.holding_location,
    image_url, status || item.status, handed_to_admin !== undefined ? handed_to_admin : item.handed_to_admin,
    req.params.id
  );

  res.json({ item: db.prepare('SELECT * FROM found_items WHERE id = ?').get(req.params.id) });
});

// DELETE /api/found/:id
router.delete('/:id', authenticate, (req, res) => {
  const item = db.prepare('SELECT * FROM found_items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (item.user_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Not authorized' });

  db.prepare('DELETE FROM matches WHERE found_item_id = ?').run(req.params.id);
  db.prepare('DELETE FROM found_items WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;

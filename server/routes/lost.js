const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authenticate } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { runMatching } = require('../services/matchingEngine');

// GET /api/lost - browse / search
router.get('/', (req, res) => {
  const { category, color, location, status, search, page = 1, limit = 20 } = req.query;
  let query = `
    SELECT li.*, u.name as reporter_name, u.email as reporter_email
    FROM lost_items li
    JOIN users u ON li.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (category) { query += ' AND li.category = ?'; params.push(category); }
  if (color) { query += ' AND LOWER(li.color) LIKE ?'; params.push(`%${color.toLowerCase()}%`); }
  if (location) { query += ' AND LOWER(li.location_lost) LIKE ?'; params.push(`%${location.toLowerCase()}%`); }
  if (status) { query += ' AND li.status = ?'; params.push(status); }
  else { query += " AND li.status != 'closed'"; }
  if (search) {
    query += ' AND (LOWER(li.title) LIKE ? OR LOWER(li.description) LIKE ?)';
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }

  query += ' ORDER BY li.created_at DESC';

  const offset = (parseInt(page) - 1) * parseInt(limit);
  const total = db.prepare(`SELECT COUNT(*) as cnt FROM (${query})`).get(...params).cnt;
  query += ' LIMIT ? OFFSET ?';
  params.push(parseInt(limit), offset);

  const items = db.prepare(query).all(...params);
  res.json({ items, total, page: parseInt(page), limit: parseInt(limit) });
});

// GET /api/lost/:id
router.get('/:id', (req, res) => {
  const item = db.prepare(`
    SELECT li.*, u.name as reporter_name, u.email as reporter_email, u.phone as reporter_phone
    FROM lost_items li
    JOIN users u ON li.user_id = u.id
    WHERE li.id = ?
  `).get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  // Get matches for this item
  const matches = db.prepare(`
    SELECT m.*, fi.title as found_title, fi.category as found_category,
           fi.color as found_color, fi.location_found, fi.image_url as found_image,
           fi.id as found_item_id, u.name as finder_name
    FROM matches m
    JOIN found_items fi ON m.found_item_id = fi.id
    JOIN users u ON fi.user_id = u.id
    WHERE m.lost_item_id = ? AND m.status != 'rejected'
    ORDER BY m.score DESC
  `).all(req.params.id);

  res.json({ item, matches });
});

// POST /api/lost - create
router.post('/', authenticate, upload.single('image'), (req, res) => {
  const { title, description, category, color, brand, date_lost, location_lost } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'Title and category are required' });

  const id = uuidv4();
  const image_url = req.file ? `/uploads/${req.file.filename}` : null;

  db.prepare(`
    INSERT INTO lost_items (id, user_id, title, description, category, color, brand, date_lost, location_lost, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user.id, title, description || null, category, color || null, brand || null, date_lost || null, location_lost || null, image_url);

  const newItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(id);

  // Run matching asynchronously
  setImmediate(() => runMatching('lost', newItem));

  res.status(201).json({ item: newItem });
});

// PUT /api/lost/:id
router.put('/:id', authenticate, upload.single('image'), (req, res) => {
  const item = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (item.user_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Not authorized' });

  const { title, description, category, color, brand, date_lost, location_lost, status } = req.body;
  const image_url = req.file ? `/uploads/${req.file.filename}` : item.image_url;

  db.prepare(`
    UPDATE lost_items SET title=?, description=?, category=?, color=?, brand=?, date_lost=?,
    location_lost=?, image_url=?, status=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    title || item.title, description ?? item.description, category || item.category,
    color ?? item.color, brand ?? item.brand, date_lost ?? item.date_lost,
    location_lost ?? item.location_lost, image_url, status || item.status, req.params.id
  );

  res.json({ item: db.prepare('SELECT * FROM lost_items WHERE id = ?').get(req.params.id) });
});

// DELETE /api/lost/:id
router.delete('/:id', authenticate, (req, res) => {
  const item = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (item.user_id !== req.user.id && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Not authorized' });

  db.prepare('DELETE FROM matches WHERE lost_item_id = ?').run(req.params.id);
  db.prepare('DELETE FROM lost_items WHERE id = ?').run(req.params.id);
  res.json({ message: 'Deleted' });
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

// GET /api/admin/stats
router.get('/stats', authenticate, requireAdmin, (req, res) => {
  const totalLost = db.prepare('SELECT COUNT(*) as cnt FROM lost_items').get().cnt;
  const totalFound = db.prepare('SELECT COUNT(*) as cnt FROM found_items').get().cnt;
  const openLost = db.prepare("SELECT COUNT(*) as cnt FROM lost_items WHERE status = 'open'").get().cnt;
  const openFound = db.prepare("SELECT COUNT(*) as cnt FROM found_items WHERE status = 'open'").get().cnt;
  const totalMatches = db.prepare('SELECT COUNT(*) as cnt FROM matches').get().cnt;
  const pendingClaims = db.prepare("SELECT COUNT(*) as cnt FROM claims WHERE status = 'pending'").get().cnt;
  const totalUsers = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'student'").get().cnt;
  const claimedItems = db.prepare("SELECT COUNT(*) as cnt FROM found_items WHERE status = 'claimed'").get().cnt;

  // Category breakdown
  const categoryStats = db.prepare(`
    SELECT category, COUNT(*) as count FROM lost_items GROUP BY category ORDER BY count DESC
  `).all();

  // Recent activity (last 7 days)
  const recentLost = db.prepare(`
    SELECT COUNT(*) as cnt FROM lost_items WHERE created_at >= datetime('now', '-7 days')
  `).get().cnt;
  const recentFound = db.prepare(`
    SELECT COUNT(*) as cnt FROM found_items WHERE created_at >= datetime('now', '-7 days')
  `).get().cnt;

  // Top locations
  const topLocations = db.prepare(`
    SELECT location_lost as location, COUNT(*) as count
    FROM lost_items WHERE location_lost IS NOT NULL
    GROUP BY location_lost ORDER BY count DESC LIMIT 5
  `).all();

  // Leaderboard (good samaritans)
  const leaderboard = db.prepare(`
    SELECT name, department, good_samaritan_points
    FROM users WHERE role = 'student' AND good_samaritan_points > 0
    ORDER BY good_samaritan_points DESC LIMIT 10
  `).all();

  const recoveryRate = totalFound > 0 ? Math.round((claimedItems / totalFound) * 100) : 0;

  res.json({
    totalLost, totalFound, openLost, openFound, totalMatches, pendingClaims,
    totalUsers, claimedItems, recoveryRate, categoryStats, recentLost,
    recentFound, topLocations, leaderboard,
  });
});

// GET /api/admin/users
router.get('/users', authenticate, requireAdmin, (req, res) => {
  const users = db.prepare(`
    SELECT id, name, email, role, department, phone, good_samaritan_points, created_at
    FROM users ORDER BY created_at DESC
  `).all();
  res.json({ users });
});

// PUT /api/admin/users/:id/role
router.put('/users/:id/role', authenticate, requireAdmin, (req, res) => {
  const { role } = req.body;
  if (!['student', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, req.params.id);
  res.json({ message: 'Role updated' });
});

module.exports = router;

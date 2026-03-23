const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const {
  getAdminStats,
  listUsers,
  updateUserRole,
} = require('../lib/repository');

const router = express.Router();

router.get(
  '/stats',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const stats = await getAdminStats();
    res.json(stats);
  })
);

router.get(
  '/users',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const users = await listUsers();
    res.json({ users });
  })
);

router.put(
  '/users/:id/role',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { role } = req.body;
    if (!['student', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    await updateUserRole(req.params.id, role);
    res.json({ message: 'Role updated' });
  })
);

module.exports = router;

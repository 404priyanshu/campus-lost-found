const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const {
  listAllMatches,
  listUserMatches,
  updateMatchStatus,
} = require('../lib/repository');

const router = express.Router();

router.get(
  '/',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const matches = await listAllMatches();
    res.json({ matches });
  })
);

router.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const matches = await listUserMatches(req.user.id);
    res.json({ matches });
  })
);

router.put(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!['confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be confirmed or rejected' });
    }

    const match = await updateMatchStatus(req.params.id, status);
    res.json({ match });
  })
);

module.exports = router;

const express = require('express');
const { authenticate, requireAdmin } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const {
  createClaim,
  listAllClaims,
  listUserClaims,
  updateClaimStatus,
} = require('../lib/repository');

const router = express.Router();

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const { found_item_id, match_id, proof_text } = req.body;
    if (!found_item_id) {
      return res.status(400).json({ error: 'found_item_id is required' });
    }

    const claim = await createClaim({ found_item_id, match_id, proof_text }, req.user);
    res.status(201).json({ claim });
  })
);

router.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const claims = await listUserClaims(req.user.id);
    res.json({ claims });
  })
);

router.get(
  '/',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const claims = await listAllClaims();
    res.json({ claims });
  })
);

router.put(
  '/:id',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { status, admin_notes } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    const claim = await updateClaimStatus(req.params.id, status, admin_notes);
    res.json({ claim });
  })
);

module.exports = router;

const express = require('express');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../lib/repository');

const router = express.Router();

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const data = await listNotifications(req.user.id);
    res.json(data);
  })
);

router.put(
  '/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await markAllNotificationsRead(req.user.id);
    res.json({ message: 'All marked as read' });
  })
);

router.put(
  '/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    await markNotificationRead(req.params.id, req.user.id);
    res.json({ message: 'Marked as read' });
  })
);

module.exports = router;

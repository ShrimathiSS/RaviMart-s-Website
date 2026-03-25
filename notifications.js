import express from 'express';
import asyncHandler from 'express-async-handler';
import { authenticate, requireRole } from '../middleware/auth.js';
import Notification from '../models/Notification.js';

const router = express.Router();

// GET /api/notifications - list current user's notifications
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const items = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(50);
  res.json({ data: items });
}));

// GET /api/notifications/count - get unread notification count
router.get('/count', authenticate, asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ userId: req.user.id, status: 'pending' });
  res.json({ data: { count } });
}));

// PATCH /api/notifications/:id/read - mark notification as read
router.patch('/:id/read', authenticate, asyncHandler(async (req, res) => {
  const doc = await Notification.findOne({ _id: req.params.id, userId: req.user.id });
  if(!doc) return res.status(404).json({ message: 'Not found' });
  doc.status = 'read';
  await doc.save();
  res.json({ ok: true });
}));

// PATCH /api/notifications/read-all - mark all notifications as read
router.patch('/read-all', authenticate, asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user.id, status: 'pending' }, { status: 'read' });
  res.json({ ok: true });
}));

export default router;

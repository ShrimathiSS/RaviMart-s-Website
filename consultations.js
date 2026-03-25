import express from 'express';
import asyncHandler from 'express-async-handler';
import Joi from 'joi';

import { authenticate } from '../middleware/auth.js';
import Consultation from '../models/Consultation.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

const router = express.Router();

/*
--------------------------------
VALIDATION
--------------------------------
*/

const createSchema = Joi.object({
  orderId: Joi.string().required(),
  subject: Joi.string().min(3).required(),
  message: Joi.string().min(5).required(),
});


/*
--------------------------------
CREATE TICKET
--------------------------------
*/

router.post(
'/',
authenticate,
asyncHandler(async (req, res) => {

  const { value, error } = createSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      message: error.details[0].message
    });
  }

  const doc = await Consultation.create({
    userId: req.user.id,
    orderId: value.orderId,
    subject: value.subject,
    message: value.message,
    status: 'Pending',
    notes: []
  });


  /*
  --------------------------------
  NOTIFY ADMINS
  --------------------------------
  */

  const admins = await User.find({ role: 'admin' });

  const notifications = admins.map(admin => ({
    userId: admin._id,
    type: 'new_consultation',
    refId: String(doc._id),
    title: 'New Consultation Request',
    message: `New ticket: "${doc.subject}"`,
    status: 'pending',
    channel: 'in_app',
    sentAt: new Date()
  }));

  if (notifications.length) {
    await Notification.insertMany(notifications);
  }

  res.status(201).json({
    id: doc._id
  });

})
);



/*
--------------------------------
GET USER TICKETS
--------------------------------
*/

router.get(
'/',
authenticate,
asyncHandler(async (req, res) => {

  const items = await Consultation.find({
    userId: req.user.id
  })
  .populate('orderId', 'orderNumber')
  .sort({ createdAt: -1 })
  .limit(100);

  res.json({
    data: items
  });

})
);



/*
--------------------------------
GET SINGLE TICKET
--------------------------------
*/
// GET SINGLE TICKET
// GET SINGLE TICKET (optimized)
router.get('/:id', authenticate, asyncHandler(async (req, res) => {

  // Find the ticket for the logged-in user
  const doc = await Consultation.findOne({
    _id: req.params.id,
    userId: req.user.id
  })
.populate('orderId'); // fetch all fields including totals// Only fetch needed order fields

  if (!doc) return res.status(404).json({ message: 'Ticket not found' });

  // Send ticket data including limited order info
  res.json({ data: doc });

}));


/*
--------------------------------
MARK TICKET AS READ
--------------------------------
*/

router.patch(
'/:id/read',
authenticate,
asyncHandler(async (req, res) => {

  const doc = await Consultation.findOne({
    _id: req.params.id,
    userId: req.user.id
  });

  if (!doc) {
    return res.status(404).json({
      message: 'Ticket not found'
    });
  }

  doc.customerReadAt = new Date();

  await doc.save();

  res.json({
    ok: true
  });

})
);



/*
--------------------------------
ADMIN REPLY
--------------------------------
*/

router.post(
'/:id/reply',
authenticate,
asyncHandler(async (req, res) => {

  const { reply } = req.body;

  if (!reply) {
    return res.status(400).json({
      message: 'Reply required'
    });
  }

  const doc = await Consultation.findById(req.params.id);

  if (!doc) {
    return res.status(404).json({
      message: 'Ticket not found'
    });
  }

  doc.adminReply = reply;
  doc.adminReplyAt = new Date();
  doc.status = 'Solved';

  doc.notes.push({
    by: 'admin',
    text: reply
  });

  await doc.save();

  res.json({
    ok: true
  });

})
);

export default router;
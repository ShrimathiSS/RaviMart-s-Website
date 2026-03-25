import express from 'express';
import asyncHandler from 'express-async-handler';
import Joi from 'joi';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

const intentSchema = Joi.object({
  amount: Joi.number().min(1).required(),
  currency: Joi.string().default('INR'),
  method: Joi.string().valid('upi','card','cod','qr').required(),
});

// POST /api/payments/intent - create a dummy payment intent
router.post('/intent', asyncHandler(async (req, res) => {
  const { value, error } = intentSchema.validate(req.body);
  if(error) return res.status(400).json({ message: error.details[0].message });
  const { amount, currency, method } = value;
  const paymentId = 'pay_' + Math.random().toString(36).slice(2,10) + Date.now().toString(36);
  const clientSecret = 'secret_' + Math.random().toString(36).slice(2,12);
  // No persistence for dummy payments; return data to simulate SDK
  res.status(201).json({ paymentId, clientSecret, amount, currency, method, status: 'requires_confirmation' });
}));

const confirmSchema = Joi.object({
  paymentId: Joi.string().required(),
  clientSecret: Joi.string().required(),
});

// POST /api/payments/confirm - confirm a dummy payment intent
router.post('/confirm', asyncHandler(async (req, res) => {
  const { value, error } = confirmSchema.validate(req.body);
  if(error) return res.status(400).json({ message: error.details[0].message });
  const { paymentId, clientSecret } = value;
  // Always succeed for demo purposes
  res.json({ paymentId, status: 'succeeded' });
}));

export default router;

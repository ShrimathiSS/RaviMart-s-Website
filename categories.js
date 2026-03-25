import express from 'express';
import asyncHandler from 'express-async-handler';
import Product from '../models/Product.js';

const router = express.Router();

// GET /api/categories - derive from products (distinct)
router.get('/', asyncHandler(async (req, res) => {
  const cats = await Product.distinct('category', { isActive: true });
  const data = cats.filter(Boolean).map(c => ({ name: c[0].toUpperCase() + c.slice(1), slug: c }));
  res.json({ data });
}));

export default router;

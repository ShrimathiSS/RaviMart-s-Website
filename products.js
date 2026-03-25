import express from 'express';
import asyncHandler from 'express-async-handler';
import Product from '../models/Product.js';

const router = express.Router();

// GET /api/products
router.get('/', asyncHandler(async (req, res) => {
  const { q, category, limit = 24 } = req.query;
  const filter = { isActive: true };
  if(category) filter.category = category;
  if(q) filter.name = { $regex: q, $options: 'i' };
  const items = await Product.find(filter).limit(Number(limit));
  res.json({ data: items });
}));

// GET /api/products/:idOrSlug
router.get('/:idOrSlug', asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  let item = null;
  if(idOrSlug.match(/^[0-9a-fA-F]{24}$/)){
    item = await Product.findById(idOrSlug);
  }
  if(!item){ item = await Product.findOne({ slug: idOrSlug }); }
  if(!item) return res.status(404).json({ message: 'Not found' });
  res.json({ data: item });
}));

export default router;

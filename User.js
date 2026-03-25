import mongoose from 'mongoose';

const AddressSchema = new mongoose.Schema({
  name: String,
  phone: String,
  addr1: String,
  addr2: String,
  city: String,
  state: String,
  pincode: String,
  email: String,
}, { _id: false });

const CartItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: String,
  unitPrice: Number,
  qty: { type: Number, default: 1 },
  images: [{ type: String }],
}, { _id: false });

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
  tokenVersion: { type: Number, default: 0 },
  addresses: [AddressSchema],
  cart: [CartItemSchema],
}, { timestamps: true });

export default mongoose.model('User', UserSchema);

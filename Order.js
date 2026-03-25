import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: String,
  unitPrice: Number,
  qty: Number,
}, { _id: false });

const TimelineSchema = new mongoose.Schema({
  status: String,
  at: { type: Date, default: Date.now },
}, { _id: false });

const TotalsSchema = new mongoose.Schema({
  subtotal: Number,
  tax: Number,
  shipping: Number,
  total: Number,
}, { _id: false });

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

const OrderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  items: [OrderItemSchema],
  totals: TotalsSchema,
  shippingAddress: AddressSchema,
  paymentStatus: { type: String, default: 'Paid' },
  orderStatus: { type: String, default: 'Pending', index: true },
  paymentMethod: { type: String, required: true },
  timeline: [TimelineSchema],
}, { timestamps: true });

export default mongoose.model('Order', OrderSchema);

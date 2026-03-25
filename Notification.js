import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  type: { type: String, index: true },
  refId: { type: String },
  title: String,
  message: String,
  status: { type: String, default: 'pending', index: true },
  channel: { type: String, default: 'in_app' },
  sentAt: { type: Date },
}, { timestamps: true });

export default mongoose.model('Notification', NotificationSchema);

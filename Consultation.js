import mongoose from 'mongoose';

const NoteSchema = new mongoose.Schema({
  by: { type: String, default: 'admin' },
  text: String,
  at: { type: Date, default: Date.now },
}, { _id: false });

const ConsultationSchema = new mongoose.Schema({

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true
  },

  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },

  subject: String,

  message: String,

  status: {
    type: String,
    default: 'Pending',
    enum: ['Pending', 'Under Review', 'Solved'],
    index: true
  },

  notes: [NoteSchema],

  adminReply: { type: String, default: '' },

  adminReplyAt: { type: Date },

  customerReadAt: { type: Date }

}, { timestamps: true });

export default mongoose.model('Consultation', ConsultationSchema);
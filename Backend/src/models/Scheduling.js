const mongoose = require('mongoose');

const schedulingSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  preferredDate: {
    type: Date,
    required: true
  },
  preferredTime: {
    type: String,
    required: true
  },
  notes: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'completed', 'cancelled'],
    default: 'pending'
  },
  scheduledDate: {
    type: Date // Actual confirmed date (may differ from preferred)
  },
  scheduledTime: {
    type: String // Actual confirmed time
  },
  agent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User' // Agent assigned to this scheduled evaluation
  },
  twilioRoomSid: {
    type: String // If evaluation is conducted
  },
  contactedAt: {
    type: Date // When the customer was contacted
  },
  confirmedAt: {
    type: Date // When the appointment was confirmed
  }
}, {
  timestamps: true
});

// Index for efficient queries
schedulingSchema.index({ preferredDate: 1, status: 1 });
schedulingSchema.index({ email: 1 });

module.exports = mongoose.model('Scheduling', schedulingSchema);
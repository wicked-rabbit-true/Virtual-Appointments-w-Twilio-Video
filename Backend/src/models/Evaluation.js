const mongoose = require('mongoose');

const evaluationSchema = new mongoose.Schema({
  homeowner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Homeowner',
    required: true
  },
  agent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  twilioRoomSid: {
    type: String,
    required: true
  },
  startTime: {
    type: Date,
    default: Date.now
  },
  endTime: {
    type: Date
  },
  duration: {
    type: Number // in seconds
  },
  outcome: {
    type: String,
    enum: ['book_install', 'follow_up_later', 'not_a_fit'],
    required: function() {
      return this.status === 'completed';
    }
  },
  agentNotes: {
    type: String,
    maxlength: 2000
  },
  outcomeTag: {
    type: String,
    enum: ['booked', 'not_a_fit', 'needs_review']
  },
  redirectUrl: {
    type: String // URL to redirect homeowner if booking install
  },
  homeownerUploads: {
    resume: String,
    profileDetails: String
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled'],
    default: 'active'
  }
}, {
  timestamps: true
});

// Calculate duration before saving
evaluationSchema.pre('save', function(next) {
  if (this.endTime && this.startTime) {
    this.duration = Math.floor((this.endTime - this.startTime) / 1000);
  }
  next();
});

module.exports = mongoose.model('Evaluation', evaluationSchema);
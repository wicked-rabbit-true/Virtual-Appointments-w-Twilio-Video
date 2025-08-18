const mongoose = require('mongoose');

const homeownerSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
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
  city: {
    type: String,
    required: true,
    trim: true
  },
  prequalifyingAnswers: [{
    question: String,
    answer: String,
    type: {
      type: String,
      enum: ['yes_no', 'multiple_choice', 'short_answer']
    }
  }],
  status: {
    type: String,
    enum: ['waiting', 'in_call', 'completed', 'cancelled'],
    default: 'waiting'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Homeowner', homeownerSchema);
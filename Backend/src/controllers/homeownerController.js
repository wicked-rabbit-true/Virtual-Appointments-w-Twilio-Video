const { v4: uuidv4 } = require('uuid');
const Homeowner = require('../models/Homeowner');
const { generateAccessToken } = require('../config/twilio');

// Submit homeowner information and join queue
const joinQueue = async (req, res) => {
  try {
    const { name, email, phone, city, prequalifyingAnswers } = req.body;

    // Validate required fields
    if (!name || !email || !phone || !city) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required: name, email, phone, city'
      });
    }

    // Check if user already has an active session in the queue
    const existingHomeowner = await Homeowner.findOne({
      email: email,
      status: { $in: ['waiting', 'in_call'] }
    });

    if (existingHomeowner) {
      console.log(`🔍 Found existing session for ${email}:`, existingHomeowner.sessionId);
      return res.status(200).json({
        success: true,
        data: {
          sessionId: existingHomeowner.sessionId,
          homeowner: {
            id: existingHomeowner._id,
            name: existingHomeowner.name,
            status: existingHomeowner.status,
            joinedAt: existingHomeowner.joinedAt
          }
        },
        message: 'Reconnected to existing session'
      });
    }

    // Generate unique session ID for new session
    const sessionId = uuidv4();
    console.log(`🚀 Creating new session for ${email}:`, sessionId);

    // Create homeowner record
    const homeowner = new Homeowner({
      sessionId,
      name,
      email,
      phone,
      city,
      prequalifyingAnswers: prequalifyingAnswers || [],
      status: 'waiting'
    });

    await homeowner.save();

    // Emit to socket for real-time queue updates
    if (req.io) {
      req.io.emit('queue_updated', {
        type: 'homeowner_joined',
        homeowner: {
          id: homeowner._id,
          name: homeowner.name,
          sessionId: homeowner.sessionId,
          joinedAt: homeowner.joinedAt,
          prequalifyingAnswers: homeowner.prequalifyingAnswers
        }
      });
    }

    res.status(201).json({
      success: true,
      data: {
        sessionId,
        homeowner: {
          id: homeowner._id,
          name: homeowner.name,
          status: homeowner.status,
          joinedAt: homeowner.joinedAt
        }
      }
    });
  } catch (error) {
    console.error('Join queue error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get homeowner status in queue
const getQueueStatus = async (req, res) => {
  try {
    const { sessionId } = req.params;

    const homeowner = await Homeowner.findOne({ sessionId });
    
    if (!homeowner) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Calculate position in queue
    const position = await Homeowner.countDocuments({
      status: 'waiting',
      joinedAt: { $lt: homeowner.joinedAt }
    }) + 1;

    res.json({
      success: true,
      data: {
        status: homeowner.status,
        position: homeowner.status === 'waiting' ? position : 0,
        joinedAt: homeowner.joinedAt
      }
    });
  } catch (error) {
    console.error('Get queue status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Generate video token for homeowner
const getVideoToken = async (req, res) => {
  try {
    const { sessionId } = req.params;

    const homeowner = await Homeowner.findOne({ sessionId });
    if (!homeowner) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    if (homeowner.status !== 'in_call') {
      return res.status(400).json({
        success: false,
        message: 'Homeowner is not in an active call'
      });
    }

    // Generate Twilio access token with timestamp to ensure uniqueness
    const timestamp = Date.now();
    const token = generateAccessToken(
      `homeowner_${homeowner.sessionId}_${timestamp}`,
      `room_${homeowner._id}`
    );

    res.json({
      success: true,
      data: {
        token,
        roomName: `room_${homeowner._id}`
      }
    });
  } catch (error) {
    console.error('Get video token error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Update homeowner profile (post-evaluation)
const updateProfile = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { resume, profileDetails } = req.body;

    const homeowner = await Homeowner.findOne({ sessionId });
    if (!homeowner) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    // Update homeowner with additional profile information
    homeowner.resume = resume;
    homeowner.profileDetails = profileDetails;
    await homeowner.save();

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

module.exports = {
  joinQueue,
  getQueueStatus,
  getVideoToken,
  updateProfile
};
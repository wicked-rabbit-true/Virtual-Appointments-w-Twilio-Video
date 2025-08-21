const Evaluation = require('../models/Evaluation');
const Homeowner = require('../models/Homeowner');
const { createRoom, completeRoom, generateAccessToken, disconnectParticipantByIdentity } = require('../config/twilio');

// Get queue of waiting homeowners (for agents)
const getQueue = async (req, res) => {
  try {
    const waitingHomeowners = await Homeowner.find({ status: 'waiting' })
      .sort({ joinedAt: 1 })
      .select('name sessionId joinedAt prequalifyingAnswers');

    res.json({
      success: true,
      data: {
        queue: waitingHomeowners
      }
    });
  } catch (error) {
    console.error('Get queue error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Agent joins evaluation with homeowner
const joinEvaluation = async (req, res) => {
  try {
    const { homeownerId } = req.params;
    const agentId = req.user._id;

    // Find homeowner
    const homeowner = await Homeowner.findById(homeownerId);
    if (!homeowner) {
      return res.status(404).json({
        success: false,
        message: 'Homeowner not found'
      });
    }

    if (homeowner.status !== 'waiting') {
      return res.status(400).json({
        success: false,
        message: 'Homeowner is not available for evaluation'
      });
    }

    // Create Twilio room
    const roomName = `room_${homeowner._id}`;
    const twilioRoom = await createRoom(roomName);
    
    // Use the actual room name from Twilio (might be different if timestamped)
    const actualRoomName = twilioRoom.uniqueName || roomName;

    // Create evaluation record
    const evaluation = new Evaluation({
      homeowner: homeowner._id,
      agent: agentId,
      twilioRoomSid: twilioRoom.sid,
      status: 'active'
    });

    await evaluation.save();

    // Update homeowner status
    homeowner.status = 'in_call';
    await homeowner.save();

    // Define participant identities
    const agentIdentity = `agent_${agentId}`;
    const homeownerIdentity = `homeowner_${homeowner.sessionId}`;

    // Disconnect any existing participants with the same identities to prevent duplicate identity errors
    try {
      await disconnectParticipantByIdentity(twilioRoom.sid, agentIdentity);
      await disconnectParticipantByIdentity(twilioRoom.sid, homeownerIdentity);
    } catch (disconnectError) {
      console.warn('Error disconnecting existing participants:', disconnectError);
      // Continue anyway - this is not critical
    }

    // Generate access tokens for both participants
    const agentToken = generateAccessToken(agentIdentity, actualRoomName);
    const homeownerToken = generateAccessToken(homeownerIdentity, actualRoomName);

    // Emit socket events
    if (req.io) {
      req.io.emit('queue_updated', {
        type: 'homeowner_in_call',
        homeownerId: homeowner._id
      });

      req.io.to(`homeowner_${homeowner.sessionId}`).emit('call_started', {
        roomName: actualRoomName,
        token: homeownerToken
      });
    }

    res.json({
      success: true,
      data: {
        evaluation: {
          id: evaluation._id,
          roomName: actualRoomName,
          agentToken,
          twilioRoomSid: twilioRoom.sid
        },
        homeowner: {
          id: homeowner._id,
          name: homeowner.name,
          sessionId: homeowner.sessionId,
          prequalifyingAnswers: homeowner.prequalifyingAnswers
        }
      }
    });
  } catch (error) {
    console.error('Join evaluation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// End evaluation and set outcome
const endEvaluation = async (req, res) => {
  try {
    const { evaluationId } = req.params;
    const { outcome, agentNotes, outcomeTag, redirectUrl } = req.body;

    // Validate outcome
    const validOutcomes = ['book_install', 'follow_up_later', 'not_a_fit'];
    if (!validOutcomes.includes(outcome)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid outcome'
      });
    }

    // Find evaluation
    const evaluation = await Evaluation.findById(evaluationId)
      .populate('homeowner', 'sessionId name status')
      .populate('agent', 'name email');

    if (!evaluation) {
      return res.status(404).json({
        success: false,
        message: 'Evaluation not found'
      });
    }

    if (evaluation.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Evaluation is not active'
      });
    }

    // Update evaluation
    evaluation.outcome = outcome;
    evaluation.agentNotes = agentNotes || '';
    evaluation.outcomeTag = outcomeTag;
    evaluation.redirectUrl = redirectUrl;
    evaluation.endTime = new Date();
    evaluation.status = 'completed';

    await evaluation.save();

    // Update homeowner status
    const homeowner = await Homeowner.findById(evaluation.homeowner._id);
    homeowner.status = 'completed';
    homeowner.completedAt = new Date();
    await homeowner.save();

    // Complete Twilio room
    try {
      await completeRoom(evaluation.twilioRoomSid);
    } catch (twilioError) {
      console.error('Error completing Twilio room:', twilioError);
      // Don't fail the request if Twilio fails
    }

    // Emit socket events
    if (req.io) {
      req.io.emit('queue_updated', {
        type: 'evaluation_completed',
        evaluationId: evaluation._id
      });

      // Notify homeowner about the outcome
      req.io.to(`homeowner_${homeowner.sessionId}`).emit('evaluation_completed', {
        outcome,
        redirectUrl: outcome === 'book_install' ? redirectUrl : null
      });
    }

    res.json({
      success: true,
      data: {
        evaluation: {
          id: evaluation._id,
          outcome: evaluation.outcome,
          duration: evaluation.duration,
          endTime: evaluation.endTime
        }
      }
    });
  } catch (error) {
    console.error('End evaluation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Reconnect to an existing evaluation (handles duplicate identity scenarios)
const reconnectToEvaluation = async (req, res) => {
  try {
    const { evaluationId } = req.params;
    const agentId = req.user._id;

    // Find active evaluation
    const evaluation = await Evaluation.findById(evaluationId)
      .populate('homeowner', 'sessionId name status');

    if (!evaluation) {
      return res.status(404).json({
        success: false,
        message: 'Evaluation not found'
      });
    }

    if (evaluation.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Evaluation is not active'
      });
    }

    if (evaluation.agent.toString() !== agentId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to reconnect to this evaluation'
      });
    }

    // Define participant identities
    const agentIdentity = `agent_${agentId}`;
    const homeownerIdentity = `homeowner_${evaluation.homeowner.sessionId}`;

    // Disconnect existing participants with same identities
    try {
      await disconnectParticipantByIdentity(evaluation.twilioRoomSid, agentIdentity);
      await disconnectParticipantByIdentity(evaluation.twilioRoomSid, homeownerIdentity);
    } catch (disconnectError) {
      console.warn('Error disconnecting existing participants during reconnect:', disconnectError);
    }

    // Generate new access tokens
    const agentToken = generateAccessToken(agentIdentity, evaluation.twilioRoomSid);
    const homeownerToken = generateAccessToken(homeownerIdentity, evaluation.twilioRoomSid);

    // Notify homeowner of reconnection
    if (req.io) {
      req.io.to(`homeowner_${evaluation.homeowner.sessionId}`).emit('agent_reconnected', {
        token: homeownerToken
      });
    }

    res.json({
      success: true,
      data: {
        evaluation: {
          id: evaluation._id,
          roomName: evaluation.twilioRoomSid,
          agentToken,
          twilioRoomSid: evaluation.twilioRoomSid
        },
        homeowner: {
          id: evaluation.homeowner._id,
          name: evaluation.homeowner.name,
          sessionId: evaluation.homeowner.sessionId
        }
      }
    });
  } catch (error) {
    console.error('Reconnect to evaluation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get evaluation history (for agents)
const getEvaluationHistory = async (req, res) => {
  try {
    const agentId = req.user._id;
    const { page = 1, limit = 10 } = req.query;

    const evaluations = await Evaluation.find({ agent: agentId })
      .populate('homeowner', 'name email city sessionId')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Evaluation.countDocuments({ agent: agentId });

    res.json({
      success: true,
      data: {
        evaluations,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get evaluation history error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

module.exports = {
  getQueue,
  joinEvaluation,
  endEvaluation,
  reconnectToEvaluation,
  getEvaluationHistory
};
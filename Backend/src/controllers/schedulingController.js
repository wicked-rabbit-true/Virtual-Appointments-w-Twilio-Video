const Scheduling = require('../models/Scheduling');
const { sendSchedulingNotification } = require('../services/emailService');

// Create a new scheduling request
const createSchedulingRequest = async (req, res) => {
  try {
    const { name, email, phone, preferredDate, preferredTime, notes } = req.body;

    // Validate required fields
    if (!name || !email || !phone || !preferredDate || !preferredTime) {
      return res.status(400).json({
        success: false,
        message: 'All required fields must be provided'
      });
    }

    // Check if the preferred date is in the future
    const requestedDate = new Date(preferredDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (requestedDate < today) {
      return res.status(400).json({
        success: false,
        message: 'Preferred date must be in the future'
      });
    }

    // Create scheduling request
    const schedulingRequest = new Scheduling({
      name,
      email,
      phone,
      preferredDate: requestedDate,
      preferredTime,
      notes: notes || ''
    });

    await schedulingRequest.save();

    // Send email notification to agents
    try {
      await sendSchedulingNotification(schedulingRequest);
    } catch (emailError) {
      console.error('Failed to send email notification:', emailError);
      // Don't fail the request if email fails
    }

    // Notify agents via socket
    if (req.socketService) {
      req.socketService.notifyNewSchedulingRequest({
        id: schedulingRequest._id,
        name: schedulingRequest.name,
        email: schedulingRequest.email,
        preferredDate: schedulingRequest.preferredDate,
        preferredTime: schedulingRequest.preferredTime,
        status: schedulingRequest.status
      });
    }

    res.status(201).json({
      success: true,
      message: 'Scheduling request submitted successfully',
      data: {
        schedulingId: schedulingRequest._id,
        preferredDate: schedulingRequest.preferredDate,
        preferredTime: schedulingRequest.preferredTime,
        status: schedulingRequest.status
      }
    });
  } catch (error) {
    console.error('Create scheduling request error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get all scheduling requests (for agents/admin)
const getSchedulingRequests = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    const query = {};
    if (status) {
      query.status = status;
    }

    const schedulingRequests = await Scheduling.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Scheduling.countDocuments(query);

    res.json({
      success: true,
      data: {
        schedulingRequests,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get scheduling requests error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Update scheduling request status
const updateSchedulingRequest = async (req, res) => {
  try {
    const { schedulingId } = req.params;
    const { status, scheduledDate, scheduledTime, agentId } = req.body;

    const schedulingRequest = await Scheduling.findById(schedulingId);
    if (!schedulingRequest) {
      return res.status(404).json({
        success: false,
        message: 'Scheduling request not found'
      });
    }

    // Update fields
    if (status) schedulingRequest.status = status;
    if (scheduledDate) schedulingRequest.scheduledDate = new Date(scheduledDate);
    if (scheduledTime) schedulingRequest.scheduledTime = scheduledTime;
    if (agentId) schedulingRequest.agent = agentId;

    // Set confirmation timestamp
    if (status === 'confirmed' && !schedulingRequest.confirmedAt) {
      schedulingRequest.confirmedAt = new Date();
    }

    await schedulingRequest.save();

    // TODO: Send confirmation email to customer
    // TODO: Send notification to assigned agent

    res.json({
      success: true,
      message: 'Scheduling request updated successfully',
      data: {
        schedulingRequest
      }
    });
  } catch (error) {
    console.error('Update scheduling request error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get scheduling request by ID
const getSchedulingRequest = async (req, res) => {
  try {
    const { schedulingId } = req.params;

    const schedulingRequest = await Scheduling.findById(schedulingId)
      .populate('agent', 'name email');

    if (!schedulingRequest) {
      return res.status(404).json({
        success: false,
        message: 'Scheduling request not found'
      });
    }

    res.json({
      success: true,
      data: {
        schedulingRequest
      }
    });
  } catch (error) {
    console.error('Get scheduling request error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Delete scheduling request
const deleteSchedulingRequest = async (req, res) => {
  try {
    const { schedulingId } = req.params;

    const schedulingRequest = await Scheduling.findById(schedulingId);
    if (!schedulingRequest) {
      return res.status(404).json({
        success: false,
        message: 'Scheduling request not found'
      });
    }

    await Scheduling.findByIdAndDelete(schedulingId);

    res.json({
      success: true,
      message: 'Scheduling request deleted successfully'
    });
  } catch (error) {
    console.error('Delete scheduling request error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

module.exports = {
  createSchedulingRequest,
  getSchedulingRequests,
  updateSchedulingRequest,
  getSchedulingRequest,
  deleteSchedulingRequest
};
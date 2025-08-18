const express = require('express');
const router = express.Router();
const {
  joinQueue,
  getQueueStatus,
  getVideoToken,
  updateProfile
} = require('../controllers/homeownerController');
const {
  joinQueueValidation,
  sessionIdValidation,
  updateProfileValidation
} = require('../validators/homeownerValidators');
const validatorHandler = require('../middlewares/validatorHandler');

// POST /api/homeowner/join-queue
router.post('/join-queue', joinQueueValidation, validatorHandler, joinQueue);

// GET /api/homeowner/:sessionId/status
router.get('/:sessionId/status', sessionIdValidation, validatorHandler, getQueueStatus);

// GET /api/homeowner/:sessionId/video-token
router.get('/:sessionId/video-token', sessionIdValidation, validatorHandler, getVideoToken);

// PUT /api/homeowner/:sessionId/profile
router.put('/:sessionId/profile', updateProfileValidation, validatorHandler, updateProfile);

module.exports = router;
const express = require('express');
const router = express.Router();
const {
  createSchedulingRequest,
  getSchedulingRequests,
  updateSchedulingRequest,
  getSchedulingRequest,
  deleteSchedulingRequest
} = require('../controllers/schedulingController');
const { authenticateToken } = require('../middlewares/auth');
const {
  createSchedulingRequestValidation,
  schedulingIdValidation,
  updateSchedulingRequestValidation,
  getSchedulingRequestsValidation
} = require('../validators/schedulingValidators');
const validatorHandler = require('../middlewares/validatorHandler');

// Public routes
router.post('/request', createSchedulingRequestValidation, validatorHandler, createSchedulingRequest);

// Protected routes (require authentication)
router.use(authenticateToken); // All routes below require authentication

router.get('/', getSchedulingRequestsValidation, validatorHandler, getSchedulingRequests);
router.get('/:schedulingId', schedulingIdValidation, validatorHandler, getSchedulingRequest);
router.put('/:schedulingId', updateSchedulingRequestValidation, validatorHandler, updateSchedulingRequest);
router.delete('/:schedulingId', schedulingIdValidation, validatorHandler, deleteSchedulingRequest);

module.exports = router;
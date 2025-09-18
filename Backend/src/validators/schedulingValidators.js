const { body, param, query } = require('express-validator');

const createSchedulingRequestValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  
  body('phone')
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  
  body('preferredDate')
    .isISO8601()
    .withMessage('Please provide a valid date in ISO format')
    .custom((value) => {
      const date = new Date(value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (date < today) {
        throw new Error('Preferred date must be in the future');
      }
      return true;
    }),
  
  body('preferredTime')
    .custom((value) => {
      // Accept both 12-hour format (with AM/PM) and 24-hour format
      const twelveHourFormat = /^(1[0-2]|0?[1-9]):[0-5][0-9]\s?(AM|PM)$/i;
      const twentyFourHourFormat = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      
      if (!twelveHourFormat.test(value) && !twentyFourHourFormat.test(value)) {
        throw new Error('Please provide a valid time in HH:MM format or HH:MM AM/PM format');
      }
      return true;
    }),
  
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes must be less than 500 characters')
];

const schedulingIdValidation = [
  param('schedulingId')
    .isMongoId()
    .withMessage('Invalid scheduling ID format')
];

const updateSchedulingRequestValidation = [
  ...schedulingIdValidation,
  body('status')
    .optional()
    .isIn(['pending', 'confirmed', 'completed', 'cancelled'])
    .withMessage('Invalid status value'),
  
  body('scheduledDate')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid date in ISO format'),
  
  body('scheduledTime')
    .optional()
    .custom((value) => {
      if (!value) return true; // Optional field
      
      // Accept both 12-hour format (with AM/PM) and 24-hour format
      const twelveHourFormat = /^(1[0-2]|0?[1-9]):[0-5][0-9]\s?(AM|PM)$/i;
      const twentyFourHourFormat = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      
      if (!twelveHourFormat.test(value) && !twentyFourHourFormat.test(value)) {
        throw new Error('Please provide a valid time in HH:MM format or HH:MM AM/PM format');
      }
      return true;
    }),
  
  body('agentNotes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Agent notes must be less than 1000 characters')
];

const getSchedulingRequestsValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('status')
    .optional()
    .isIn(['pending', 'confirmed', 'completed', 'cancelled'])
    .withMessage('Invalid status filter')
];

module.exports = {
  createSchedulingRequestValidation,
  schedulingIdValidation,
  updateSchedulingRequestValidation,
  getSchedulingRequestsValidation
};
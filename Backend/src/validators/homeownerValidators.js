const { body, param } = require('express-validator');

const joinQueueValidation = [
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
  
  body('city')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('City must be between 2 and 50 characters'),
  
  body('prequalifyingAnswers')
    .optional()
    .isArray()
    .withMessage('Prequalifying answers must be an array')
];

const sessionIdValidation = [
  param('sessionId')
    .isUUID()
    .withMessage('Invalid session ID format')
];

const updateProfileValidation = [
  ...sessionIdValidation,
  body('resume')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Resume text must be less than 1000 characters'),
  
  body('profileDetails')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Profile details must be less than 2000 characters')
];

module.exports = {
  joinQueueValidation,
  sessionIdValidation,
  updateProfileValidation
};
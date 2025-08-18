const express = require('express');
const router = express.Router();
const { login, register, getCurrentUser, logout } = require('../controllers/authController');
const { authenticateToken } = require('../middlewares/auth');
const { loginValidation, registerValidation } = require('../validators/authValidators');
const validatorHandler = require('../middlewares/validatorHandler');

// POST /api/auth/login
router.post('/login', loginValidation, validatorHandler, login);

// POST /api/auth/register
router.post('/register', registerValidation, validatorHandler, register);

// GET /api/auth/me
router.get('/me', authenticateToken, getCurrentUser);

// POST /api/auth/logout
router.post('/logout', authenticateToken, logout);

module.exports = router;
const express = require('express');
const router = express.Router();
const {
  getQueue,
  joinEvaluation,
  endEvaluation,
  getEvaluationHistory
} = require('../controllers/evaluationController');
const { authenticateToken, requireAgent } = require('../middlewares/auth');

// GET /api/evaluation/queue
router.get('/queue', authenticateToken, requireAgent, getQueue);

// POST /api/evaluation/join/:homeownerId
router.post('/join/:homeownerId', authenticateToken, requireAgent, joinEvaluation);

// PUT /api/evaluation/:evaluationId/end
router.put('/:evaluationId/end', authenticateToken, requireAgent, endEvaluation);

// GET /api/evaluation/history
router.get('/history', authenticateToken, requireAgent, getEvaluationHistory);

module.exports = router;
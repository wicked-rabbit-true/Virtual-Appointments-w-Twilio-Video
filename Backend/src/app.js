const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/database');

// Routes
const authRoutes = require('./routes/authRoutes');
const homeownerRoutes = require('./routes/homeownerRoutes');
const evaluationRoutes = require('./routes/evaluationRoutes');
const schedulingRoutes = require('./routes/schedulingRoutes');

// Create Express app
const app = express();

// Connect to MongoDB
connectDB();

// CORS configuration
const corsOptions = {
  origin: ['https://tap2connection.com', 'https://www.tap2connection.com', 'http://174.138.75.127'], // Allow this origin
  methods: ['GET', 'POST', 'PUT', 'DELETE'], // Allowed methods
  allowedHeaders: ['Content-Type', 'Authorization'], // Allowed headers
  optionsSuccessStatus: 200 // For legacy browser support
};

// Use CORS middleware
app.use(cors(corsOptions));

app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Add socket.io and socketService to request object (will be set from index.js)
app.use((req, res, next) => {
  req.io = app.io;
  req.socketService = app.socketService;
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Video Evaluation Platform API is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/homeowner', homeownerRoutes);
app.use('/api/evaluation', evaluationRoutes);
app.use('/api/scheduling', schedulingRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found'
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global error handler:', error);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message
  });
});

module.exports = app;
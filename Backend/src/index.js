require('dotenv').config();

const https = require('https');
const socketIo = require('socket.io');
const app = require('./app');
const SocketService = require('./services/socketService');
const fs = require('fs');

const PORT = process.env.PORT || 5000;

const options = {
    key: fs.readFileSync('/etc/nginx/ssl/twilio.work.gd.key'),
    cert: fs.readFileSync('/etc/nginx/ssl/twilio.work.gd.cer')
};

// Create HTTP server
const server = https.createServer(options, app).listen(PORT, () => {
    console.log(`Server running at https://localhost:${PORT}/`);
});

// Initialize Socket.IO
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'https://174.138.75.127:3031',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Create socket service instance
const socketService = new SocketService(io);

// Attach io and socketService to app for use in controllers
app.io = io;
app.socketService = socketService;

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);
  
  let currentSessionId = null;
  let currentAgentId = null;

  // Handle homeowner joining a room for queue updates
  socket.on('join_homeowner_room', (sessionId) => {
    currentSessionId = sessionId;
    socket.join(`homeowner_${sessionId}`);
    console.log(`Homeowner ${sessionId} joined room`);
  });

  // Handle agent joining the dashboard
  socket.on('join_agent_dashboard', (agentId) => {
    currentAgentId = agentId;
    socket.join('agent_dashboard');
    socket.join(`agent_${agentId}`);
    console.log(`Agent ${agentId} joined dashboard`);
  });

  // Handle agent leaving dashboard
  socket.on('leave_agent_dashboard', (agentId) => {
    socket.leave('agent_dashboard');
    socket.leave(`agent_${agentId}`);
    console.log(`Agent ${agentId} left dashboard`);
  });

  // Handle homeowner leaving room
  socket.on('leave_homeowner_room', (sessionId) => {
    socket.leave(`homeowner_${sessionId}`);
    console.log(`Homeowner ${sessionId} left room`);
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    
    if (currentSessionId) {
      socketService.handleHomeownerDisconnect(currentSessionId);
    }
    
    if (currentAgentId) {
      socketService.handleAgentDisconnect(currentAgentId);
    }
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`🚀 Video Evaluation Platform API running on port ${PORT}`);
  console.log(`📱 Frontend URL: ${process.env.FRONTEND_URL || 'https://174.138.75.127:3031'}`);
  console.log(`📊 Health check: https://174.138.75.127:${PORT}/health`);
});

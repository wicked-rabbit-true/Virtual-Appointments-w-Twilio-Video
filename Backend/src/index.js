require('dotenv').config();

const http = require('http');
const socketIo = require('socket.io');
const app = require('./app');
const SocketService = require('./services/socketService');
const fs = require('fs');

const PORT = process.env.PORT || 5000;

const options = {
    key: fs.readFileSync('/etc/nginx/ssl/tap2connection.com.key'), // Corrected to .key
    cert: fs.readFileSync('/etc/nginx/ssl/tap2connection.com.pem') // Assuming .pem is correct
};

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
const io = socketIo(server, {
    cors: {
        origin: process.env.FRONTEND_URL || 'https://tap2connection.com',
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
    console.log(`📱 Frontend URL: ${process.env.FRONTEND_URL || 'https://tap2connection.com'}`);
    console.log(`📊 Health check: http://174.138.75.127/api/health`);
});

// Error handling for server startup
server.on('error', (error) => {
    console.error('Server error:', error);
});
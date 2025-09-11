# Video Evaluation Platform - Backend

Real-time video evaluation platform backend with MongoDB, Socket.IO, and Twilio Video integration.

## ✨ Features

- 🚀 **RESTful API** with Express.js
- ⚡ **Real-time communication** with Socket.IO
- 📊 **MongoDB** data persistence with Mongoose
- 🎥 **Twilio Video** integration for video calls
- 🔐 **JWT Authentication** for secure access
- 👥 **Agent & Homeowner** management
- ✅ **Input validation** with express-validator
- 📧 **Email notifications** with Nodemailer/SendGrid
- 🔄 **Auto-generated video tokens** for secure access
- 📋 **Queue management** for evaluation scheduling

## 🏗️ Architecture

```
Backend/
├── src/
│   ├── controllers/     # Business logic
│   ├── models/         # MongoDB schemas
│   ├── routes/         # API endpoints
│   ├── middlewares/    # Authentication, validation
│   ├── services/       # Email, Socket.IO services
│   ├── validators/     # Input validation schemas
│   ├── config/         # Database, Twilio config
│   └── database/       # Seed scripts
├── env.example         # Environment variables template
└── README.md
```

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd Backend
npm install
```

### 2. Environment Setup
Copy the example environment file and configure it:
```bash
cp env.example .env
```

Edit `.env` with your actual credentials:
```env
# Database
MONGODB_URI=mongodb://tap2connection.com:27017/virtual_appointment

# JWT
JWT_SECRET=your_super_secure_jwt_secret_key

# Twilio Video (Required)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_API_KEY=your_twilio_api_key
TWILIO_API_SECRET=your_twilio_api_secret

# Email (Optional)
SENDGRID_API_KEY=your_sendgrid_api_key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
```

### 3. Database Setup
Ensure MongoDB is running, then seed the database:
```bash
npm run db:seed
```

### 4. Start the Server
```bash
# Development
npm run dev

# Production
npm start
```

## 📝 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - Agent registration
- `POST /api/auth/login` - Agent login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Homeowner Endpoints
- `POST /api/homeowner/join-queue` - Join evaluation queue
- `GET /api/homeowner/:sessionId/status` - Get queue status
- `GET /api/homeowner/:sessionId/video-token` - Get video token
- `PUT /api/homeowner/:sessionId/profile` - Update profile

### Evaluation Endpoints
- `GET /api/evaluation/queue` - Get evaluation queue
- `POST /api/evaluation/join/:homeownerId` - Join evaluation
- `PUT /api/evaluation/:evaluationId/end` - End evaluation
- `GET /api/evaluation/history` - Get evaluation history

### Scheduling Endpoints
- `POST /api/scheduling/request` - Create scheduling request
- `GET /api/scheduling` - Get scheduling requests (protected)
- `GET /api/scheduling/:id` - Get specific request (protected)
- `PUT /api/scheduling/:id` - Update request (protected)
- `DELETE /api/scheduling/:id` - Delete request (protected)

## 🔄 Real-time Events (Socket.IO)

### Client to Server
- `join_homeowner_room(sessionId)` - Join homeowner room
- `join_agent_dashboard(agentId)` - Join agent dashboard
- `leave_homeowner_room(sessionId)` - Leave homeowner room
- `leave_agent_dashboard(agentId)` - Leave agent dashboard

### Server to Client
- `queue_updated` - Queue status changed
- `call_started` - Video call initiated
- `evaluation_completed` - Evaluation finished
- `new_scheduling_request` - New scheduling request
- `scheduling_updated` - Scheduling request updated

## 🗄️ Database Models

### User (Agent)
```javascript
{
  email: String,
  password: String (hashed),
  name: String,
  role: 'agent',
  isActive: Boolean,
  lastLogin: Date
}
```

### Homeowner
```javascript
{
  sessionId: UUID,
  name: String,
  email: String,
  phone: String,
  city: String,
  prequalifyingAnswers: Array,
  status: 'waiting' | 'in_call' | 'completed',
  joinedAt: Date
}
```

### Evaluation
```javascript
{
  homeowner: ObjectId,
  agent: ObjectId,
  twilioRoomSid: String,
  startTime: Date,
  endTime: Date,
  duration: Number,
  outcome: 'book_install' | 'follow_up_later' | 'not_a_fit',
  agentNotes: String,
  status: 'active' | 'completed' | 'cancelled'
}
```

### Scheduling
```javascript
{
  name: String,
  email: String,
  phone: String,
  preferredDate: Date,
  preferredTime: String,
  notes: String,
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
}
```

## 🔧 Configuration

### Required Environment Variables
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - JWT signing secret
- `TWILIO_ACCOUNT_SID` - Twilio Account SID
- `TWILIO_API_KEY` - Twilio API Key
- `TWILIO_API_SECRET` - Twilio API Secret

### Optional Environment Variables
- `PORT` - Server port (default: 5000)
- `FRONTEND_URL` - Frontend URL for CORS (default: https://tap2connection.com:3031)
- `SENDGRID_API_KEY` - SendGrid API key for emails
- `SENDGRID_FROM_EMAIL` - From email address
- `AGENT_NOTIFICATION_EMAIL` - Agent notification email

## 🧪 Testing

### Health Check
```bash
curl https://tap2connection.com/health
```

### Test Credentials (from seed)
- **Email**: john@example.com
- **Password**: password123

## 🚀 Deployment

1. Set production environment variables
2. Build and deploy to your hosting service
3. Ensure MongoDB is accessible
4. Configure Twilio webhooks if needed

## 🤝 Contributing

1. Follow existing code patterns
2. Add validation for new endpoints
3. Update documentation
4. Test thoroughly

## 📄 License

ISC License
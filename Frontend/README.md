# Video Evaluation Platform

A real-time video evaluation platform using MongoDB, Twilio Video, React, and Node.js. This platform connects homeowners with agents for live video evaluations.

## Features

### Homeowner Flow
1. **Welcome Screen** - Start evaluation or schedule for later
2. **Information Input** - Name, email, phone, city
3. **Prequalifying Questions** - 1-3 questions (Yes/No, multiple choice, short answer)
4. **Waiting Room** - Queue position with real-time updates
5. **Live Video Call** - Twilio Video integration with controls
6. **Post-Evaluation** - Profile upload and outcome handling

### Agent Flow
1. **Login Screen** - Secure authentication
2. **Dashboard** - Queue view with waiting homeowners
3. **Live Evaluation** - Video call with homeowner details and notes
4. **Outcome Actions** - Book install, follow up, or not a fit
5. **Notes & Tagging** - Agent notes and outcome categorization
6. **History View** - Past evaluations with filtering

## Tech Stack

### Backend
- **Node.js** with Express
- **MongoDB** with Mongoose
- **Twilio Video** for video calls
- **Socket.IO** for real-time updates
- **JWT** for authentication
- **bcryptjs** for password hashing

### Frontend
- **React 18** with Vite
- **Material-UI** for components
- **Framer Motion** for animations
- **Socket.IO Client** for real-time updates
- **Twilio Video SDK** for video calls
- **React Hook Form** with Yup validation

## Quick Start

### Prerequisites
- Node.js 18+ and npm/yarn
- MongoDB (local or cloud)
- Twilio Account (for video features)

### 1. Backend Setup

```bash
cd Financial-SaaS-Backend

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration:
# - MONGODB_URI
# - TWILIO_ACCOUNT_SID
# - TWILIO_API_KEY
# - TWILIO_API_SECRET
# - JWT_SECRET

# Seed the database with sample agents
npm run db:seed

# Start the backend server
npm run dev
```

The backend will run on https://tap2connection.com

### 2. Frontend Setup

```bash
cd Financial-SaaS-Frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```

The frontend will run on https://tap2connection.com:3000

## Environment Configuration

### Backend (.env)
```bash
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://tap2connection.com:27017/video-evaluation-platform
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_API_KEY=your-twilio-api-key
TWILIO_API_SECRET=your-twilio-api-secret
FRONTEND_URL=https://tap2connection.com:3000
```

### Frontend (.env)
```bash
VITE_API_BASE_URL=https://tap2connection.com/api
```

## Default Login Credentials

After running `npm run db:seed` in the backend, you can use these credentials:

- **Email:** john@example.com
- **Password:** password123

Additional test accounts:
- sarah@example.com / password123
- mike@example.com / password123

## API Endpoints

### Authentication
- `POST /api/auth/login` - Agent login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Homeowner
- `POST /api/homeowner/join-queue` - Join evaluation queue
- `GET /api/homeowner/:sessionId/status` - Get queue status
- `GET /api/homeowner/:sessionId/video-token` - Get video token
- `PUT /api/homeowner/:sessionId/profile` - Update profile

### Evaluation
- `GET /api/evaluation/queue` - Get waiting homeowners (agents only)
- `POST /api/evaluation/join/:homeownerId` - Join evaluation
- `PUT /api/evaluation/:evaluationId/end` - End evaluation
- `GET /api/evaluation/history` - Get evaluation history

## Database Schema

### User (Agents)
- name, email, password (hashed)
- role (agent)
- isActive, lastLogin

### Homeowner
- sessionId (unique)
- name, email, phone, city
- prequalifyingAnswers[]
- status (waiting, in_call, completed, cancelled)

### Evaluation
- homeowner (ref), agent (ref)
- twilioRoomSid, startTime, endTime, duration
- outcome, agentNotes, outcomeTag, redirectUrl
- status (active, completed, cancelled)

## Socket.IO Events

### Client → Server
- `join_homeowner_room` - Join homeowner queue updates
- `join_agent_dashboard` - Join agent dashboard updates

### Server → Client
- `queue_updated` - Queue status changed
- `call_started` - Video call initiated
- `evaluation_completed` - Evaluation ended

## Video Integration

The platform uses **Twilio Video** for real-time video calls:

1. **Room Creation**: Automatic room creation when agent joins homeowner
2. **Access Tokens**: JWT-based tokens for secure room access
3. **Controls**: Mute/unmute audio, enable/disable video, end call
4. **Responsive**: Works on desktop and mobile devices

## Deployment Considerations

### Backend
- Set `NODE_ENV=production`
- Use environment variables for all secrets
- Consider using PM2 for process management
- Set up MongoDB with authentication
- Configure CORS for production domains

### Frontend
- Build with `npm run build`
- Serve static files with nginx/Apache
- Update API base URL for production
- Enable HTTPS for secure video calls

### Twilio
- Use production Twilio credentials
- Set up webhooks for room events (optional)
- Monitor usage and billing

## Development Notes

### Real-time Features
- Socket.IO handles queue updates and call notifications
- Automatic reconnection on network issues
- Room-based communication for targeted updates

### Security
- JWT authentication for agents
- Session-based identification for homeowners
- Input validation with Joi/Yup
- CORS configuration for API protection

### Performance
- Efficient MongoDB queries with indexing
- React component optimization with memo/useMemo
- Video track management for bandwidth optimization

## Troubleshooting

### Common Issues

1. **Video not working**: Check Twilio credentials and browser permissions
2. **Socket connection failed**: Verify backend is running and CORS settings
3. **MongoDB connection error**: Check connection string and database status
4. **Authentication issues**: Verify JWT secret and token storage

### Debug Mode
Enable debug logging by setting:
- Backend: `DEBUG=socket.io:*`
- Frontend: Open browser dev tools → Network/Console tabs

## Support

For technical questions or issues:
1. Check console logs for error messages
2. Verify environment variables are set correctly
3. Ensure all dependencies are installed with correct versions
4. Test with sample credentials provided

## License

This project is for demonstration purposes. Please ensure you have proper licensing for production use of all dependencies and services.
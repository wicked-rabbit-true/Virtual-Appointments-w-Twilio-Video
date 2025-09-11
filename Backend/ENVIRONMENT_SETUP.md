# Environment Setup Guide

## Backend Environment Configuration

Create a `.env` file in the `Backend` directory with the following variables:

```env
# Database
MONGODB_URI=mongodb://tap2connection.com:27017/virtual_appointment
NODE_ENV=development

# Server Configuration
PORT=5000
FRONTEND_URL=https://tap2connection.com

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here_make_it_long_and_secure
JWT_EXPIRE=7d

# Twilio Video Configuration
# Get these from your Twilio Console: https://console.twilio.com/
TWILIO_ACCOUNT_SID=your_twilio_account_sid_here
TWILIO_API_KEY=your_twilio_api_key_here
TWILIO_API_SECRET=your_twilio_api_secret_here

# Email Configuration (optional - for SendGrid)
SENDGRID_API_KEY=your_sendgrid_api_key_here
SENDGRID_FROM_EMAIL=your_email@domain.com

# Logging
LOG_LEVEL=info
```

## How to Get Twilio Credentials

1. **Sign up for Twilio**: Go to https://www.twilio.com/
2. **Get Account SID**: Found in your Twilio Console Dashboard
3. **Create API Key**: 
   - Go to Settings > API keys
   - Create a new API Key
   - Copy the SID as `TWILIO_API_KEY`
   - Copy the Secret as `TWILIO_API_SECRET`

## Frontend Environment Configuration

The frontend already has a `vite.env` file configured to point to the backend API.

## Quick Setup Commands

```bash
# Backend
cd Backend
cp ENVIRONMENT_SETUP.md .env
# Edit .env file with your actual credentials
npm install
npm run dev

# Frontend  
cd Frontend
npm install
npm run dev
```

## Database Setup

Make sure MongoDB is running on your system:
- Install MongoDB Community Edition
- Start MongoDB service
- The application will create the database automatically

## Testing the Setup

1. Start the backend: `npm run dev` in Backend directory
2. Start the frontend: `npm run dev` in Frontend directory
3. Navigate to https://tap2connection.com
4. Test the homeowner flow and agent login
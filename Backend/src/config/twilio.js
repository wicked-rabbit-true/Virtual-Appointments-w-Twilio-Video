const twilio = require('twilio');

const client = twilio(process.env.TWILIO_API_KEY, process.env.TWILIO_API_SECRET, {
  accountSid: process.env.TWILIO_ACCOUNT_SID
});

// Generate access token for video rooms
const generateAccessToken = (identity, roomName) => {
  const AccessToken = twilio.jwt.AccessToken;
  const VideoGrant = AccessToken.VideoGrant;

  const token = new AccessToken(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_API_KEY,
    process.env.TWILIO_API_SECRET,
    { identity }
  );

  const videoGrant = new VideoGrant({
    room: roomName
  });

  token.addGrant(videoGrant);
  return token.toJwt();
};

// Create a video room
const createRoom = async (roomName) => {
  try {
    const room = await client.video.v1.rooms.create({
      uniqueName: roomName,
      type: 'group',
      maxParticipants: 2
    });
    return room;
  } catch (error) {
    console.error('Error creating room:', error);
    throw error;
  }
};

// Complete a room
const completeRoom = async (roomSid) => {
  try {
    const room = await client.video.v1.rooms(roomSid).update({
      status: 'completed'
    });
    return room;
  } catch (error) {
    console.error('Error completing room:', error);
    throw error;
  }
};

module.exports = {
  client,
  generateAccessToken,
  createRoom,
  completeRoom
};
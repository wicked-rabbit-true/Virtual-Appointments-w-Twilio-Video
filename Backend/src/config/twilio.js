const twilio = require('twilio');

const client = twilio(process.env.TWILIO_API_KEY, process.env.TWILIO_API_SECRET, {
  accountSid: process.env.TWILIO_ACCOUNT_SID
});

// Generate access token for video rooms following Twilio security best practices
const generateAccessToken = (identity, roomName, options = {}) => {
  const AccessToken = twilio.jwt.AccessToken;
  const VideoGrant = AccessToken.VideoGrant;

  // Token expires in 1 hour by default (good security practice)
  const defaultTtl = 3600; // 1 hour in seconds
  const ttl = options.ttl || defaultTtl;

  const token = new AccessToken(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_API_KEY,
    process.env.TWILIO_API_SECRET,
    { 
      identity,
      ttl // Token Time To Live
    }
  );

  // Video grant with specific room access and permissions
  const videoGrant = new VideoGrant({
    room: roomName // Participant can only join this specific room
  });

  token.addGrant(videoGrant);
  
  console.log(`Generated Access Token for ${identity} to join room ${roomName}, expires in ${ttl} seconds`);
  return token.toJwt();
};

// Create a video room (or return existing active room)
const createRoom = async (roomName) => {
  try {
    // First, try to create the room
    const room = await client.video.v1.rooms.create({
      uniqueName: roomName,
      type: 'group',
      maxParticipants: 2
    });
    return room;
  } catch (error) {
    // If room already exists (error code 53113), try to fetch it
    if (error.code === 53113) {
      console.log(`Room ${roomName} already exists, fetching existing room...`);
      try {
        const existingRoom = await client.video.v1.rooms(roomName).fetch();
        
        // If the room is completed, create a new one with timestamp
        if (existingRoom.status === 'completed') {
          const newRoomName = `${roomName}_${Date.now()}`;
          console.log(`Existing room is completed, creating new room: ${newRoomName}`);
          return await client.video.v1.rooms.create({
            uniqueName: newRoomName,
            type: 'group',
            maxParticipants: 2
          });
        }
        
        // If the room is still active, return it
        console.log(`Reusing existing active room: ${roomName}`);
        return existingRoom;
      } catch (fetchError) {
        console.error('Error fetching existing room:', fetchError);
        throw fetchError;
      }
    }
    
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
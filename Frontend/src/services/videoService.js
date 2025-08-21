// Import Twilio Video from npm package
import Video from 'twilio-video';

class VideoService {
  constructor() {
    this.room = null;
    this.localTracks = null;
    this.remoteParticipants = new Map();
  }

  // Connect to video room
  async connectToRoom(token, roomName) {
    try {
      // Create local tracks
      this.localTracks = await Video.createLocalTracks({
        audio: true,
        video: { width: 640, height: 480 }
      });

      // Connect to room
      this.room = await Video.connect(token, {
        name: roomName,
        tracks: this.localTracks,
        audio: true,
        video: true
      });

      console.log('Connected to room:', this.room.name);
      return this.room;
    } catch (error) {
      console.error('Error connecting to room:', error);
      throw error;
    }
  }

  // Disconnect from room
  disconnectFromRoom() {
    if (this.room) {
      this.room.disconnect();
      this.room = null;
    }
    
    if (this.localTracks) {
      this.localTracks.forEach(track => {
        track.stop();
      });
      this.localTracks = null;
    }

    this.remoteParticipants.clear();
  }

  // Attach local video to DOM element
  attachLocalVideo(container) {
    if (this.localTracks) {
      const videoTrack = this.localTracks.find(track => track.kind === 'video');
      if (videoTrack && container) {
        container.appendChild(videoTrack.attach());
      }
    }
  }

  // Attach remote participant video to DOM element
  // eslint-disable-next-line class-methods-use-this
  attachRemoteVideo(participant, container) {
    if (container) {
      participant.tracks.forEach(publication => {
        if (publication.isSubscribed) {
          container.appendChild(publication.track.attach());
        }
      });

      // Listen for new tracks
      participant.on('trackSubscribed', track => {
        container.appendChild(track.attach());
      });

      participant.on('trackUnsubscribed', track => {
        track.detach().forEach(element => element.remove());
      });
    }
  }

  // Mute/unmute audio
  toggleAudio() {
    if (this.localTracks) {
      const audioTrack = this.localTracks.find(track => track.kind === 'audio');
      if (audioTrack) {
        if (audioTrack.isEnabled) {
          audioTrack.disable();
        } else {
          audioTrack.enable();
        }
        return !audioTrack.isEnabled;
      }
    }
    return false;
  }

  // Enable/disable video
  toggleVideo() {
    if (this.localTracks) {
      const videoTrack = this.localTracks.find(track => track.kind === 'video');
      if (videoTrack) {
        if (videoTrack.isEnabled) {
          videoTrack.disable();
        } else {
          videoTrack.enable();
        }
        return !videoTrack.isEnabled;
      }
    }
    return false;
  }

  // Get room participants count
  getParticipantsCount() {
    return this.room ? this.room.participants.size + 1 : 0; // +1 for local participant
  }

  // Check if connected to room
  isConnected() {
    return this.room && this.room.state === 'connected';
  }
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
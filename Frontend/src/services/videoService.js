// Import Twilio Video from npm package
import Video from 'twilio-video';

class VideoService {
  constructor() {
    this.room = null;
    this.localTracks = null;
    this.remoteParticipants = new Map();
    
    // Add cleanup on page unload to prevent duplicate connections
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.forceDisconnect();
      });
      
      // Also cleanup on visibility change (tab switching)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.room) {
          console.log('Tab hidden, maintaining connection...');
          // Keep connection but could add logic here if needed
        }
      });
    }
  }

  // Check media device permissions
  // eslint-disable-next-line class-methods-use-this
  async checkMediaPermissions() {
    try {
      // Check if mediaDevices API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Media devices not supported in this browser');
      }

      // Try to enumerate devices to check availability
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasCamera = devices.some(device => device.kind === 'videoinput');
      const hasMicrophone = devices.some(device => device.kind === 'audioinput');

      return { hasCamera, hasMicrophone, devices };
    } catch (error) {
      console.error('Error checking media permissions:', error);
      return { hasCamera: false, hasMicrophone: false, devices: [] };
    }
  }

  // Disconnect and cleanup any existing connection
  forceDisconnect() {
    if (this.room) {
      console.log('Force disconnecting from existing room...');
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

  // Connect to video room with better error handling
  async connectToRoom(token, roomName, retryOnDuplicate = true) {
    try {
      // Check media permissions first
      const { hasCamera, hasMicrophone } = await this.checkMediaPermissions();
      
      console.log('Media devices available:', { hasCamera, hasMicrophone });

      // Create local tracks based on available devices
      const trackOptions = {};
      
      if (hasMicrophone) {
        trackOptions.audio = true;
      } else {
        console.warn('No microphone detected, joining without audio');
        trackOptions.audio = false;
      }

      if (hasCamera) {
        trackOptions.video = { width: 640, height: 480 };
      } else {
        console.warn('No camera detected, joining without video');
        trackOptions.video = false;
      }

      // Only create tracks if we have at least one device
      if (trackOptions.audio || trackOptions.video) {
        try {
          this.localTracks = await Video.createLocalTracks(trackOptions);
        } catch (trackError) {
          console.error('Error creating local tracks:', trackError);
          
          // Try with audio only
          if (trackOptions.audio && trackOptions.video) {
            console.log('Retrying with audio only...');
            try {
              this.localTracks = await Video.createLocalTracks({ audio: true });
            } catch (audioError) {
              console.error('Failed to create audio track:', audioError);
              // Join without any local tracks
              this.localTracks = [];
            }
          } else {
            // Join without any local tracks
            this.localTracks = [];
          }
        }
      } else {
        console.log('No media devices available, joining without local tracks');
        this.localTracks = [];
      }

      // Connect to room
      this.room = await Video.connect(token, {
        name: roomName,
        tracks: this.localTracks,
        audio: !!trackOptions.audio,
        video: !!trackOptions.video
      });

      console.log('Connected to room:', this.room.name);
      return this.room;
    } catch (error) {
      console.error('Error connecting to room:', error);
      
      // Provide more specific error messages
      if (error.name === 'NotFoundError') {
        throw new Error('Camera or microphone not found. Please check your device connections and browser permissions.');
      } else if (error.name === 'NotAllowedError') {
        throw new Error('Camera and microphone access denied. Please allow access in your browser settings.');
      } else if (error.name === 'NotReadableError') {
        throw new Error('Camera or microphone is being used by another application. Please close other applications and try again.');
      } else if (error.name === 'OverconstrainedError') {
        throw new Error('Camera or microphone constraints could not be satisfied. Please check your device settings.');
      } else if (error.message && error.message.includes('duplicate identity')) {
        if (retryOnDuplicate) {
          console.log('Duplicate identity detected, cleaning up and retrying...');
          
          // Force disconnect any existing connections
          this.forceDisconnect();
          
          // Wait a moment for cleanup
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          // Retry once without retry flag to prevent infinite loop
          return this.connectToRoom(token, roomName, false);
        }
        throw new Error('You are already connected to this evaluation from another tab or window. Please close other instances and try again.');
      } else {
        throw new Error(`Failed to connect to video call: ${error.message}`);
      }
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

  // Request media permissions explicitly
  // eslint-disable-next-line class-methods-use-this
  async requestMediaPermissions() {
    try {
      // Request both audio and video permissions
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { width: 640, height: 480 }
      });
      
      // Stop the stream immediately as we just wanted to request permissions
      stream.getTracks().forEach(track => track.stop());
      
      return { success: true, message: 'Media permissions granted' };
    } catch (error) {
      console.error('Error requesting media permissions:', error);
      
      if (error.name === 'NotFoundError') {
        return { 
          success: false, 
          message: 'Camera or microphone not found. Please check your device connections.' 
        };
      }
      if (error.name === 'NotAllowedError') {
        return { 
          success: false, 
          message: 'Camera and microphone access denied. Please allow access in your browser settings and refresh the page.' 
        };
      }
      if (error.name === 'NotReadableError') {
        return { 
          success: false, 
          message: 'Camera or microphone is being used by another application. Please close other applications and try again.' 
        };
      }
      return { 
        success: false, 
        message: `Media access error: ${error.message}` 
      };
    }
  }
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
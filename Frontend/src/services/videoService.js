// Import Twilio Video from npm package
import Video from 'twilio-video';

class VideoService {
  constructor() {
    this.room = null;
    this.localTracks = null;
    this.remoteParticipants = new Map();
    
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.forceDisconnect();
      });
      
      document.addEventListener('pagehide', () => {
        this.forceDisconnect();
      });
      
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.room) {
          console.log('Tab hidden, maintaining connection...');
        }
      });
      
      window.addEventListener('focus', () => {
        if (this.room && this.room.state === 'disconnected') {
          console.log('Tab focused but room disconnected, may need to reconnect');
        }
      });
    }
  }

  // eslint-disable-next-line class-methods-use-this
  async checkMediaPermissions() {
    try {
      // Check for basic browser support first
      if (typeof navigator === 'undefined') {
        throw new Error('Navigator not available - browser compatibility issue');
      }

      // Check for secure context (HTTPS required for getUserMedia)
      const isSecureContext = typeof window !== 'undefined' && 
        (window.isSecureContext || window.location.protocol === 'file:' || window.location.hostname === 'localhost');
      
      if (!isSecureContext) {
        return {
          hasCamera: false,
          hasMicrophone: false,
          devices: [],
          error: 'Media devices require a secure context (HTTPS)',
          isLegacy: false,
          message: 'Please access this application over HTTPS or use localhost for development',
          needsHTTPS: true
        };
      }

      // Check for mediaDevices API support
      if (!navigator.mediaDevices) {
        // Try fallback for older browsers
        if (navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia) {
          console.warn('Using legacy getUserMedia API');
          return { 
            hasCamera: true, 
            hasMicrophone: true, 
            devices: [], 
            isLegacy: true,
            message: 'Using legacy media API - some features may be limited'
          };
        }
        throw new Error('Media devices not supported in this browser');
      }

      if (!navigator.mediaDevices.getUserMedia) {
        throw new Error('getUserMedia not supported in this browser');
      }

      // Try to enumerate devices to check availability
      let devices = [];
      let hasCamera = false;
      let hasMicrophone = false;

      try {
        devices = await navigator.mediaDevices.enumerateDevices();
        hasCamera = devices.some(device => device.kind === 'videoinput');
        hasMicrophone = devices.some(device => device.kind === 'audioinput');
      } catch (enumerateError) {
        console.warn('Could not enumerate devices, assuming devices are available:', enumerateError);
        // Assume devices are available if we can't enumerate them
        hasCamera = true;
        hasMicrophone = true;
      }

      return { 
        hasCamera, 
        hasMicrophone, 
        devices,
        isLegacy: false,
        message: 'Media devices available'
      };
    } catch (error) {
      console.error('Error checking media permissions:', error);
      return { 
        hasCamera: false, 
        hasMicrophone: false, 
        devices: [], 
        error: error.message,
        isLegacy: false,
        message: error.message
      };
    }
  }

  // Disconnect and cleanup any existing connection
  forceDisconnect() {
    console.log('Force disconnecting and cleaning up...');
    
    try {
      // Disconnect from room if connected
      if (this.room) {
        console.log('Disconnecting from room:', this.room.name);
        this.room.disconnect();
        this.room = null;
      }
      
      // Stop and clean up local tracks
      if (this.localTracks) {
        this.localTracks.forEach(track => {
          try {
            track.stop();
          } catch (error) {
            console.warn('Error stopping track:', error);
          }
        });
        this.localTracks = null;
      }

      // Clear remote participants
      this.remoteParticipants.clear();
      
      // Force cleanup of any remaining video elements
      const videoElements = document.querySelectorAll('video');
      videoElements.forEach(video => {
        if (video.srcObject) {
          video.srcObject = null;
        }
      });
      
      console.log('Force disconnect cleanup completed');
    } catch (error) {
      console.error('Error during force disconnect:', error);
    }
  }

  async connectToRoom(token, roomName) {
    try {
      const mediaCheck = await this.checkMediaPermissions();
      const { hasCamera, hasMicrophone, error: mediaError, isLegacy } = mediaCheck;
      
      console.log('Media devices check result:', mediaCheck);

      // If there's a critical media error, provide fallback options
      if (mediaError && !hasCamera && !hasMicrophone) {
        console.warn('No media devices available, attempting audio-only connection...');
      }

      const trackOptions = {};
      
      // Try audio first as it's more critical for communication
      if (hasMicrophone) {
        trackOptions.audio = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        };
      } else {
        console.warn('No microphone detected, joining without audio');
        trackOptions.audio = false;
      }

      // Video is secondary
      if (hasCamera) {
        trackOptions.video = { 
          width: { ideal: 640, max: 1280 }, 
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 30, max: 60 }
        };
      } else {
        console.warn('No camera detected, joining without video');
        trackOptions.video = false;
      }

      // Create local tracks with progressive fallback
      this.localTracks = [];
      
      if (trackOptions.audio || trackOptions.video) {
        try {
          this.localTracks = await Video.createLocalTracks(trackOptions);
          console.log('Successfully created local tracks:', this.localTracks.length);
        } catch (trackError) {
          console.error('Error creating local tracks:', trackError);
          
          // Progressive fallback strategy
          if (trackOptions.audio && trackOptions.video) {
            console.log('Retrying with audio only...');
            try {
              this.localTracks = await Video.createLocalTracks({ 
                audio: trackOptions.audio 
              });
            } catch (audioError) {
              console.error('Failed to create audio track:', audioError);
              
              // Last resort: try basic audio
              try {
                this.localTracks = await Video.createLocalTracks({ audio: true });
                console.log('Created basic audio track as fallback');
              } catch (basicError) {
                console.error('Failed to create basic audio track:', basicError);
                this.localTracks = [];
              }
            }
          } else if (trackOptions.audio) {
            // Try basic audio if specific audio config failed
            try {
              this.localTracks = await Video.createLocalTracks({ audio: true });
              console.log('Created basic audio track as fallback');
            } catch (basicError) {
              console.error('Failed to create basic audio track:', basicError);
              this.localTracks = [];
            }
          } else {
            this.localTracks = [];
          }
        }
      } else {
        console.log('No media devices available, joining without local tracks');
      }

      // Connect to room with available tracks
      const connectOptions = {
        name: roomName,
        tracks: this.localTracks
      };

      // Add audio/video preferences if we have tracks
      if (this.localTracks.length > 0) {
        connectOptions.audio = this.localTracks.some(track => track.kind === 'audio');
        connectOptions.video = this.localTracks.some(track => track.kind === 'video');
      }

      this.room = await Video.connect(token, connectOptions);

      console.log('Successfully connected to room:', this.room.name);
      console.log('Local tracks in room:', this.localTracks.length);
      
      return {
        room: this.room,
        mediaStatus: {
          hasAudio: this.localTracks.some(track => track.kind === 'audio'),
          hasVideo: this.localTracks.some(track => track.kind === 'video'),
          isLegacy,
          message: mediaCheck.message
        }
      };
    } catch (error) {
      console.error('Error connecting to room:', error);
      
      // Provide more specific error information
      if (error.message.includes('Media devices not supported')) {
        throw new Error('Your browser does not support video calling. Please use a modern browser like Chrome, Firefox, or Safari.');
      }
      if (error.message.includes('secure context')) {
        throw new Error('Video calls require a secure connection (HTTPS). Please ensure you are accessing the site securely.');
      }
      if (error.message.includes('NotAllowedError') || error.message.includes('Permission denied')) {
        throw new Error('Camera and microphone access was denied. Please allow access and refresh the page.');
      }
      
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

  // Request media permissions explicitly
  // eslint-disable-next-line class-methods-use-this
  async requestMediaPermissions() {
    try {
      // Check secure context first
      const isSecureContext = typeof window !== 'undefined' && 
        (window.isSecureContext || window.location.protocol === 'file:' || window.location.hostname === 'localhost');
      
      if (!isSecureContext) {
        return {
          success: false,
          message: 'Media devices require a secure context (HTTPS). Please access this application over HTTPS.',
          needsHTTPS: true
        };
      }

      // Check if mediaDevices API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return {
          success: false,
          message: 'Media devices API not supported in this browser. Please use a modern browser.',
          unsupported: true
        };
      }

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

  // Method to check connection health and recover if needed
  async checkConnectionHealth() {
    if (this.room) {
      const roomState = this.room.state;
      console.log('Room state:', roomState);
      
      if (roomState === 'disconnected') {
        console.log('Room disconnected, connection may need recovery');
        this.room = null;
        return { connected: false, needsRecovery: true };
      }
      
      if (roomState === 'connected') {
        return { connected: true, needsRecovery: false };
      }
      
      if (roomState === 'connecting' || roomState === 'reconnecting') {
        return { connected: false, needsRecovery: false, connecting: true };
      }
    }
    
    return { connected: false, needsRecovery: false };
  }

  // Get connection status for UI updates
  getConnectionStatus() {
    if (!this.room) {
      return { status: 'disconnected', participants: 0 };
    }
    
    return {
      status: this.room.state,
      participants: this.room.participants.size + 1, // +1 for local participant
      roomName: this.room.name
    };
  }
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
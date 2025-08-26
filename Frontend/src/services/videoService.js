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
      
      // Force cleanup of any remaining video elements (following Twilio's approach)
      const videoElements = document.querySelectorAll('video');
      videoElements.forEach(video => {
        if (video.srcObject) {
          video.srcObject = null;
        }
        // Additional cleanup for Chrome memory management
        video.load();
      });
      
      console.log('Force disconnect cleanup completed');
    } catch (error) {
      console.error('Error during force disconnect:', error);
    }
  }

  async connectToRoom(token, roomName) {
    try {
      // First request permissions explicitly
      const permissionResult = await this.requestMediaPermissions();
      
      if (!permissionResult.success) {
        console.warn('Media permissions denied:', permissionResult.message);
        // Continue without media - still allow text-based participation
      }

      // Now check what devices are actually available after permission request
      const { hasCamera, hasMicrophone } = await this.checkMediaPermissions();
      
      console.log('Media devices available:', { hasCamera, hasMicrophone });

      const trackOptions = {};
      
      if (hasMicrophone) {
        trackOptions.audio = true;
      } else {
        console.warn('No microphone detected, joining without audio');
        trackOptions.audio = false;
      }

      if (hasCamera) {
        trackOptions.video = { 
          width: 1280,
          height: 720,
          frameRate: 24,
          facingMode: 'user',
          name: `camera-${Date.now()}`
        };
      } else {
        console.warn('No camera detected, joining without video');
        trackOptions.video = false;
      }

      if (trackOptions.audio || trackOptions.video) {
        try {
          this.localTracks = await Video.createLocalTracks(trackOptions);
          console.log('Successfully created local tracks:', this.localTracks.map(t => t.kind));
        } catch (trackError) {
          console.error('Error creating local tracks:', trackError);
          
          // Try fallback strategies
          if (trackOptions.audio && trackOptions.video) {
            console.log('Retrying with audio only...');
            try {
              this.localTracks = await Video.createLocalTracks({ audio: true });
            } catch (audioError) {
              console.error('Failed to create audio track:', audioError);
              console.log('Retrying with video only...');
              try {
                this.localTracks = await Video.createLocalTracks({ 
                  video: { 
                    width: 640, 
                    height: 480,
                    frameRate: 24,
                    facingMode: 'user',
                    name: `camera-fallback-${Date.now()}`
                  } 
                });
              } catch (videoError) {
                console.error('Failed to create video track:', videoError);
                this.localTracks = [];
              }
            }
          } else if (trackOptions.audio) {
            console.log('Retrying audio with different constraints...');
            try {
              this.localTracks = await Video.createLocalTracks({ 
                audio: { echoCancellation: true, noiseSuppression: true } 
              });
            } catch (audioError) {
              console.error('Failed to create audio track with constraints:', audioError);
              this.localTracks = [];
            }
          } else if (trackOptions.video) {
            console.log('Retrying video with basic constraints...');
            try {
              this.localTracks = await Video.createLocalTracks({ 
                video: {
                  width: 320,
                  height: 240,
                  frameRate: 15,
                  facingMode: 'user',
                  name: `camera-basic-${Date.now()}`
                }
              });
            } catch (videoError) {
              console.error('Failed to create basic video track:', videoError);
              this.localTracks = [];
            }
          } else {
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
      console.log('Local tracks attached:', this.localTracks.length);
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
    if (!container) {
      console.error('No container provided for local video');
      return false;
    }

    // Clear any existing content and properly clean up
    Array.from(container.children).forEach(child => {
      if (child.tagName === 'VIDEO') {
        child.srcObject = null;
      }
      child.remove();
    });

    if (this.localTracks && this.localTracks.length > 0) {
      const videoTrack = this.localTracks.find(track => track.kind === 'video');
      if (videoTrack) {
        try {
          const videoElement = videoTrack.attach();
          console.log('Attaching local video element:', videoElement);
          
          // Set video element properties following Twilio's approach
          videoElement.muted = true; // Prevent echo for local video
          videoElement.autoplay = true;
          videoElement.playsInline = true;
          
          // Apply Twilio-style styling
          videoElement.style.width = '100%';
          videoElement.style.height = '100%';
          videoElement.style.objectFit = 'cover';
          
          // Mirror local video (like Twilio does)
          const mediaStreamTrack = videoTrack.mediaStreamTrack;
          const isFrontFacing = mediaStreamTrack?.getSettings().facingMode !== 'environment';
          if (isFrontFacing) {
            videoElement.style.transform = 'scaleX(-1)';
          }
          
          container.appendChild(videoElement);
          console.log('Local video attached successfully');
          return true;
        } catch (error) {
          console.error('Error attaching local video:', error);
          return false;
        }
      } else {
        console.warn('No video track found in local tracks');
        return false;
      }
    } else {
      console.warn('No local tracks available for video attachment');
      return false;
    }
  }

  // Attach remote participant video to DOM element
  // eslint-disable-next-line class-methods-use-this
  attachRemoteVideo(participant, container) {
    if (!container) {
      console.error('No container provided for remote video');
      return false;
    }

    console.log('Attaching remote video for participant:', participant.identity);

    // Clear any existing content and properly clean up
    Array.from(container.children).forEach(child => {
      if (child.tagName === 'VIDEO') {
        child.srcObject = null;
      }
      child.remove();
    });

    let videoAttached = false;

    participant.tracks.forEach(publication => {
      if (publication.isSubscribed && publication.track) {
        try {
          const element = publication.track.attach();
          console.log('Attaching remote track:', publication.track.kind, element);
          
          if (publication.track.kind === 'video') {
            // Set video element properties following Twilio's approach
            element.autoplay = true;
            element.playsInline = true;
            
            // Apply Twilio-style styling
            element.style.width = '100%';
            element.style.height = '100%';
            element.style.objectFit = 'cover';
            
            videoAttached = true;
          }
          
          container.appendChild(element);
        } catch (error) {
          console.error('Error attaching remote track:', error);
        }
      }
    });

    // Listen for new tracks
    participant.on('trackSubscribed', track => {
      try {
        const element = track.attach();
        console.log('New track subscribed:', track.kind, element);
        
        if (track.kind === 'video') {
          element.autoplay = true;
          element.playsInline = true;
          element.style.width = '100%';
          element.style.height = '100%';
          element.style.objectFit = 'cover';
        }
        
        container.appendChild(element);
      } catch (error) {
        console.error('Error attaching subscribed track:', error);
      }
    });

    participant.on('trackUnsubscribed', track => {
      try {
        const detachedElements = track.detach();
        detachedElements.forEach(element => {
          if (element.srcObject) {
            element.srcObject = null;
          }
          element.remove();
        });
        console.log('Track unsubscribed and removed:', track.kind);
      } catch (error) {
        console.error('Error detaching track:', error);
      }
    });

    return videoAttached;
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
      // First try to request both audio and video permissions
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { width: 640, height: 480, facingMode: 'user' }
        });
        
        // Stop the stream immediately as we just wanted to request permissions
        stream.getTracks().forEach(track => track.stop());
        
        return { success: true, message: 'Media permissions granted', hasAudio: true, hasVideo: true };
      } catch (bothError) {
        console.log('Failed to get both audio and video, trying individually...', bothError);
        
        // Try video only
        let hasVideo = false;
        try {
          const videoStream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' }
          });
          videoStream.getTracks().forEach(track => track.stop());
          hasVideo = true;
        } catch (videoError) {
          console.log('Video permission failed:', videoError);
        }
        
        // Try audio only
        let hasAudio = false;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: true
          });
          audioStream.getTracks().forEach(track => track.stop());
          hasAudio = true;
        } catch (audioError) {
          console.log('Audio permission failed:', audioError);
        }
        
        if (hasVideo || hasAudio) {
          return { 
            success: true, 
            message: `Partial media permissions granted (Video: ${hasVideo}, Audio: ${hasAudio})`,
            hasAudio,
            hasVideo
          };
        }
        
        // If we get here, neither audio nor video worked
        throw bothError;
      }
    } catch (error) {
      console.error('Error requesting media permissions:', error);
      
      if (error.name === 'NotFoundError') {
        return { 
          success: false, 
          message: 'Camera or microphone not found. Please check your device connections.',
          hasAudio: false,
          hasVideo: false
        };
      }
      if (error.name === 'NotAllowedError') {
        return { 
          success: false, 
          message: 'Camera and microphone access denied. Please allow access in your browser settings and refresh the page.',
          hasAudio: false,
          hasVideo: false
        };
      }
      if (error.name === 'NotReadableError') {
        return { 
          success: false, 
          message: 'Camera or microphone is being used by another application. Please close other applications and try again.',
          hasAudio: false,
          hasVideo: false
        };
      }
      return { 
        success: false, 
        message: `Media access error: ${error.message}`,
        hasAudio: false,
        hasVideo: false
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

  // Initialize media devices with proper permission handling
  async initializeMediaDevices() {
    try {
      console.log('Initializing media devices...');
      
      // Request permissions first
      const permissionResult = await this.requestMediaPermissions();
      console.log('Permission result:', permissionResult);
      
      // Check actual device availability after permissions
      const deviceCheck = await this.checkMediaPermissions();
      console.log('Device check after permissions:', deviceCheck);
      
      return {
        success: permissionResult.success || (permissionResult.hasAudio || permissionResult.hasVideo),
        permissions: permissionResult,
        devices: deviceCheck,
        message: permissionResult.message
      };
    } catch (error) {
      console.error('Error initializing media devices:', error);
      return {
        success: false,
        permissions: { success: false, hasAudio: false, hasVideo: false },
        devices: { hasCamera: false, hasMicrophone: false },
        message: `Failed to initialize media devices: ${error.message}`
      };
    }
  }

  // Debug method to check local tracks status
  debugLocalTracks() {
    console.log('=== LOCAL TRACKS DEBUG ===');
    console.log('Local tracks array:', this.localTracks);
    if (this.localTracks) {
      console.log('Local tracks count:', this.localTracks.length);
      this.localTracks.forEach((track, index) => {
        console.log(`Track ${index}:`, {
          kind: track.kind,
          enabled: track.isEnabled,
          muted: track.isMuted,
          mediaStreamTrack: track.mediaStreamTrack,
          readyState: track.mediaStreamTrack?.readyState
        });
      });
    }
    console.log('=== END DEBUG ===');
  }

  // Method to force refresh video attachment
  refreshLocalVideo(container) {
    console.log('Refreshing local video attachment...');
    this.debugLocalTracks();
    
    if (container) {
      // Clear and re-attach
      container.innerHTML = '';
      return this.attachLocalVideo(container);
    }
    return false;
  }
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
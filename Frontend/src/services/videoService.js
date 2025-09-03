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

  // Disconnect and cleanup any existing connection (following Twilio's approach)
  forceDisconnect() {
    try {
      // Disconnect from room if connected
      if (this.room) {
        this.room.disconnect();
        this.room = null;
      }
      
      // Stop and clean up local tracks
      if (this.localTracks) {
        this.localTracks.forEach(track => {
          try {
            track.stop();
          } catch (error) {
            // Silent fail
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
    } catch (error) {
      // Silent fail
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
        } catch (trackError) {
          // Try fallback with video only
          try {
            if (trackOptions.video) {
              this.localTracks = await Video.createLocalTracks({ 
                video: { 
                  width: 640, 
                  height: 480,
                  frameRate: 24,
                  facingMode: 'user',
                  name: `camera-fallback-${Date.now()}`
                } 
              });
            } else {
              this.localTracks = [];
            }
          } catch (videoError) {
            // Try basic video constraints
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
            } catch (basicError) {
              this.localTracks = [];
            }
          }
        }
      } else {
        console.log('No media devices available, joining without local tracks');
        this.localTracks = [];
      }

      // Connect to room (following Twilio's approach)
      this.room = await Video.connect(token, {
        name: roomName,
        tracks: this.localTracks,
        audio: !!trackOptions.audio,
        video: !!trackOptions.video
      });

      // Set video track priority to low initially (like Twilio does)
      this.room.localParticipant.videoTracks.forEach(publication => {
        publication.setPriority('low');
      });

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

  // Attach participant video using Twilio's publications pattern
  // eslint-disable-next-line class-methods-use-this
  attachParticipantVideo(participant, container, isLocalParticipant = false) {
    if (!container || !participant) {
      console.warn('attachParticipantVideo: Missing container or participant', { container: !!container, participant: !!participant });
      return false;
    }

    console.log('Attaching video for participant:', {
      isLocal: isLocalParticipant,
      participantSid: participant.sid,
      participantIdentity: participant.identity,
      tracksCount: participant.tracks.size
    });

    // Clear any existing content
    Array.from(container.children).forEach(child => {
      if (child.tagName === 'VIDEO') {
        child.srcObject = null;
      }
      child.remove();
    });

    let videoAttached = false;

    // For local participant, use different approach
    if (isLocalParticipant) {
      // Try to use local tracks first (more reliable for local participant)
      if (this.localTracks) {
        const videoTrack = this.localTracks.find(track => track.kind === 'video' && !track.name.includes('screen'));
        if (videoTrack) {
          try {
            console.log('Attaching local video track directly:', videoTrack);
            const videoElement = videoTrack.attach();
            
            // Set video element properties
            videoElement.autoplay = true;
            videoElement.playsInline = true;
            videoElement.muted = true; // Prevent echo
            videoElement.style.width = '100%';
            videoElement.style.height = '100%';
            videoElement.style.objectFit = 'cover';
            
            // Mirror local video for front-facing cameras
            const { mediaStreamTrack } = videoTrack;
            const isFrontFacing = mediaStreamTrack?.getSettings().facingMode !== 'environment';
            if (isFrontFacing) {
              videoElement.style.transform = 'scaleX(-1)';
            }
            
            container.appendChild(videoElement);
            videoAttached = true;
            console.log('Local video attached successfully');
          } catch (error) {
            console.error('Error attaching local video track:', error);
          }
        } else {
          console.warn('No local video track found in localTracks');
        }
      }
      
      // Fallback: try publications method for local participant
      if (!videoAttached) {
        console.log('Trying publications method for local participant...');
        const publications = Array.from(participant.videoTracks.values());
        console.log('Local video publications:', publications.length);
        
        publications.forEach(publication => {
          if (publication.track && !publication.track.name.includes('screen')) {
            try {
              console.log('Attaching local video via publication:', publication);
              const videoElement = publication.track.attach();
              
              videoElement.autoplay = true;
              videoElement.playsInline = true;
              videoElement.muted = true;
              videoElement.style.width = '100%';
              videoElement.style.height = '100%';
              videoElement.style.objectFit = 'cover';
              
              const { mediaStreamTrack } = publication.track;
              const isFrontFacing = mediaStreamTrack?.getSettings().facingMode !== 'environment';
              if (isFrontFacing) {
                videoElement.style.transform = 'scaleX(-1)';
              }
              
              container.appendChild(videoElement);
              videoAttached = true;
              console.log('Local video attached via publication');
            } catch (error) {
              console.error('Error attaching local video via publication:', error);
            }
          }
        });
      }
    } else {
      // For remote participants, use publications pattern
      console.log('Attaching remote participant video...');
      const publications = Array.from(participant.videoTracks.values());
      console.log('Remote video publications:', publications.length);
      
      publications.forEach(publication => {
        console.log('Checking publication:', {
          trackSid: publication.trackSid,
          isSubscribed: publication.isSubscribed,
          hasTrack: !!publication.track
        });
        
        if (publication.isSubscribed && publication.track && !publication.track.name.includes('screen')) {
          try {
            console.log('Attaching remote video track:', publication.track);
            const videoElement = publication.track.attach();
            
            videoElement.autoplay = true;
            videoElement.playsInline = true;
            videoElement.style.width = '100%';
            videoElement.style.height = '100%';
            videoElement.style.objectFit = 'cover';
            
            container.appendChild(videoElement);
            videoAttached = true;
            console.log('Remote video attached successfully');
          } catch (error) {
            console.error('Error attaching remote video track:', error);
          }
        }
      });

      // Listen for new track subscriptions
      participant.removeAllListeners('trackSubscribed');
      participant.on('trackSubscribed', track => {
        console.log('New track subscribed:', track.kind, track.name);
        if (track.kind === 'video' && !track.name.includes('screen')) {
          try {
            // Clear container first to avoid multiple videos
            Array.from(container.children).forEach(child => {
              if (child.tagName === 'VIDEO') {
                child.remove();
              }
            });
            
            const videoElement = track.attach();
            videoElement.autoplay = true;
            videoElement.playsInline = true;
            videoElement.style.width = '100%';
            videoElement.style.height = '100%';
            videoElement.style.objectFit = 'cover';
            container.appendChild(videoElement);
            console.log('New remote video track attached');
          } catch (error) {
            console.error('Error attaching newly subscribed track:', error);
          }
        }
      });

      participant.removeAllListeners('trackUnsubscribed');
      participant.on('trackUnsubscribed', track => {
        console.log('Track unsubscribed:', track.kind);
        if (track.kind === 'video') {
          try {
            track.detach().forEach(element => {
              if (element.parentNode === container) {
                element.srcObject = null;
                element.remove();
              }
            });
            console.log('Remote video track detached');
          } catch (error) {
            console.error('Error detaching unsubscribed track:', error);
          }
        }
      });
    }

    console.log('Video attachment result:', videoAttached);
    return videoAttached;
  }

  // Legacy method for local video (now uses unified approach)
  attachLocalVideo(container) {
    if (this.room && this.room.localParticipant) {
      return this.attachParticipantVideo(this.room.localParticipant, container, true);
    }
    return false;
  }

  // Legacy method for remote video (now uses unified approach)
  attachRemoteVideo(participant, container) {
    return this.attachParticipantVideo(participant, container, false);
  }

  // Get all participants (following Twilio's pattern: local participant first, then remote)
  getAllParticipants() {
    if (!this.room) {
      return [];
    }

    const remoteParticipants = Array.from(this.room.participants.values());
    return [this.room.localParticipant, ...remoteParticipants];
  }

  // Get just remote participants
  getRemoteParticipants() {
    if (!this.room) {
      return [];
    }
    return Array.from(this.room.participants.values());
  }

  // Get local participant
  getLocalParticipant() {
    return this.room?.localParticipant || null;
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
    if (container) {
      // Clear and re-attach
      container.innerHTML = '';
      return this.attachLocalVideo(container);
    }
    return false;
  }

  // Debug method to troubleshoot video issues
  debugVideoState() {
    console.log('=== VIDEO SERVICE DEBUG ===');
    console.log('Room:', this.room?.name, 'State:', this.room?.state);
    console.log('Local tracks count:', this.localTracks?.length || 0);
    
    if (this.localTracks) {
      this.localTracks.forEach((track, i) => {
        console.log(`Local Track ${i}:`, {
          kind: track.kind,
          name: track.name,
          enabled: track.isEnabled,
          muted: track.isMuted,
          readyState: track.mediaStreamTrack?.readyState
        });
      });
    }
    
    if (this.room?.localParticipant) {
      const lp = this.room.localParticipant;
      console.log('Local Participant:', {
        sid: lp.sid,
        identity: lp.identity,
        videoTracks: lp.videoTracks.size,
        audioTracks: lp.audioTracks.size
      });
      
      lp.videoTracks.forEach(pub => {
        console.log('Local Video Publication:', {
          sid: pub.trackSid,
          name: pub.trackName,
          hasTrack: !!pub.track,
          enabled: pub.track?.isEnabled
        });
      });
    }
    
    if (this.room?.participants) {
      console.log('Remote participants:', this.room.participants.size);
      this.room.participants.forEach(participant => {
        console.log('Remote Participant:', {
          sid: participant.sid,
          identity: participant.identity,
          videoTracks: participant.videoTracks.size,
          audioTracks: participant.audioTracks.size
        });
        
        participant.videoTracks.forEach(pub => {
          console.log('Remote Video Publication:', {
            sid: pub.trackSid,
            name: pub.trackName,
            subscribed: pub.isSubscribed,
            hasTrack: !!pub.track
          });
        });
      });
    }
    console.log('=== END DEBUG ===');
  }

  // Get local video track (following Twilio's approach)
  getLocalVideoTrack() {
    if (this.localTracks) {
      return this.localTracks.find(track => track.kind === 'video' && !track.name.includes('screen'));
    }
    return null;
  }
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
// Import Twilio Video from npm package
import Video from 'twilio-video';

/**
 * Video configuration constants
 */
const VIDEO_CONFIG = {
  DEFAULT_VIDEO: {
    width: 1280,
    height: 720,
    frameRate: 24,
    facingMode: 'user'
  },
  FALLBACK_VIDEO: {
    width: 640,
    height: 480,
    frameRate: 24,
    facingMode: 'user'
  },
  PERMISSION_VIDEO: {
    width: 640,
    height: 480,
    facingMode: 'user'
  }
};

/**
 * Error messages for better user experience
 */
const ERROR_MESSAGES = {
  NOT_FOUND: 'Camera or microphone not found. Please check your device connections.',
  NOT_ALLOWED: 'Camera and microphone access denied. Please allow access in your browser settings and refresh the page.',
  NOT_READABLE: 'Camera or microphone is being used by another application. Please close other applications and try again.',
  MEDIA_NOT_SUPPORTED: 'Media devices not supported in this browser'
};

/**
 * VideoService - Manages Twilio Video connections, media tracks, and participants
 * 
 * This service provides a unified interface for:
 * - Connecting to/disconnecting from video rooms
 * - Managing local and remote video/audio tracks
 * - Handling media permissions and device availability
 * - Attaching video streams to DOM elements
 */
class VideoService {
  constructor() {
    // Core connection state
    this.room = null;
    this.localTracks = null;
    this.participantContainers = new Map(); // Track participant -> container assignments
    this.remoteParticipants = new Map();
    this.remoteContainerRef = null; // Store remote container reference from component
    
    // Initialize browser event listeners for cleanup
    this._initializeBrowserEventListeners();
  }

  /**
   * Initialize browser event listeners for proper cleanup
   * @private
   */
  _initializeBrowserEventListeners() {
    if (typeof window === 'undefined') return;

    // Clean up when user closes/refreshes page
    window.addEventListener('beforeunload', () => {
      this.forceDisconnect();
    });
    
    // Clean up when page is hidden (mobile/tab switching)
    document.addEventListener('pagehide', () => {
      this.forceDisconnect();
    });
    
    // Monitor tab visibility changes
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.room) {
        console.log('Tab hidden, maintaining connection...');
      }
    });
    
    // Check connection when tab regains focus
    window.addEventListener('focus', () => {
      if (this.room && this.room.state === 'disconnected') {
        console.log('Tab focused but room disconnected, may need to reconnect');
      }
    });
  }

  // ==========================================
  // MEDIA PERMISSIONS & DEVICE MANAGEMENT
  // ==========================================

  /**
   * Check what media devices are available to the browser
   * @returns {Promise<Object>} Object with hasCamera, hasMicrophone, and devices array
   */
  // eslint-disable-next-line class-methods-use-this
  async checkMediaPermissions() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(ERROR_MESSAGES.MEDIA_NOT_SUPPORTED);
      }

      // Enumerate available media devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasCamera = devices.some(device => device.kind === 'videoinput');
      const hasMicrophone = devices.some(device => device.kind === 'audioinput');

      return { hasCamera, hasMicrophone, devices };
    } catch (error) {
      console.error('Error checking media permissions:', error);
      return { hasCamera: false, hasMicrophone: false, devices: [] };
    }
  }

  /**
   * Request explicit media permissions from the user
   * @returns {Promise<Object>} Permission result with success status and available media types
   */
  async requestMediaPermissions() {
    try {
      // Try to get both audio and video permissions
      const stream = await this._requestBothMediaTypes();
      if (stream) {
        // Stop the stream immediately as we just wanted to request permissions
        stream.getTracks().forEach(track => track.stop());
        return { success: true, message: 'Media permissions granted', hasAudio: true, hasVideo: true };
      }
    } catch (bothError) {
      console.log('Failed to get both audio and video, trying individually...', bothError);
      return this._requestIndividualMediaPermissions();
    }
    
    // This should never be reached, but adding for ESLint consistent-return
    return { success: false, message: 'Unknown error', hasAudio: false, hasVideo: false };
  }

  /**
   * Try to request both audio and video permissions at once
   * @private
   * @returns {Promise<MediaStream>} Media stream if successful
   */
  // eslint-disable-next-line class-methods-use-this
  async _requestBothMediaTypes() {
    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: VIDEO_CONFIG.PERMISSION_VIDEO
    });
  }

  /**
   * Request audio and video permissions individually
   * @private
   * @returns {Promise<Object>} Partial permission results
   */
  async _requestIndividualMediaPermissions() {
    const [hasVideo, hasAudio] = await Promise.allSettled([
      this._requestVideoPermission(),
      this._requestAudioPermission()
    ]);

    const videoGranted = hasVideo.status === 'fulfilled';
    const audioGranted = hasAudio.status === 'fulfilled';

    if (videoGranted || audioGranted) {
      return { 
        success: true, 
        message: `Partial media permissions granted (Video: ${videoGranted}, Audio: ${audioGranted})`,
        hasAudio: audioGranted,
        hasVideo: videoGranted
      };
    }

    // Neither permission granted
    const error = hasVideo.reason || hasAudio.reason;
    return this._handlePermissionError(error);
  }

  /**
   * Request video permission only
   * @private
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line class-methods-use-this
  async _requestVideoPermission() {
    const videoStream = await navigator.mediaDevices.getUserMedia({
      video: VIDEO_CONFIG.PERMISSION_VIDEO
    });
    videoStream.getTracks().forEach(track => track.stop());
  }

  /**
   * Request audio permission only
   * @private
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line class-methods-use-this
  async _requestAudioPermission() {
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });
    audioStream.getTracks().forEach(track => track.stop());
  }

  /**
   * Handle media permission errors with user-friendly messages
   * @private
   * @param {Error} error - The permission error
   * @returns {Object} Error response object
   */
  // eslint-disable-next-line class-methods-use-this
  _handlePermissionError(error) {
    console.error('Error requesting media permissions:', error);
    
    const errorResponses = {
      'NotFoundError': { 
        success: false, 
        message: ERROR_MESSAGES.NOT_FOUND,
        hasAudio: false,
        hasVideo: false
      },
      'NotAllowedError': { 
        success: false, 
        message: ERROR_MESSAGES.NOT_ALLOWED,
        hasAudio: false,
        hasVideo: false
      },
      'NotReadableError': { 
        success: false, 
        message: ERROR_MESSAGES.NOT_READABLE,
        hasAudio: false,
        hasVideo: false
      }
    };

    return errorResponses[error.name] || { 
      success: false, 
      message: `Media access error: ${error.message}`,
      hasAudio: false,
      hasVideo: false
    };
  }

  // ==========================================
  // CONNECTION MANAGEMENT
  // ==========================================

  /**
   * Force disconnect and cleanup all video resources
   * This method is called during page unload and manual disconnection
   */
  forceDisconnect() {
    try {
      this._disconnectRoom();
      this._cleanupLocalTracks();
      this._clearRemoteParticipants();
      this._cleanupVideoElements();
    } catch (error) {
      console.error('Error during force disconnect:', error);
    }
  }

  /**
   * Disconnect from the Twilio room
   * @private
   */
  _disconnectRoom() {
    if (this.room) {
      this.room.disconnect();
      this.room = null;
    }
  }

  /**
   * Stop and cleanup local media tracks
   * @private
   */
  _cleanupLocalTracks() {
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
  }

  /**
   * Clear remote participants map
   * @private
   */
  _clearRemoteParticipants() {
    this.remoteParticipants.clear();
  }

  /**
   * Clean up participant container assignments
   * @private
   */
  _cleanupParticipantContainers() {
    this.participantContainers.clear();
  }

  /**
   * Clean up all video and audio elements on the page for memory management
   * @private
   */
  // eslint-disable-next-line class-methods-use-this
  _cleanupVideoElements() {
    // Clean up video elements
    const videoElements = document.querySelectorAll('video');
    videoElements.forEach(video => {
      if (video.srcObject) {
        video.srcObject = null;
      }
      // Additional cleanup for Chrome memory management
      video.load();
    });
    
    // Clean up audio elements (remote participant audio)
    const audioElements = document.querySelectorAll('audio[data-participant-sid]');
    audioElements.forEach(audio => {
      if (audio.srcObject) {
        audio.srcObject = null;
      }
      audio.remove();
    });
  }

  /**
   * Connect to a Twilio Video room with proper media setup
   * @param {string} token - Twilio access token
   * @param {string} roomName - Name of the room to join
   * @returns {Promise<Room>} Connected Twilio room instance
   */
  async connectToRoom(token, roomName) {
    try {
      // Step 1: Request media permissions
      await this.requestMediaPermissions();
      
      // Step 2: Check available devices after permission request
      const { hasCamera, hasMicrophone } = await this.checkMediaPermissions();

      // Step 3: Create local tracks based on available devices
      const localTracks = await this._createLocalTracks(hasCamera, hasMicrophone);
      
      // Step 4: Connect to the Twilio room
      this.room = await this._connectWithTracks(token, roomName, localTracks, hasCamera, hasMicrophone);
      
      // Step 5: Configure initial settings
      this._configureInitialSettings();
      
      // Step 5.5: Wait for DOM to be ready before setting up event handlers
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Step 5.6: Set up room-level participant event handlers
      this._setupRoomEventHandlers();

      // Step 6: Wait for tracks to be fully published before allowing attachment
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      return this.room;
    } catch (error) {
      console.error('Error connecting to room:', error);
      
      // Handle specific Twilio Video errors according to guidelines
      if (error.code === 20104) {
        throw new Error('Access Token expired. Please refresh and try again.');
      } else if (error.code === 53400) {
        throw new Error('Invalid room name or Access Token.');
      } else if (error.code === 20101) {
        throw new Error('Access Token is invalid.');
      } else if (error.name === 'NotAllowedError') {
        throw new Error('Camera/microphone access denied. Please allow access and try again.');
      } else if (error.name === 'NotFoundError') {
        throw new Error('No camera or microphone found.');
      }
      
      throw error;
    }
  }

  /**
   * Create local media tracks based on device availability
   * @private
   * @param {boolean} hasCamera - Whether camera is available
   * @param {boolean} hasMicrophone - Whether microphone is available
   * @returns {Promise<Array>} Array of local tracks
   */
  async _createLocalTracks(hasCamera, hasMicrophone) {
    const trackOptions = this._buildTrackOptions(hasCamera, hasMicrophone);
    
      if (!trackOptions.audio && !trackOptions.video) {
        this.localTracks = [];
        return [];
      }

      try {
        // Try to create tracks with preferred settings
        this.localTracks = await Video.createLocalTracks(trackOptions);
        return this.localTracks;
    } catch (trackError) {
      console.error('Failed to create tracks with preferred settings:', trackError);
      console.warn('Trying fallback track creation...');
      return this._createFallbackTracks(hasCamera, hasMicrophone);
    }
  }

  /**
   * Build track options based on device availability
   * @private
   * @param {boolean} hasCamera - Whether camera is available
   * @param {boolean} hasMicrophone - Whether microphone is available
   * @returns {Object} Track configuration options
   */
  // eslint-disable-next-line class-methods-use-this
  _buildTrackOptions(hasCamera, hasMicrophone) {
    const trackOptions = {};
    
    if (hasMicrophone) {
      trackOptions.audio = true;
    } else {
      trackOptions.audio = false;
    }

    if (hasCamera) {
      trackOptions.video = { 
        ...VIDEO_CONFIG.DEFAULT_VIDEO,
        name: `camera-${Date.now()}`
      };
    } else {
      trackOptions.video = false;
    }

    return trackOptions;
  }

  /**
   * Create fallback tracks with lower quality settings
   * @private
   * @param {boolean} hasCamera - Whether camera is available
   * @param {boolean} hasMicrophone - Whether microphone is available
   * @returns {Promise<Array>} Array of fallback tracks
   */
  async _createFallbackTracks(hasCamera, hasMicrophone) {
    const fallbackOptions = {};
    
    // Try to create audio track if microphone is available
    if (hasMicrophone) {
      fallbackOptions.audio = true;
    }
    
    // Try to create video track if camera is available
    if (hasCamera) {
      fallbackOptions.video = { 
        ...VIDEO_CONFIG.FALLBACK_VIDEO,
        name: `camera-fallback-${Date.now()}`
      };
    }
    
    // If no devices available, return empty array
    if (!hasMicrophone && !hasCamera) {
      this.localTracks = [];
      return [];
    }

    try {
      this.localTracks = await Video.createLocalTracks(fallbackOptions);
      return this.localTracks;
    } catch (fallbackError) {
      console.error('Error creating fallback tracks:', fallbackError);
      
      // Try audio-only fallback if video failed
      if (hasMicrophone && hasCamera) {
        try {
          this.localTracks = await Video.createLocalTracks({ audio: true });
          return this.localTracks;
        } catch (audioError) {
          console.error('Audio-only fallback also failed:', audioError);
        }
      }
      
      this.localTracks = [];
      return [];
    }
  }

  /**
   * Connect to Twilio room with the created tracks
   * @private
   * @param {string} token - Twilio access token
   * @param {string} roomName - Room name
   * @param {Array} localTracks - Local media tracks
   * @param {boolean} hasCamera - Whether camera is available
   * @param {boolean} hasMicrophone - Whether microphone is available
   * @returns {Promise<Room>} Connected room
   */
  // eslint-disable-next-line class-methods-use-this
  async _connectWithTracks(token, roomName, localTracks, hasCamera, hasMicrophone) {
    // Following Twilio guidelines for connect options
    const connectOptions = {
      name: roomName,
      tracks: localTracks,
      // Remove redundant audio/video flags - tracks array already contains this info
      // These flags are for legacy compatibility and can cause conflicts
      dominantSpeaker: true, // Enable dominant speaker detection
      maxAudioBitrate: 16000, // Optimize audio quality
      maxVideoBitrate: 500000, // Optimize video quality for web
      preferredVideoCodecs: ['VP8', 'H264'], // Prefer VP8 for better browser support
      networkQuality: {
        local: 1, // Monitor local network quality
        remote: 1 // Monitor remote network quality
      }
    };

    return Video.connect(token, connectOptions);
  }

  /**
   * Configure initial room settings after connection
   * @private
   */
  _configureInitialSettings() {
    // Set video track priority to low initially (bandwidth optimization)
    this.room.localParticipant.videoTracks.forEach(publication => {
      publication.setPriority('low');
    });
  }

  /**
   * Set up room-level participant event handlers for automatic video management
   * @private
   */
  _setupRoomEventHandlers() {
    if (!this.room) {
      console.warn('Cannot setup room event handlers - no room connected');
      return;
    }

    // Handle existing participants first (in case someone was already connected)
    this.room.participants.forEach(participant => {
      this._handleParticipantConnection(participant);
    });

    // Handle new participant connections
    this.room.on('participantConnected', participant => {
      this._handleParticipantConnection(participant);
    });

    // Handle participant disconnections
    this.room.on('participantDisconnected', participant => {
      this._handleParticipantDisconnection(participant);
    });
  }

  /**
   * Handle when a participant connects to the room
   * @private
   * @param {Participant} participant - The connected participant
   * @param {number} retryCount - Number of retries attempted
   */
  _handleParticipantConnection(participant, retryCount = 0) {
    // Skip if this is the local participant (we don't put local participant in remote container)
    if (participant === this.room.localParticipant) {
      return;
    }
    
    // Get the remote video container for this page
    const container = this._getRemoteContainer(retryCount);
    if (!container) {
      // If container not found and we can still retry
      if (retryCount < 3) {
        setTimeout(() => {
          this._handleParticipantConnection(participant, retryCount + 1);
        }, (retryCount + 1) * 100);
        return;
      }
      return;
    }
    
    // For 1-on-1 calls, each remote participant uses the current page's remote container
    // This means homeowner page shows agent in its remote container
    // And agent page shows homeowner in its remote container
    this.participantContainers.set(participant.sid, container);
    
    // Set up event listeners for this participant using the container
    this._attachRemoteVideo(participant, container);
  }

  /**
   * Handle when a participant disconnects from the room
   * @private
   * @param {Participant} participant - The disconnected participant
   */
  _handleParticipantDisconnection(participant) {
    // Clean up the container assignment
    const container = this.participantContainers.get(participant.sid);
    if (container) {
      this._clearVideoContainer(container);
      this.participantContainers.delete(participant.sid);
    }
  }

  /**
   * Set the remote container reference from the component
   * @param {HTMLElement} containerRef - Reference to remote video container
   */
  setRemoteContainer(containerRef) {
    this.remoteContainerRef = containerRef;
    
    // If we have a room and remote participants, process them now that we have a container
    if (this.room && containerRef) {
      this.room.participants.forEach(participant => {
        // Only process if this participant doesn't already have a container assigned
        if (!this.participantContainers.has(participant.sid)) {
          this._handleParticipantConnection(participant);
        }
      });
    }
  }

  /**
   * Get remote video container from the current page with retry mechanism
   * For 1-on-1 calls, each page has its own remote container for the other participant
   * @private
   * @param {number} retryCount - Number of retries attempted
   * @returns {HTMLElement|null} Remote container for current page
   */
  _getRemoteContainer(retryCount = 0) {
    // First, try to use the container reference set by the component
    if (this.remoteContainerRef) {
      return this.remoteContainerRef;
    }
    
    // Fallback to DOM queries if no reference is set
    const selectors = [
      '[data-testid="remote-video"]',
      '.remote-video',
      '[data-testid*="remote"]',
      'div[class*="remote"]',
      'div[data-testid*="video"]:not([data-testid*="local"])'
    ];
    
    let container = null;
    container = selectors.reduce((found, selector) => {
      if (found) return found;
      const element = document.querySelector(selector);
      return element;
    }, null);
    
    if (container) {
      return container;
    }
    
    // If not found and we haven't retried too many times, wait and try again
    if (retryCount < 3) {
      return null; // Will trigger retry in the calling function
    }
    
    return null;
  }

  /**
   * Gracefully disconnect from the current room
   * This is different from forceDisconnect as it's used for normal disconnection
   */
  disconnectFromRoom() {
    this._disconnectRoom();
    this._cleanupLocalTracks();
    this._clearRemoteParticipants();
    this._cleanupParticipantContainers();
    this.remoteContainerRef = null; // Clear the container reference
  }

  // ==========================================
  // VIDEO ATTACHMENT & PARTICIPANT MANAGEMENT
  // ==========================================

  /**
   * Attach participant video to a DOM container element
   * @param {Participant} participant - Twilio participant object
   * @param {HTMLElement} container - DOM container for video
   * @param {boolean} isLocalParticipant - Whether this is the local participant
   * @returns {boolean} Whether video was successfully attached
   */
  attachParticipantVideo(participant, container, isLocalParticipant = false) {
    if (!this._validateVideoAttachmentParams(participant, container)) {
      return false;
    }

    // For remote participants, track the container assignment
    if (!isLocalParticipant) {
      // Check if this participant already has a container assigned
      const existingContainer = this.participantContainers.get(participant.sid);
      if (existingContainer && existingContainer !== container) {
        this._clearVideoContainer(existingContainer);
      }
      
      // Store the new container assignment
      this.participantContainers.set(participant.sid, container);
    }

    // Clear any existing video content
    this._clearVideoContainer(container);

    let result;
    if (isLocalParticipant) {
      result = this._attachLocalVideo(container);
    } else {
      result = this._attachRemoteVideo(participant, container);
    }

    // Verify video attachment after a short delay
    setTimeout(() => {
      this._verifyVideoAttachment(container, isLocalParticipant);
    }, 1000);

    return result;
  }

  /**
   * Validate parameters for video attachment
   * @private
   * @param {Participant} participant - Twilio participant
   * @param {HTMLElement} container - DOM container
   * @returns {boolean} Whether parameters are valid
   */
  // eslint-disable-next-line class-methods-use-this
  _validateVideoAttachmentParams(participant, container) {
    if (!container || !participant) {
      console.warn('attachParticipantVideo: Missing container or participant', { 
        container: !!container, 
        participant: !!participant 
      });
      return false;
    }
    return true;
  }

  /**
   * Clear video content from container
   * @private
   * @param {HTMLElement} container - Container to clear
   */
  // eslint-disable-next-line class-methods-use-this
  _clearVideoContainer(container) {
    Array.from(container.children).forEach(child => {
      if (child.tagName === 'VIDEO') {
        child.srcObject = null;
      }
      child.remove();
    });
  }

  /**
   * Verify that video has been properly attached to the container
   * @private
   * @param {HTMLElement} container - Video container to check
   * @param {boolean} isLocal - Whether this is local video
   */
  // eslint-disable-next-line class-methods-use-this
  _verifyVideoAttachment(container, isLocal) {
    const videoElements = container.querySelectorAll('video');
    console.log(`Video attachment verification (${isLocal ? 'local' : 'remote'}):`, {
      videoElementCount: videoElements.length,
      containerHtml: container.innerHTML.substring(0, 200)
    });

    if (videoElements.length === 0) {
      console.warn(`No video elements found in ${isLocal ? 'local' : 'remote'} container`);
      return;
    }

    videoElements.forEach((video, index) => {
      console.log(`Video element ${index} status:`, {
        src: video.src,
        srcObject: !!video.srcObject,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        readyState: video.readyState,
        paused: video.paused,
        muted: video.muted,
        autoplay: video.autoplay
      });
    });
  }

  /**
   * Attach local participant video
   * @private
   * @param {HTMLElement} container - Video container
   * @returns {boolean} Success status
   */
  _attachLocalVideo(container) {
    if (!this.room || !this.room.localParticipant) {
      return false;
    }

    const { localParticipant } = this.room;

    // Find the local video track from published tracks
    const videoPublications = Array.from(localParticipant.videoTracks.values());
    const videoPublication = videoPublications.find(pub => 
      pub.kind === 'video' && pub.track && !pub.trackName.includes('screen')
    );

    if (!videoPublication || !videoPublication.track) {
      // Try to use localTracks as fallback if room tracks aren't ready
      if (this.localTracks && this.localTracks.length > 0) {
        const directVideoTrack = this.localTracks.find(track => 
          track.kind === 'video' && !track.name.includes('screen')
        );
        
        if (directVideoTrack) {
          try {
            const videoElement = directVideoTrack.attach();
            this._configureLocalVideoElement(videoElement, directVideoTrack);
            container.appendChild(videoElement);
            return true;
          } catch (error) {
            console.error('Fallback video attachment failed:', error);
          }
        }
      }
      
      return false;
    }

    try {
      const videoTrack = videoPublication.track;
      
      // Check if video track is enabled
      if (!videoTrack.isEnabled) {
        videoTrack.enable();
      }

      const videoElement = videoTrack.attach();
      this._configureLocalVideoElement(videoElement, videoTrack);
      container.appendChild(videoElement);
      
      // Force play if needed
      videoElement.play().catch(() => {
        // Autoplay prevented, but this is normal for local video
      });

      return true;
    } catch (error) {
      console.error('Error attaching local video track:', error);
      return false;
    }
  }

  /**
   * Configure local video element with proper settings
   * @private
   * @param {HTMLVideoElement} videoElement - Video element to configure
   * @param {VideoTrack} videoTrack - Video track for configuration
   */
  // eslint-disable-next-line class-methods-use-this
  _configureLocalVideoElement(videoElement, videoTrack) {
    // Basic video element configuration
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
  }

  /**
   * Attach remote participant video and set up event listeners
   * @private
   * @param {Participant} participant - Remote participant
   * @param {HTMLElement} container - Video container
   * @returns {boolean} Success status
   */
  _attachRemoteVideo(participant, container) {
    let videoAttached = false;

    // Attach existing video tracks
    const videoPublications = Array.from(participant.videoTracks.values());
    videoPublications.forEach(publication => {
      if (this._shouldAttachVideoTrack(publication)) {
        const attached = this._attachVideoTrack(publication.track, container, participant);
        videoAttached = attached || videoAttached;
      }
    });

    // Attach existing audio tracks
    const audioPublications = Array.from(participant.audioTracks.values());
    audioPublications.forEach(publication => {
      if (publication.isSubscribed && publication.track) {
        this._attachAudioTrack(publication.track, participant);
      }
    });

    // Set up event listeners for dynamic track changes
    this._setupRemoteVideoEventListeners(participant, container);

    return videoAttached;
  }

  /**
   * Check if a video track should be attached
   * @private
   * @param {TrackPublication} publication - Track publication
   * @returns {boolean} Whether track should be attached
   */
  // eslint-disable-next-line class-methods-use-this
  _shouldAttachVideoTrack(publication) {
    return publication.isSubscribed && 
           publication.track && 
           !publication.track.name.includes('screen');
  }

  /**
   * Attach a video track to container
   * @private
   * @param {VideoTrack} track - Video track to attach
   * @param {HTMLElement} container - Target container
   * @param {Participant} participant - Participant who owns the track (optional)
   * @returns {boolean} Success status
   */
  _attachVideoTrack(track, container, participant = null) {
    try {
      const videoElement = track.attach();
      this._configureRemoteVideoElement(videoElement);
      
      // Add participant identity to video element for tracking
      if (participant) {
        videoElement.dataset.participantIdentity = participant.identity;
        videoElement.dataset.participantSid = participant.sid;
      }
      
      container.appendChild(videoElement);
      return true;
    } catch (error) {
      console.error('Error attaching remote video track:', error);
      return false;
    }
  }

  /**
   * Configure remote video element
   * @private
   * @param {HTMLVideoElement} videoElement - Video element to configure
   */
  // eslint-disable-next-line class-methods-use-this
  _configureRemoteVideoElement(videoElement) {
    videoElement.autoplay = true;
    videoElement.playsInline = true;
    videoElement.style.width = '100%';
    videoElement.style.height = '100%';
    videoElement.style.objectFit = 'cover';
  }

  /**
   * Set up event listeners for remote participant video changes
   * @private
   * @param {Participant} participant - Remote participant
   * @param {HTMLElement} container - Video container
   */
  _setupRemoteVideoEventListeners(participant, container) {
    // Clean up existing listeners
    participant.removeAllListeners('trackSubscribed');
    participant.removeAllListeners('trackUnsubscribed');
    participant.removeAllListeners('trackPublished');

    // Handle track published (when participant starts publishing)
    participant.on('trackPublished', publication => {
      // Track is published but may not be subscribed yet
      if (publication.kind === 'video' && !publication.trackName.includes('screen')) {
        // Video track will be handled when subscribed
      }
    });

    // Handle new track subscriptions
    participant.on('trackSubscribed', track => {
      // Skip if this is the local participant (shouldn't happen but extra safety)
      if (participant === this.room.localParticipant) {
        return;
      }
      
      if (track.kind === 'video' && !track.name.includes('screen')) {
        // Use the assigned container for this participant
        const assignedContainer = this.participantContainers.get(participant.sid);
        if (!assignedContainer) {
          return;
        }
        
        // For this participant, clear their previous video and attach new track
        const existingVideos = assignedContainer.querySelectorAll('video');
        const hasVideoFromSameParticipant = Array.from(existingVideos).some(
          video => video.dataset.participantIdentity === participant.identity
        );
        
        if (hasVideoFromSameParticipant) {
          // Only clear videos from this specific participant
          existingVideos.forEach(video => {
            if (video.dataset.participantIdentity === participant.identity) {
              video.remove();
            }
          });
        }
        
        this._attachVideoTrack(track, assignedContainer, participant);
      } else if (track.kind === 'audio') {
        // Audio tracks don't need containers - they're attached directly to the DOM
        this._attachAudioTrack(track, participant);
      }
    });

    // Handle track unsubscriptions
    participant.on('trackUnsubscribed', track => {
      if (track.kind === 'video') {
        const assignedContainer = this.participantContainers.get(participant.sid);
        if (assignedContainer) {
          this._detachVideoTrack(track, assignedContainer);
        }
      } else if (track.kind === 'audio') {
        this._detachAudioTrack(track, participant);
      }
    });

    // Handle track enabled/disabled changes
    participant.on('trackEnabled', () => {
      // Track enabled
    });

    participant.on('trackDisabled', () => {
      // Track disabled
    });
  }


  /**
   * Detach a video track from its container
   * @private
   * @param {VideoTrack} track - Track to detach
   * @param {HTMLElement} container - Container to detach from
   */
  // eslint-disable-next-line class-methods-use-this
  _detachVideoTrack(track, container) {
    try {
      track.detach().forEach(element => {
        if (element.parentNode === container) {
          element.srcObject = null;
          element.remove();
        }
      });
    } catch (error) {
      console.error('Error detaching video track:', error);
    }
  }

  /**
   * Attach a remote audio track to the DOM for playback
   * @private
   * @param {AudioTrack} track - Audio track to attach
   * @param {Participant} participant - Participant who owns the track
   * @returns {boolean} Success status
   */
  // eslint-disable-next-line class-methods-use-this
  _attachAudioTrack(track, participant) {
    try {
      // Audio tracks are attached directly to the DOM and will automatically play
      const audioElement = track.attach();
      
      // Configure audio element for remote audio playback
      audioElement.autoplay = true;
      audioElement.muted = false; // Important: Don't mute remote audio
      audioElement.volume = 1.0;
      
      // Add participant information for tracking
      audioElement.dataset.participantIdentity = participant.identity;
      audioElement.dataset.participantSid = participant.sid;
      audioElement.dataset.trackName = track.name;
      
      // Hide the audio element (audio only, no visual component needed)
      audioElement.style.display = 'none';
      
      // Append to document body for playback
      document.body.appendChild(audioElement);
      
      // Force play to ensure audio starts (handle autoplay restrictions)
      audioElement.play().catch(() => {
        // This is normal in some browsers due to autoplay policies
        // Audio will start playing once user interacts with the page
      });
      
      return true;
    } catch (error) {
      console.error('Error attaching remote audio track:', error);
      return false;
    }
  }

  /**
   * Detach a remote audio track from the DOM
   * @private
   * @param {AudioTrack} track - Audio track to detach
   * @param {Participant} participant - Participant who owns the track
   */
  // eslint-disable-next-line class-methods-use-this
  _detachAudioTrack(track, participant) {
    try {
      // Detach the audio track and remove from DOM
      track.detach().forEach(audioElement => {
        if (audioElement.dataset.participantSid === participant.sid) {
          audioElement.srcObject = null;
          audioElement.remove();
        }
      });
    } catch (error) {
      console.error('Error detaching audio track:', error);
    }
  }

  /**
   * Legacy method for local video attachment (uses unified approach)
   * @param {HTMLElement} container - Video container
   * @returns {boolean} Success status
   */
  attachLocalVideo(container) {
    if (this.room && this.room.localParticipant) {
      return this.attachParticipantVideo(this.room.localParticipant, container, true);
    }
    return false;
  }

  /**
   * Legacy method for remote video attachment (uses unified approach)
   * @param {Participant} participant - Remote participant
   * @param {HTMLElement} container - Video container
   * @returns {boolean} Success status
   */
  attachRemoteVideo(participant, container) {
    return this.attachParticipantVideo(participant, container, false);
  }

  // ==========================================
  // PARTICIPANT MANAGEMENT
  // ==========================================

  /**
   * Get all participants (local participant first, then remote participants)
   * @returns {Array<Participant>} Array of all participants
   */
  getAllParticipants() {
    if (!this.room) {
      return [];
    }

    const remoteParticipants = Array.from(this.room.participants.values());
    return [this.room.localParticipant, ...remoteParticipants];
  }

  /**
   * Get only remote participants
   * @returns {Array<Participant>} Array of remote participants
   */
  getRemoteParticipants() {
    if (!this.room) {
      return [];
    }
    return Array.from(this.room.participants.values());
  }

  /**
   * Get the local participant
   * @returns {Participant|null} Local participant or null if not connected
   */
  getLocalParticipant() {
    return this.room?.localParticipant || null;
  }

  /**
   * Get the current number of participants in the room
   * @returns {number} Total participant count (including local)
   */
  getParticipantsCount() {
    return this.room ? this.room.participants.size + 1 : 0;
  }

  // ==========================================
  // MEDIA CONTROLS
  // ==========================================

  /**
   * Toggle audio on/off for local participant
   * @returns {boolean} New muted state (true = muted, false = unmuted)
   */
  toggleAudio() {
    const audioTrack = this._getLocalAudioTrack();
    if (!audioTrack) {
      return false;
    }

    if (audioTrack.isEnabled) {
      audioTrack.disable();
    } else {
      audioTrack.enable();
    }
    
    const isMuted = !audioTrack.isEnabled;
    return isMuted;
  }

  /**
   * Toggle video on/off for local participant
   * @returns {boolean} New disabled state (true = disabled, false = enabled)
   */
  toggleVideo() {
    const videoTrack = this._getLocalVideoTrack();
    if (!videoTrack) {
      return false;
    }

    if (videoTrack.isEnabled) {
      videoTrack.disable();
    } else {
      videoTrack.enable();
    }
    
    const isDisabled = !videoTrack.isEnabled;
    return isDisabled;
  }

  /**
   * Get local audio track
   * @private
   * @returns {AudioTrack|null} Local audio track
   */
  _getLocalAudioTrack() {
    if (!this.localTracks) return null;
    return this.localTracks.find(track => track.kind === 'audio') || null;
  }

  /**
   * Get local video track (excluding screen share)
   * @returns {VideoTrack|null} Local video track
   */
  getLocalVideoTrack() {
    if (!this.localTracks) return null;
    return this.localTracks.find(track => 
      track.kind === 'video' && !track.name.includes('screen')
    ) || null;
  }

  /**
   * Get local audio track
   * @returns {AudioTrack|null} Local audio track
   */
  getLocalAudioTrack() {
    return this._getLocalAudioTrack();
  }

  /**
   * Private method to get local video track
   * @private
   * @returns {VideoTrack|null} Local video track
   */
  _getLocalVideoTrack() {
    return this.getLocalVideoTrack();
  }

  // ==========================================
  // CONNECTION STATUS & HEALTH
  // ==========================================

  /**
   * Check if currently connected to a room
   * @returns {boolean} Connection status
   */
  isConnected() {
    return this.room && this.room.state === 'connected';
  }

  /**
   * Check the health of the current room connection
   * @returns {Promise<Object>} Connection health status
   */
  async checkConnectionHealth() {
    if (!this.room) {
      return { connected: false, needsRecovery: false };
    }

    const roomState = this.room.state;
    
    switch (roomState) {
      case 'disconnected':
        this.room = null;
        return { connected: false, needsRecovery: true };
      
      case 'connected':
        return { connected: true, needsRecovery: false };
      
      case 'connecting':
      case 'reconnecting':
        return { connected: false, needsRecovery: false, connecting: true };
      
      default:
        return { connected: false, needsRecovery: false };
    }
  }

  /**
   * Get detailed connection status for UI updates
   * @returns {Object} Connection status information
   */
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






  // ==========================================
  // UTILITY METHODS
  // ==========================================

  /**
   * Initialize media devices with proper permission handling
   * This is a comprehensive setup method for media devices
   * @returns {Promise<Object>} Initialization result
   */
  async initializeMediaDevices() {
    try {
      const permissionResult = await this.requestMediaPermissions();
      const deviceCheck = await this.checkMediaPermissions();
      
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
}

// Create singleton instance
const videoService = new VideoService();

export default videoService;
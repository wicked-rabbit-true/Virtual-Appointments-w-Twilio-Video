/**
 * Audio Test Utility for Twilio Video
 * 
 * This utility helps test audio functionality in the video calling application.
 * Open browser console and run: audioTest.runTest()
 */

class AudioTest {
  constructor() {
    this.testResults = {};
  }

  /**
   * Run comprehensive audio test
   */
  async runTest() {
    console.log('🎵 Starting Audio Test...');
    
    try {
      // Test 1: Check browser audio support
      await this.testBrowserSupport();
      
      // Test 2: Check media permissions
      await this.testMediaPermissions();
      
      // Test 3: Check available audio devices
      await this.testAudioDevices();
      
      // Test 4: Test videoService integration
      await this.testVideoServiceIntegration();
      
      // Test 5: Check DOM audio elements
      this.testDOMAudioElements();
      
      // Summary
      this.printSummary();
      
    } catch (error) {
      console.error('❌ Audio test failed:', error);
    }
  }

  /**
   * Test browser audio support
   */
  async testBrowserSupport() {
    console.log('🔍 Testing browser audio support...');
    
    const results = {
      mediaDevices: !!navigator.mediaDevices,
      getUserMedia: !!navigator.mediaDevices?.getUserMedia,
      enumerateDevices: !!navigator.mediaDevices?.enumerateDevices,
      audioContext: !!(window.AudioContext || window.webkitAudioContext)
    };
    
    this.testResults.browserSupport = results;
    console.log('Browser support results:', results);
  }

  /**
   * Test media permissions
   */
  async testMediaPermissions() {
    console.log('🔍 Testing media permissions...');
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioTracks = stream.getAudioTracks();
      
      this.testResults.permissions = {
        granted: true,
        audioTracksCount: audioTracks.length,
        trackInfo: audioTracks.map(track => ({
          kind: track.kind,
          label: track.label,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState
        }))
      };
      
      // Stop tracks after testing
      stream.getTracks().forEach(track => track.stop());
      
      console.log('✅ Audio permission granted');
    } catch (error) {
      this.testResults.permissions = {
        granted: false,
        error: error.message
      };
      console.error('❌ Audio permission denied:', error);
    }
  }

  /**
   * Test available audio devices
   */
  async testAudioDevices() {
    console.log('🔍 Testing available audio devices...');
    
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter(device => device.kind === 'audioinput');
      const audioOutputs = devices.filter(device => device.kind === 'audiooutput');
      
      this.testResults.devices = {
        audioInputs: audioInputs.length,
        audioOutputs: audioOutputs.length,
        inputDevices: audioInputs.map(device => ({
          deviceId: `${device.deviceId.substring(0, 10)}...`,
          label: device.label,
          kind: device.kind
        })),
        outputDevices: audioOutputs.map(device => ({
          deviceId: `${device.deviceId.substring(0, 10)}...`,
          label: device.label,
          kind: device.kind
        }))
      };
      
      console.log('Audio devices found:', this.testResults.devices);
    } catch (error) {
      this.testResults.devices = { error: error.message };
      console.error('❌ Failed to enumerate devices:', error);
    }
  }

  /**
   * Test videoService integration
   */
  async testVideoServiceIntegration() {
    console.log('🔍 Testing videoService integration...');
    
    // Check if videoService is available
    if (typeof window.videoService === 'undefined') {
      console.log('⚠️  videoService not found on window. Trying to import...');
      try {
        // Try to access from the module
        const videoServiceModule = await import('../services/videoService');
        window.videoService = videoServiceModule.default;
      } catch (error) {
        this.testResults.videoService = {
          available: false,
          error: 'Could not access videoService'
        };
        return;
      }
    }
    
    const { videoService } = window;
    
    this.testResults.videoService = {
      available: true,
      connected: videoService.isConnected(),
      localAudioTrack: !!videoService.getLocalAudioTrack(),
      room: !!videoService.room,
      debugAudio: videoService.debugAudio()
    };
    
    console.log('VideoService results:', this.testResults.videoService);
  }

  /**
   * Test DOM audio elements
   */
  testDOMAudioElements() {
    console.log('🔍 Testing DOM audio elements...');
    
    const audioElements = document.querySelectorAll('audio');
    const videoElements = document.querySelectorAll('video');
    
    this.testResults.domElements = {
      audioElementsCount: audioElements.length,
      videoElementsCount: videoElements.length,
      audioElements: Array.from(audioElements).map((audio, i) => ({
        index: i,
        autoplay: audio.autoplay,
        muted: audio.muted,
        volume: audio.volume,
        paused: audio.paused,
        readyState: audio.readyState,
        srcObject: !!audio.srcObject,
        participantIdentity: audio.dataset.participantIdentity || 'N/A'
      })),
      videoElements: Array.from(videoElements).map((video, i) => ({
        index: i,
        autoplay: video.autoplay,
        muted: video.muted,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        readyState: video.readyState,
        srcObject: !!video.srcObject
      }))
    };
    
    console.log('DOM elements results:', this.testResults.domElements);
  }

  /**
   * Print test summary
   */
  printSummary() {
    console.log('\n🎵 AUDIO TEST SUMMARY');
    console.log('=====================');
    
    const { browserSupport, permissions, devices, videoService, domElements } = this.testResults;
    
    // Browser support
    console.log(`📱 Browser Support: ${browserSupport?.mediaDevices ? '✅' : '❌'}`);
    console.log(`   - getUserMedia: ${browserSupport?.getUserMedia ? '✅' : '❌'}`);
    console.log(`   - AudioContext: ${browserSupport?.audioContext ? '✅' : '❌'}`);
    
    // Permissions
    console.log(`🔐 Permissions: ${permissions?.granted ? '✅' : '❌'}`);
    if (permissions?.audioTracksCount) {
      console.log(`   - Audio tracks: ${permissions.audioTracksCount}`);
    }
    
    // Devices
    console.log(`🎤 Audio Devices:`);
    console.log(`   - Inputs: ${devices?.audioInputs || 0}`);
    console.log(`   - Outputs: ${devices?.audioOutputs || 0}`);
    
    // VideoService
    console.log(`🔧 VideoService: ${videoService?.available ? '✅' : '❌'}`);
    if (videoService?.available) {
      console.log(`   - Connected: ${videoService.connected ? '✅' : '❌'}`);
      console.log(`   - Local audio track: ${videoService.localAudioTrack ? '✅' : '❌'}`);
    }
    
    // DOM Elements
    console.log(`🎵 DOM Audio Elements: ${domElements?.audioElementsCount || 0}`);
    console.log(`📹 DOM Video Elements: ${domElements?.videoElementsCount || 0}`);
    
    // Recommendations
    console.log('\n💡 RECOMMENDATIONS:');
    if (!permissions?.granted) {
      console.log('❗ Grant microphone permissions in browser settings');
    }
    if (!videoService?.connected) {
      console.log('❗ Connect to a video call to test audio streaming');
    }
    if (domElements?.audioElementsCount === 0 && videoService?.connected) {
      console.log('❗ No remote audio elements found - check if remote participant has audio');
    }
    
    return this.testResults;
  }
}

// Create global instance for easy console access
if (typeof window !== 'undefined') {
  window.audioTest = new AudioTest();
  console.log('Audio test utility loaded. Run: audioTest.runTest()');
}

export default AudioTest;
/**
 * Browser compatibility utilities for media devices and WebRTC
 */

export const getBrowserInfo = () => {
  const { userAgent } = navigator;
  
  // Detect browser type
  const isChrome = /Chrome/.test(userAgent) && /Google Inc/.test(navigator.vendor);
  const isFirefox = /Firefox/.test(userAgent);
  const isSafari = /Safari/.test(userAgent) && /Apple Computer/.test(navigator.vendor);
  const isEdge = /Edg/.test(userAgent);
  const isOpera = /OPR/.test(userAgent);
  const isIE = /MSIE|Trident/.test(userAgent);
  
  // Detect mobile
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
  const isIOS = /iPad|iPhone|iPod/.test(userAgent);
  const isAndroid = /Android/.test(userAgent);
  
  return {
    isChrome,
    isFirefox,
    isSafari,
    isEdge,
    isOpera,
    isIE,
    isMobile,
    isIOS,
    isAndroid,
    userAgent
  };
};

export const checkWebRTCSupport = () => {
  const support = {
    webRTC: false,
    getUserMedia: false,
    mediaDevices: false,
    RTCPeerConnection: false,
    secureContext: false,
    enumeration: false
  };

  // Check secure context (HTTPS required)
  if (typeof window !== 'undefined') {
    support.secureContext = window.isSecureContext || 
                           window.location.protocol === 'file:' || 
                           window.location.hostname === 'localhost' ||
                           window.location.hostname === '127.0.0.1';
  }

  // Check WebRTC APIs
  if (typeof window !== 'undefined') {
    support.RTCPeerConnection = !!(
      window.RTCPeerConnection ||
      window.webkitRTCPeerConnection ||
      window.mozRTCPeerConnection
    );
  }

  // Check getUserMedia support
  if (typeof navigator !== 'undefined') {
    support.getUserMedia = !!(
      navigator.mediaDevices?.getUserMedia ||
      navigator.getUserMedia ||
      navigator.webkitGetUserMedia ||
      navigator.mozGetUserMedia ||
      navigator.msGetUserMedia
    );

    support.mediaDevices = !!navigator.mediaDevices;
    support.enumeration = !!navigator.mediaDevices?.enumerateDevices;
  }

  support.webRTC = support.RTCPeerConnection && support.getUserMedia;

  return support;
};

export const getCompatibilityReport = () => {
  const browser = getBrowserInfo();
  const webrtc = checkWebRTCSupport();
  
  let status = 'excellent';
  const issues = [];
  const recommendations = [];

  // Browser compatibility checks
  if (browser.isIE) {
    status = 'incompatible';
    issues.push('Internet Explorer is not supported');
    recommendations.push('Please use Chrome, Firefox, Safari, or Edge');
  } else if (browser.isEdge && !webrtc.webRTC) {
    status = 'limited';
    issues.push('Older Edge version detected');
    recommendations.push('Please update to the latest Edge version');
  } else if (browser.isSafari && browser.isMobile) {
    status = 'limited';
    issues.push('Safari on mobile has limited WebRTC support');
    recommendations.push('For best experience, use the app on desktop or try Chrome mobile');
  }

  // Security context
  if (!webrtc.secureContext) {
    status = 'incompatible';
    issues.push('Video calls require a secure connection (HTTPS)');
    recommendations.push('Please ensure you are accessing the site via HTTPS');
  }

  // Media device support
  if (!webrtc.getUserMedia) {
    status = 'incompatible';
    issues.push('Browser does not support camera/microphone access');
    recommendations.push('Please use a modern browser like Chrome, Firefox, or Safari');
  } else if (!webrtc.mediaDevices) {
    status = 'limited';
    issues.push('Using legacy media device API');
    recommendations.push('Some features may be limited. Consider updating your browser');
  }

  // WebRTC support
  if (!webrtc.RTCPeerConnection) {
    status = 'incompatible';
    issues.push('Browser does not support WebRTC video calls');
    recommendations.push('Please use a browser that supports WebRTC');
  }

  return {
    status, // 'excellent', 'good', 'limited', 'incompatible'
    browser,
    webrtc,
    issues,
    recommendations,
    canProceed: status !== 'incompatible'
  };
};

export const getRecommendedBrowsers = () => [
  {
    name: 'Google Chrome',
    version: '70+',
    recommended: true,
    features: ['Full WebRTC support', 'Best performance', 'Latest features']
  },
  {
    name: 'Mozilla Firefox',
    version: '60+',
    recommended: true,
    features: ['Full WebRTC support', 'Good privacy features', 'Cross-platform']
  },
  {
    name: 'Safari',
    version: '14+',
    recommended: true,
    features: ['WebRTC support', 'Native macOS integration', 'Good performance']
  },
  {
    name: 'Microsoft Edge',
    version: '80+',
    recommended: true,
    features: ['Chromium-based', 'Full WebRTC support', 'Windows integration']
  }
];

// Helper to format version strings
export const formatBrowserVersion = (userAgent) => {
  const matches = userAgent.match(/(Chrome|Firefox|Safari|Edg)\/(\d+)/);
  return matches ? `${matches[1]} ${matches[2]}` : 'Unknown version';
};

export default {
  getBrowserInfo,
  checkWebRTCSupport,
  getCompatibilityReport,
  getRecommendedBrowsers,
  formatBrowserVersion
};
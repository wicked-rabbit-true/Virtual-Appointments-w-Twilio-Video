import PropTypes from 'prop-types';
import { motion } from 'framer-motion';
import React, { useState, useEffect, useCallback } from 'react';

import MicIcon from '@mui/icons-material/Mic';
import ErrorIcon from '@mui/icons-material/Error';
import MicOffIcon from '@mui/icons-material/MicOff';
import WarningIcon from '@mui/icons-material/Warning';
import VideocamIcon from '@mui/icons-material/Videocam';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import {
  Box,
  Card,
  Chip,
  Button,
  Typography,
  LinearProgress,
} from '@mui/material';

import videoService from '../../services/videoService';
import { logMediaDebuggingInfo } from '../../utils/dev-helpers';
import { getCompatibilityReport } from '../../utils/browser-compatibility';

const MediaPermissionCheck = ({ onPermissionResult }) => {
  const [checking, setChecking] = useState(true);
  const [permissions, setPermissions] = useState({
    audio: { granted: false, available: false, error: null },
    video: { granted: false, available: false, error: null },
    overall: { supported: false, secure: false, error: null }
  });
  const [requesting, setRequesting] = useState(false);
  const [browserInfo, setBrowserInfo] = useState(null);

  const checkPermissions = useCallback(async () => {
    setChecking(true);
    
    try {
      // Get browser compatibility info
      const compatibility = getCompatibilityReport();
      setBrowserInfo(compatibility);
      
      const mediaCheck = await videoService.checkMediaPermissions();
      
      // Handle HTTPS requirement early
      if (mediaCheck.needsHTTPS) {
        const httpsPermissions = {
          audio: { granted: false, available: false, error: 'HTTPS required' },
          video: { granted: false, available: false, error: 'HTTPS required' },
          overall: { 
            supported: false, 
            secure: false, 
            error: mediaCheck.error,
            message: mediaCheck.message,
            needsHTTPS: true,
            compatibility
          }
        };
        
        setPermissions(httpsPermissions);
        
        if (onPermissionResult) {
          onPermissionResult({
            ...httpsPermissions,
            canProceed: false
          });
        }
        return;
      }
      
      const permissionResult = await videoService.requestMediaPermissions();
      
      const newPermissions = {
        audio: {
          granted: permissionResult.success && mediaCheck.hasMicrophone,
          available: mediaCheck.hasMicrophone,
          error: (() => {
            if (!mediaCheck.hasMicrophone) return 'No microphone detected';
            if (permissionResult.needsHTTPS) return 'HTTPS required';
            if (!permissionResult.success) return permissionResult.message;
            return null;
          })()
        },
        video: {
          granted: permissionResult.success && mediaCheck.hasCamera,
          available: mediaCheck.hasCamera,
          error: (() => {
            if (!mediaCheck.hasCamera) return 'No camera detected';
            if (permissionResult.needsHTTPS) return 'HTTPS required';
            if (!permissionResult.success) return permissionResult.message;
            return null;
          })()
        },
        overall: {
          supported: compatibility.canProceed && (!mediaCheck.error || mediaCheck.isLegacy),
          secure: compatibility.webrtc.secureContext,
          error: (() => {
            if (compatibility.issues.length > 0) return compatibility.issues[0];
            if (permissionResult.needsHTTPS) return permissionResult.message;
            return mediaCheck.error;
          })(),
          message: permissionResult.needsHTTPS ? permissionResult.message : mediaCheck.message,
          isLegacy: mediaCheck.isLegacy,
          needsHTTPS: permissionResult.needsHTTPS,
          compatibility
        }
      };
      
      setPermissions(newPermissions);
      
      // Call the callback with results
      if (onPermissionResult) {
        onPermissionResult({
          ...newPermissions,
          canProceed: newPermissions.overall.supported && 
                     (newPermissions.audio.granted || newPermissions.video.granted)
        });
      }
      
    } catch (error) {
      console.error('Error checking media permissions:', error);
      const errorPermissions = {
        audio: { granted: false, available: false, error: error.message },
        video: { granted: false, available: false, error: error.message },
        overall: { supported: false, secure: false, error: error.message }
      };
      
      setPermissions(errorPermissions);
      
      if (onPermissionResult) {
        onPermissionResult({
          ...errorPermissions,
          canProceed: false
        });
      }
    } finally {
      setChecking(false);
    }
  }, [onPermissionResult]);

  const requestPermissions = async () => {
    setRequesting(true);
    await checkPermissions();
    setRequesting(false);
  };

  useEffect(() => {
    checkPermissions();
    
    // Log debugging info in development
    if (import.meta.env.DEV) {
      logMediaDebuggingInfo();
    }
  }, [checkPermissions]);

  const getPermissionIcon = (permission) => {
    if (permission.granted) return <CheckCircleIcon color="success" />;
    if (permission.available) return <WarningIcon color="warning" />;
    return <ErrorIcon color="error" />;
  };

  const getOverallStatus = () => {
    if (!permissions.overall.supported) {
      return {
        color: 'error',
        message: 'Browser not supported',
        icon: <ErrorIcon />
      };
    }
    
    if (!permissions.overall.secure) {
      return {
        color: 'error',
        message: 'Secure connection required',
        icon: <ErrorIcon />
      };
    }
    
    if (permissions.audio.granted && permissions.video.granted) {
      return {
        color: 'success',
        message: 'All permissions granted',
        icon: <CheckCircleIcon />
      };
    }
    
    if (permissions.audio.granted || permissions.video.granted) {
      return {
        color: 'warning',
        message: 'Partial permissions granted',
        icon: <WarningIcon />
      };
    }
    
    return {
      color: 'error',
      message: 'Permissions needed',
      icon: <ErrorIcon />
    };
  };

  if (checking) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Card
          sx={{
            p: 3,
            mb: 3,
            textAlign: 'center',
            background: 'linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%)',
          }}
        >
          <Typography variant="h6" gutterBottom>
            Checking Media Permissions
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Verifying camera and microphone access...
          </Typography>
          <LinearProgress sx={{ mb: 2 }} />
        </Card>
      </motion.div>
    );
  }

  const status = getOverallStatus();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card
        sx={{
          p: 3,
          mb: 3,
          background: (() => {
            if (status.color === 'success') {
              return 'linear-gradient(135deg, #e8f5e8 0%, #c8e6c9 100%)';
            }
            if (status.color === 'warning') {
              return 'linear-gradient(135deg, #fff3e0 0%, #ffcc02 100%)';
            }
            return 'linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%)';
          })(),
        }}
      >
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          {status.icon}
          <Typography variant="h6" sx={{ ml: 1, flex: 1 }}>
            Media Device Status
          </Typography>
          <Chip 
            label={status.message} 
            color={status.color}
            size="small"
          />
        </Box>

        {/* Permission Details */}
        <Box sx={{ mb: 3 }}>
          {/* Audio Permission */}
          <Box 
            sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              mb: 1 
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {permissions.audio.granted ? <MicIcon /> : <MicOffIcon />}
              <Typography variant="body2" sx={{ ml: 1 }}>
                Microphone
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {getPermissionIcon(permissions.audio)}
              <Typography 
                variant="caption" 
                sx={{ ml: 1 }}
                color={permissions.audio.granted ? 'success.main' : 'text.secondary'}
              >
                {permissions.audio.granted 
                  ? 'Ready' 
                  : permissions.audio.error || 'Not available'
                }
              </Typography>
            </Box>
          </Box>

          {/* Video Permission */}
          <Box 
            sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              mb: 1 
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {permissions.video.granted ? <VideocamIcon /> : <VideocamOffIcon />}
              <Typography variant="body2" sx={{ ml: 1 }}>
                Camera
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {getPermissionIcon(permissions.video)}
              <Typography 
                variant="caption" 
                sx={{ ml: 1 }}
                color={permissions.video.granted ? 'success.main' : 'text.secondary'}
              >
                {permissions.video.granted 
                  ? 'Ready' 
                  : permissions.video.error || 'Not available'
                }
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Error Message */}
        {permissions.overall.error && (
          <Typography 
            variant="body2" 
            color="error" 
            sx={{ 
              mb: 2, 
              p: 1, 
              backgroundColor: 'rgba(244, 67, 54, 0.1)',
              borderRadius: 1 
            }}
          >
            {permissions.overall.error}
          </Typography>
        )}

        {/* Browser Compatibility Warnings */}
        {browserInfo && browserInfo.status === 'incompatible' && (
          <Typography 
            variant="body2" 
            color="error" 
            sx={{ 
              mb: 2, 
              p: 1, 
              backgroundColor: 'rgba(244, 67, 54, 0.1)',
              borderRadius: 1 
            }}
          >
            <strong>Browser Incompatible:</strong> {browserInfo.recommendations[0]}
          </Typography>
        )}
        
        {browserInfo && browserInfo.status === 'limited' && (
          <Typography 
            variant="body2" 
            color="warning.main" 
            sx={{ 
              mb: 2, 
              p: 1, 
              backgroundColor: 'rgba(255, 193, 7, 0.1)',
              borderRadius: 1 
            }}
          >
            <strong>Limited Support:</strong> {browserInfo.issues[0]}
          </Typography>
        )}

        {/* HTTPS Requirement Warning */}
        {permissions.overall.needsHTTPS && (
          <Typography 
            variant="body2" 
            color="error" 
            sx={{ 
              mb: 2, 
              p: 2, 
              backgroundColor: 'rgba(244, 67, 54, 0.1)',
              borderRadius: 1,
              border: '1px solid rgba(244, 67, 54, 0.3)'
            }}
          >
            <strong>🔒 HTTPS Required:</strong> Video calls require a secure connection. 
            {typeof window !== 'undefined' && window.location.hostname === 'localhost' ? (
              <span> Please ensure your development server is configured correctly.</span>
            ) : (
              <span> Please access this application via HTTPS (https://) instead of HTTP.</span>
            )}
          </Typography>
        )}

        {/* Legacy Browser Warning */}
        {permissions.overall.isLegacy && (
          <Typography 
            variant="body2" 
            color="warning.main" 
            sx={{ 
              mb: 2, 
              p: 1, 
              backgroundColor: 'rgba(255, 193, 7, 0.1)',
              borderRadius: 1 
            }}
          >
            You&apos;re using an older browser. Some features may be limited.
          </Typography>
        )}

        {/* Action Button */}
        {(!permissions.audio.granted && !permissions.video.granted) && !permissions.overall.needsHTTPS && (
          <Button
            variant="contained"
            onClick={requestPermissions}
            disabled={requesting || !permissions.overall.supported}
            fullWidth
            sx={{ mt: 1 }}
          >
            {requesting ? 'Requesting Permissions...' : 'Grant Permissions'}
          </Button>
        )}

        {/* Info Text */}
        <Typography 
          variant="caption" 
          display="block" 
          sx={{ mt: 2, textAlign: 'center' }}
          color="text.secondary"
        >
          {permissions.audio.granted || permissions.video.granted 
            ? 'You can join the call when an agent becomes available.'
            : 'Camera and microphone access is recommended for the best experience.'
          }
        </Typography>
      </Card>
    </motion.div>
  );
};

MediaPermissionCheck.propTypes = {
  onPermissionResult: PropTypes.func,
};

export default MediaPermissionCheck;
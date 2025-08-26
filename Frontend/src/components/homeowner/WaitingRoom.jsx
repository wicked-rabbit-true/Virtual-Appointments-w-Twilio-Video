import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect, useRef, useCallback } from 'react';

import PersonIcon from '@mui/icons-material/Person';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import {
  Box,
  Chip,
  Paper,
  Avatar,
  Container,
  Typography,
  LinearProgress,
  CircularProgress,
} from '@mui/material';

import { homeownerAPI } from '../../config/api';
import socketService from '../../services/socketService';
import MediaPermissionCheck from './MediaPermissionCheck';

const WaitingRoom = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(true);
  const [queueStatus, setQueueStatus] = useState({
    position: 0,
    status: 'waiting',
  });
  const [progress, setProgress] = useState(0);
  const [mediaPermissions, setMediaPermissions] = useState(null);
  const initializedRef = useRef(false); // Ref to track initialization

  const fetchQueueStatus = useCallback(async (sessionId) => {
    try {
      const response = await homeownerAPI.getQueueStatus(sessionId);
      const status = response.data.data;
      setQueueStatus(status);

      if (status.status === 'in_call') {
        // Get video token and navigate to video call
        const tokenResponse = await homeownerAPI.getVideoToken(sessionId);
        const { token, roomName } = tokenResponse.data.data;
        
        localStorage.setItem('videoToken', token);
        localStorage.setItem('roomName', roomName);
        navigate('/homeowner/video');
      }
    } catch (error) {
      console.error('Error fetching queue status:', error);
    }
  }, [navigate]);

  const initializeWaitingRoom = useCallback(async () => {
    try {
      // Get complete homeowner data
      const completeData = JSON.parse(localStorage.getItem('completeHomeownerData') || '{}');
      
      if (!completeData.name) {
        navigate('/homeowner/info');
        return;
      }
      
      const response = await homeownerAPI.joinQueue(completeData);
      const { sessionId } = response.data.data;
      
      localStorage.setItem('sessionId', sessionId);

      // Connect to socket and join room
      socketService.connect();
      socketService.joinHomeownerRoom(sessionId);

      // Listen for call start
      socketService.on('call_started', (data) => {
        console.log('Call started:', data);
        localStorage.setItem('videoToken', data.token);
        localStorage.setItem('roomName', data.roomName);
        navigate('/homeowner/video');
      });

      // Listen for queue updates
      socketService.on('queue_updated', () => {
        fetchQueueStatus(sessionId);
      });

      // Initial queue status fetch
      await fetchQueueStatus(sessionId);
      
    } catch (error) {
      console.error('Error initializing waiting room:', error);
      enqueueSnackbar('Failed to join queue. Please try again.', { variant: 'error' });
      navigate('/homeowner');
    } finally {
      setLoading(false);
    }
  }, [navigate, enqueueSnackbar, fetchQueueStatus]);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true; // Mark as initialized
      initializeWaitingRoom(); // Call it directly
    }
    return () => {
      socketService.removeAllListeners('call_started');
      socketService.removeAllListeners('queue_updated');
    };
  }, [initializeWaitingRoom]);

  // Progress animation
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((oldProgress) => {
        const diff = Math.random() * 10;
        return Math.min(oldProgress + diff, 90);
      });
    }, 500);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const getEstimatedWaitTime = () => {
    const baseWaitTime = 5; // 5 minutes base wait time
    const additionalTime = (queueStatus.position - 1) * 10; // 10 minutes per person ahead
    return Math.max(baseWaitTime, baseWaitTime + additionalTime);
  };

  const handlePermissionResult = (result) => {
    setMediaPermissions(result);
    
    if (!result.canProceed && result.overall.error) {
      // Show warning if there are critical issues
      if (result.overall.error.includes('not supported')) {
        enqueueSnackbar('Your browser may not support video calling features', { 
          variant: 'warning',
          autoHideDuration: 8000
        });
      } else if (result.overall.error.includes('secure context')) {
        enqueueSnackbar('Video calls require a secure connection (HTTPS)', { 
          variant: 'error',
          autoHideDuration: 8000
        });
      }
    }
  };

  if (loading) {
    return (
      <Container maxWidth="sm">
        <Box
          sx={{
            minHeight: '100vh',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <CircularProgress size={50} />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          py: 4,
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
        >
          <Paper
            elevation={6}
            sx={{
              p: 4,
              borderRadius: 3,
              textAlign: 'center',
              background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
            }}
          >
            {/* Header */}
            <Box sx={{ mb: 4 }}>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              >
                <Avatar
                  sx={{
                    width: 80,
                    height: 80,
                    mx: 'auto',
                    mb: 2,
                    bgcolor: 'primary.main',
                  }}
                >
                  <HourglassEmptyIcon sx={{ fontSize: 40 }} />
                </Avatar>
              </motion.div>

              <Typography
                variant="h4"
                component="h1"
                gutterBottom
                sx={{
                  fontWeight: 'bold',
                  color: 'primary.main',
                }}
              >
                You&apos;re next in line
              </Typography>

              <Typography
                variant="h6"
                sx={{
                  color: 'text.secondary',
                  mb: 3,
                }}
              >
                Connecting you with the next available Agent...
              </Typography>
            </Box>

            {/* Queue Position */}
            {queueStatus.position > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Box sx={{ mb: 4 }}>
                  <Chip
                    icon={<PersonIcon />}
                    label={`Position ${queueStatus.position} in queue`}
                    color="primary"
                    size="large"
                    sx={{
                      px: 2,
                      py: 0.5,
                      fontSize: '1.1rem',
                      fontWeight: 'bold',
                    }}
                  />
                  
                  <Typography
                    variant="body1"
                    sx={{
                      mt: 2,
                      color: 'text.secondary',
                    }}
                  >
                    Estimated wait time: ~{getEstimatedWaitTime()} minutes
                  </Typography>
                </Box>
              </motion.div>
            )}

            {/* Progress Animation */}
            <Box sx={{ mb: 4 }}>
              <Typography variant="body2" sx={{ mb: 1, color: 'text.secondary' }}>
                Preparing your evaluation session...
              </Typography>
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: 'rgba(0,0,0,0.1)',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 4,
                    background: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%)',
                  },
                }}
              />
            </Box>

            {/* Status Messages */}
            <motion.div
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Typography
                variant="body1"
                sx={{
                  color: 'text.primary',
                  fontStyle: 'italic',
                }}
              >
                {queueStatus.position === 1
                  ? "You&apos;re up next! An agent will be with you shortly."
                  : 'Please stay on this page while we connect you.'}
              </Typography>
            </motion.div>

            {/* Additional Info */}
            <Box
              sx={{
                mt: 4,
                p: 2,
                backgroundColor: 'rgba(255, 255, 255, 0.7)',
                borderRadius: 2,
              }}
            >
              <Typography variant="body2" color="text.secondary">
                💡 <strong>Tip:</strong> Make sure your camera and microphone are ready. 
                The call will start automatically when an agent becomes available.
              </Typography>
            </Box>
          </Paper>
        </motion.div>

        {/* Media Permission Check */}
        <MediaPermissionCheck onPermissionResult={handlePermissionResult} />
      </Box>
    </Container>
  );
};

export default WaitingRoom;

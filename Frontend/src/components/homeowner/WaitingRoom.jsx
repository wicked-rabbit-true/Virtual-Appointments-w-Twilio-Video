import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useRef, useState, useEffect, useCallback } from 'react';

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

const WaitingRoom = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const initializationRef = useRef({ attempted: false, inProgress: false });
  
  // Session ID managed internally by the component
  const [queueStatus, setQueueStatus] = useState({
    position: 0,
    status: 'waiting',
  });
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  const fetchQueueStatus = useCallback(async (currentSessionId) => {
    try {
      const response = await homeownerAPI.getQueueStatus(currentSessionId);
      const status = response.data.data;
      setQueueStatus(status);

      if (status.status === 'in_call') {
        // Get video token and navigate to video call
        const tokenResponse = await homeownerAPI.getVideoToken(currentSessionId);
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

    if (initializationRef.current.attempted || initializationRef.current.inProgress) {
      return;
    }

    initializationRef.current.inProgress = true;

    try {
      // Check if we already have an active session
      const existingSessionId = localStorage.getItem('sessionId');

      if (existingSessionId) {
        try {
            await fetchQueueStatus(existingSessionId);
            if(queueStatus.position === 0) {
              localStorage.removeItem('sessionId');
            } else {
                // If successful, setup socket and finish
                socketService.connect();
                socketService.joinHomeownerRoom(existingSessionId);

                // Setup socket listeners
                socketService.on('call_started', (data) => {
                    console.log('Call started:', data);
                    localStorage.setItem('videoToken', data.token);
                    localStorage.setItem('roomName', data.roomName);
                    navigate('/homeowner/video');
                });

                socketService.on('queue_updated', () => {
                    fetchQueueStatus(existingSessionId);
                });

                initializationRef.current.attempted = true;
                setLoading(false);
                return;
            }
            
          
        } catch (error) {
            console.log(error);
        }
      }

      // Get complete homeowner data and join ueue
      const completeData = JSON.parse(localStorage.getItem('completeHomeownerData') || '{}');
      
      if (!completeData.name) {
        navigate('/homeowner/info');
        return;
      }
      
      const response = await homeownerAPI.joinQueue(completeData);
      const { sessionId: newSessionId } = response.data.data;
      
      localStorage.setItem('sessionId', newSessionId);

      // Connect to socket and join room
      socketService.connect();
      socketService.joinHomeownerRoom(newSessionId);

      // Listen for call start
      socketService.on('call_started', (data) => {
        console.log('Call started:', data);
        localStorage.setItem('videoToken', data.token);
        localStorage.setItem('roomName', data.roomName);
        navigate('/homeowner/video');
      });

      // Listen for queue updates
      socketService.on('queue_updated', () => {
        fetchQueueStatus(newSessionId);
      });

      // Initial queue status fetch
      await fetchQueueStatus(newSessionId);
      
      initializationRef.current.attempted = true;
      
    } catch (error) {
      console.error('Error initializing waiting room:', error);
      enqueueSnackbar('Failed to join queue. Please try again.', { variant: 'error' });
      navigate('/homeowner');
      
      // Reset on error so user can retry
      initializationRef.current = { attempted: false, inProgress: false };
    } finally {
      initializationRef.current.inProgress = false;
      setLoading(false);
    }
  }, [navigate, enqueueSnackbar, fetchQueueStatus, queueStatus.position]);

  useEffect(() => {
    initializeWaitingRoom();
    return () => {
      socketService.removeAllListeners('call_started');
      socketService.removeAllListeners('queue_updated');
    };
  }, [initializeWaitingRoom]); // Empty dependency array to run only once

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
      </Box>
    </Container>
  );
};

export default WaitingRoom;
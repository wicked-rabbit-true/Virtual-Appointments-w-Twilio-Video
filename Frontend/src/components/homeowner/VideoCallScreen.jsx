import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useRef, useState, useEffect, useCallback } from 'react';

import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import CallEndIcon from '@mui/icons-material/CallEnd';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import {
  Box,
  Chip,
  Paper,
  Container,
  Typography,
  IconButton,
  CircularProgress,
} from '@mui/material';

import videoService from '../../services/videoService';
import socketService from '../../services/socketService';

const VideoCallScreen = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoDisabled, setVideoDisabled] = useState(false);
  const [participantCount, setParticipantCount] = useState(1);
  const [callDuration, setCallDuration] = useState(0);
  // Room name is retrieved from localStorage when needed

  const handleEvaluationCompleted = useCallback((data) => {
    console.log('Evaluation completed:', data);
    
    // Store outcome data
    localStorage.setItem('evaluationOutcome', JSON.stringify(data));
    
    // Disconnect from video
    videoService.disconnectFromRoom();
    
    // Navigate to post-evaluation screen
    navigate('/homeowner/post-evaluation');
  }, [navigate]);

  const initializeVideoCall = useCallback(async () => {
    try {
      const token = localStorage.getItem('videoToken');
      const storedRoomName = localStorage.getItem('roomName');
      
      if (!token || !storedRoomName) {
        enqueueSnackbar('Missing video credentials. Redirecting...', { variant: 'error' });
        navigate('/homeowner');
        return;
      }

      // Room name stored for this session

      // Connect to video room
      const connectionResult = await videoService.connectToRoom(token, storedRoomName);
      const room = connectionResult.room || connectionResult;
      
      // Show media status feedback
      if (connectionResult.mediaStatus) {
        const { hasAudio, hasVideo, message, isLegacy } = connectionResult.mediaStatus;
        
        if (isLegacy) {
          enqueueSnackbar('Using legacy browser features - some functionality may be limited', { 
            variant: 'warning' 
          });
        }
        
        if (!hasAudio && !hasVideo) {
          enqueueSnackbar('No camera or microphone available - you can still receive video and audio', { 
            variant: 'warning' 
          });
        } else if (!hasAudio) {
          enqueueSnackbar('No microphone available - others cannot hear you', { 
            variant: 'warning' 
          });
        } else if (!hasVideo) {
          enqueueSnackbar('No camera available - others cannot see you', { 
            variant: 'warning' 
          });
        }
      }
      
      // Attach local video
      if (localVideoRef.current) {
        videoService.attachLocalVideo(localVideoRef.current);
      }

      // Handle remote participants
      room.participants.forEach(participant => {
        if (remoteVideoRef.current) {
          videoService.attachRemoteVideo(participant, remoteVideoRef.current);
        }
        setParticipantCount(prev => prev + 1);
      });

      // Listen for participant events
      room.on('participantConnected', participant => {
        console.log('Participant connected:', participant.identity);
        if (remoteVideoRef.current) {
          videoService.attachRemoteVideo(participant, remoteVideoRef.current);
        }
        setParticipantCount(prev => prev + 1);
        enqueueSnackbar('Agent joined the call', { variant: 'success' });
      });

      room.on('participantDisconnected', participant => {
        console.log('Participant disconnected:', participant.identity);
        setParticipantCount(prev => Math.max(1, prev - 1));
        
        // Clean up remote video
        if (remoteVideoRef.current) {
          remoteVideoRef.current.innerHTML = '';
        }
      });

      room.on('disconnected', () => {
        console.log('Room disconnected');
        videoService.forceDisconnect();
        setConnected(false);
      });

      setConnected(true);
      enqueueSnackbar('Connected to evaluation call', { variant: 'success' });
      
    } catch (error) {
      console.error('Error initializing video call:', error);
      
      // Show user-friendly error messages
      if (error.message.includes('browser does not support')) {
        enqueueSnackbar('Your browser does not support video calling. Please use Chrome, Firefox, or Safari.', { 
          variant: 'error',
          autoHideDuration: 8000
        });
      } else if (error.message.includes('secure connection')) {
        enqueueSnackbar('Video calls require a secure connection (HTTPS). Please check your connection.', { 
          variant: 'error',
          autoHideDuration: 8000
        });
      } else if (error.message.includes('access was denied')) {
        enqueueSnackbar('Camera/microphone access denied. Please allow access and refresh the page.', { 
          variant: 'error',
          autoHideDuration: 8000
        });
      } else {
        enqueueSnackbar(`Failed to connect to video call: ${error.message}`, { 
          variant: 'error',
          autoHideDuration: 6000
        });
      }
      
      // Don't navigate away immediately to let user see the error message
      setTimeout(() => {
        navigate('/homeowner/waiting');
      }, 3000);
    } finally {
      setLoading(false);
    }
  }, [navigate, enqueueSnackbar]);

  useEffect(() => {
    initializeVideoCall();
    
    // Call duration timer
    const durationTimer = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);

    // Listen for evaluation completion
    socketService.on('evaluation_completed', handleEvaluationCompleted);

    return () => {
      clearInterval(durationTimer);
      videoService.disconnectFromRoom();
      socketService.removeAllListeners('evaluation_completed');
    };
  }, [initializeVideoCall, handleEvaluationCompleted]);

  const toggleAudio = () => {
    const muted = videoService.toggleAudio();
    setAudioMuted(muted);
    enqueueSnackbar(muted ? 'Microphone muted' : 'Microphone unmuted', { 
      variant: 'info' 
    });
  };

  const toggleVideo = () => {
    const disabled = videoService.toggleVideo();
    setVideoDisabled(disabled);
    enqueueSnackbar(disabled ? 'Camera disabled' : 'Camera enabled', { 
      variant: 'info' 
    });
  };

  const endCall = () => {
    videoService.disconnectFromRoom();
    socketService.disconnect();
    navigate('/homeowner');
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <Container maxWidth="lg">
        <Box
          sx={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <CircularProgress size={50} />
          <Typography variant="h6">Connecting to video call...</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          py: 2,
          backgroundColor: '#000',
        }}
      >
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
              px: 2,
            }}
          >
            <Typography variant="h5" sx={{ color: 'white', fontWeight: 'bold' }}>
              Evaluation in Progress
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <Chip
                label={`${participantCount} participant${participantCount > 1 ? 's' : ''}`}
                color="primary"
                size="small"
              />
              <Chip
                label={formatDuration(callDuration)}
                color="secondary"
                size="small"
              />
              <Chip
                label={connected ? 'Connected' : 'Connecting...'}
                color={connected ? 'success' : 'warning'}
                size="small"
              />
            </Box>
          </Box>
        </motion.div>

        {/* Video Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          style={{ flex: 1 }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: participantCount > 1 ? '1fr 1fr' : '1fr',
              gap: 2,
              height: '70vh',
              mb: 2,
            }}
          >
            {/* Local Video */}
            <Paper
              elevation={4}
              sx={{
                position: 'relative',
                backgroundColor: '#1a1a1a',
                borderRadius: 2,
                overflow: 'hidden',
              }}
            >
              <Box
                ref={localVideoRef}
                sx={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  '& video': {
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  },
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 8,
                  left: 8,
                  backgroundColor: 'rgba(0,0,0,0.7)',
                  color: 'white',
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                  fontSize: '0.8rem',
                }}
              >
                You
              </Box>
              {videoDisabled && (
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: '#333',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                  }}
                >
                  <VideocamOffIcon sx={{ fontSize: 48 }} />
                </Box>
              )}
            </Paper>

            {/* Remote Video */}
            {participantCount > 1 && (
              <Paper
                elevation={4}
                sx={{
                  position: 'relative',
                  backgroundColor: '#1a1a1a',
                  borderRadius: 2,
                  overflow: 'hidden',
                }}
              >
                <Box
                  ref={remoteVideoRef}
                  sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    '& video': {
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    },
                  }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    bottom: 8,
                    left: 8,
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    color: 'white',
                    px: 1,
                    py: 0.5,
                    borderRadius: 1,
                    fontSize: '0.8rem',
                  }}
                >
                  Agent
                </Box>
              </Paper>
            )}
          </Box>
        </motion.div>

        {/* Controls */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              gap: 2,
              mt: 2,
            }}
          >
            <IconButton
              onClick={toggleAudio}
              sx={{
                backgroundColor: audioMuted ? 'error.main' : 'action.hover',
                color: audioMuted ? 'white' : 'text.primary',
                '&:hover': {
                  backgroundColor: audioMuted ? 'error.dark' : 'action.selected',
                },
              }}
            >
              {audioMuted ? <MicOffIcon /> : <MicIcon />}
            </IconButton>

            <IconButton
              onClick={toggleVideo}
              sx={{
                backgroundColor: videoDisabled ? 'error.main' : 'action.hover',
                color: videoDisabled ? 'white' : 'text.primary',
                '&:hover': {
                  backgroundColor: videoDisabled ? 'error.dark' : 'action.selected',
                },
              }}
            >
              {videoDisabled ? <VideocamOffIcon /> : <VideocamIcon />}
            </IconButton>

            <IconButton
              onClick={endCall}
              sx={{
                backgroundColor: 'error.main',
                color: 'white',
                '&:hover': {
                  backgroundColor: 'error.dark',
                },
              }}
            >
              <CallEndIcon />
            </IconButton>
          </Box>
        </motion.div>
      </Box>
    </Container>
  );
};

export default VideoCallScreen;
import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useRef, useState, useEffect, useCallback } from 'react';

import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import PersonIcon from '@mui/icons-material/Person';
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
  const [mediaStatus, setMediaStatus] = useState({ hasCamera: false, hasMicrophone: false });

  const handleEvaluationCompleted = useCallback((data) => {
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

      // Initialize media devices first
      const mediaInit = await videoService.initializeMediaDevices();
      
      setMediaStatus({
        hasCamera: mediaInit.devices.hasCamera,
        hasMicrophone: mediaInit.devices.hasMicrophone
      });

      if (!mediaInit.success) {
        enqueueSnackbar(mediaInit.message, { variant: 'warning' });
      } else if (mediaInit.permissions.hasVideo || mediaInit.permissions.hasAudio) {
        enqueueSnackbar(
          `Media access granted - Camera: ${mediaInit.permissions.hasVideo ? 'Yes' : 'No'}, Microphone: ${mediaInit.permissions.hasAudio ? 'Yes' : 'No'}`, 
          { variant: 'info' }
        );
      }

      // Connect to video room
      const room = await videoService.connectToRoom(token, storedRoomName);
      
      // Using Twilio's unified participant approach
      const localParticipant = videoService.getLocalParticipant();
      
      const remoteParticipants = videoService.getRemoteParticipants();
      
      // Wait for DOM refs to be ready and attach local participant video (homeowner)
      const attachLocalVideo = () => {
        if (localParticipant && localVideoRef.current) {
          console.log("Attaching local video...");
          const localAttached = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
          console.log('Local video attachment result:', localAttached);
          
          // Update media status based on successful attachment and available tracks
          if (localAttached) {
            setMediaStatus(prev => ({ 
              ...prev, 
              hasCamera: true,
              hasMicrophone: !!videoService.getLocalAudioTrack() 
            }));
          } else {
            // Retry after a delay if initial attachment failed
            console.log('Local video attachment failed, retrying in 2 seconds...');
            setTimeout(() => {
              if (localVideoRef.current) {
                const retryResult = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
                console.log('Local video retry result:', retryResult);
                if (retryResult) {
                  setMediaStatus(prev => ({ 
                    ...prev, 
                    hasCamera: true,
                    hasMicrophone: !!videoService.getLocalAudioTrack() 
                  }));
                }
              }
            }, 2000);
          }
          return true;
        }
        
        console.warn('Cannot attach local video:', {
          hasParticipant: !!localParticipant,
          hasVideoRef: !!localVideoRef.current,
          roomConnected: !!room
        });
        return false;
      };

      // Try immediate attachment
      const immediateSuccess = attachLocalVideo();
      
      // If immediate attachment failed due to missing ref, retry with delays
      if (!immediateSuccess && localParticipant) {
        console.log('Retrying local video attachment with delays...');
        
        // Try after 100ms
        setTimeout(() => {
          if (!attachLocalVideo()) {
            // Try after 500ms
            setTimeout(() => {
              if (!attachLocalVideo()) {
                // Final try after 1s
                setTimeout(() => attachLocalVideo(), 1000);
              }
            }, 500);
          }
        }, 100);
      }

      // Remote video attachment is now handled automatically by videoService events
      // when participants connect and publish tracks - no manual assignment needed
      console.log('Remote video will be handled automatically by videoService events');

      // Update participant count (local + remote)
      setParticipantCount(1 + remoteParticipants.length);

      // Enhanced signaling event handling following Twilio best practices
      
      // Participant connection events
      room.on('participantConnected', participant => {
        console.log('Participant connected:', participant.identity);
        
        // Video track handling is now centralized in videoService
        // The service automatically manages track subscription and video attachment
        console.log(`Participant ${participant.identity} connected - videoService will handle track management`);
        
        setParticipantCount(prev => prev + 1);
        enqueueSnackbar('Agent joined the call', { variant: 'success' });
      });

      room.on('participantDisconnected', participant => {
        console.log('Participant disconnected:', participant.identity);
        setParticipantCount(prev => Math.max(1, prev - 1));
        
        // Clean up remote video when agent leaves
        if (remoteVideoRef.current) {
          remoteVideoRef.current.innerHTML = '';
        }
        
        enqueueSnackbar('Agent left the call', { variant: 'warning' });
      });

      // Network quality monitoring
      room.on('networkQualityLevelChanged', (networkQualityLevel, participant) => {
        if (participant === room.localParticipant) {
          console.log('Local network quality:', networkQualityLevel);
        } else {
          console.log(`Remote participant ${participant.identity} network quality:`, networkQualityLevel);
        }
      });

      // Dominant speaker detection
      room.on('dominantSpeakerChanged', participant => {
        if (participant) {
          console.log('Dominant speaker:', participant.identity);
        }
      });

      room.on('disconnected', (disconnectedRoom, error) => {
        console.log('Room disconnected:', error ? error.message : 'Normal disconnect');
        videoService.forceDisconnect();
        setConnected(false);
        
        if (error) {
          enqueueSnackbar(`Call ended: ${error.message}`, { variant: 'error' });
        }
      });

      // Track handling is now fully managed by videoService
      // Components only need to handle UI state updates

      setConnected(true);
      enqueueSnackbar('Connected to evaluation call', { variant: 'success' });
      
    } catch (error) {
      enqueueSnackbar('Failed to connect to video call', { variant: 'error' });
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

  // Effect to handle video attachment after refs are ready
  useEffect(() => {
    const checkAndAttachVideo = async () => {
      // Wait for both refs to be available
      if (localVideoRef.current && remoteVideoRef.current && videoService.room) {
        console.log('DOM refs are ready, attempting video attachment...');
        
        // Set the remote container reference for videoService
        videoService.setRemoteContainer(remoteVideoRef.current);
        
        const localParticipant = videoService.getLocalParticipant();
        if (localParticipant) {
          const success = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
          console.log('Post-mount video attachment result:', success);
          if (success) {
            setMediaStatus(prev => ({ 
              ...prev, 
              hasCamera: true,
              hasMicrophone: !!videoService.getLocalAudioTrack() 
            }));
          }
        }
      }
    };

    // Small delay to ensure DOM is fully ready
    const timer = setTimeout(checkAndAttachVideo, 100);
    return () => clearTimeout(timer);
  }, [connected]); // Run when connection status changes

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
            
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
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
              <Chip
                label={`Camera: ${mediaStatus.hasCamera ? 'On' : 'Off'}`}
                color={mediaStatus.hasCamera ? 'success' : 'error'}
                size="small"
                variant="outlined"
              />
              <Chip
                label={`Mic: ${mediaStatus.hasMicrophone ? 'On' : 'Off'}`}
                color={mediaStatus.hasMicrophone ? 'success' : 'error'}
                size="small"
                variant="outlined"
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
              gridTemplateColumns: '1fr 1fr',
              gap: 2,
              height: '70vh',
              mb: 2,
            }}
          >
            {/* Local Video (You) */}
            <Paper
              elevation={4}
              sx={{
                position: 'relative',
                backgroundColor: '#1a1a1a',
                borderRadius: 2,
                overflow: 'hidden',
                border: '2px solid #2196f3',
              }}
            >
              <Box
                ref={localVideoRef}
                data-testid="local-video"
                className="local-video"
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
                  top: 8,
                  left: 8,
                  backgroundColor: 'rgba(33, 150, 243, 0.9)',
                  color: 'white',
                  px: 2,
                  py: 1,
                  borderRadius: 2,
                  fontSize: '0.9rem',
                  fontWeight: 'bold',
                }}
              >
                You (Homeowner)
              </Box>
              {(videoDisabled || !mediaStatus.hasCamera) && (
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: '#333',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    gap: 1,
                  }}
                >
                  <VideocamOffIcon sx={{ fontSize: 48 }} />
                  <Typography variant="body2">
                    {videoDisabled ? 'Camera Disabled' : 'No Camera Available'}
                  </Typography>
                </Box>
              )}
            </Paper>

            {/* Remote Video (Agent) */}
            <Paper
              elevation={4}
              sx={{
                position: 'relative',
                backgroundColor: '#1a1a1a',
                borderRadius: 2,
                overflow: 'hidden',
                border: participantCount > 1 ? '2px solid #4caf50' : '2px solid #ff9800',
              }}
            >
              <Box
                ref={remoteVideoRef}
                data-testid="remote-video"
                className="remote-video"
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
                  top: 8,
                  left: 8,
                  backgroundColor: participantCount > 1 ? 'rgba(76, 175, 80, 0.9)' : 'rgba(255, 152, 0, 0.9)',
                  color: 'white',
                  px: 2,
                  py: 1,
                  borderRadius: 2,
                  fontSize: '0.9rem',
                  fontWeight: 'bold',
                }}
              >
                {participantCount > 1 ? 'Agent' : 'Waiting for Agent...'}
              </Box>
              {participantCount === 1 && (
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: '#555',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    gap: 2,
                  }}
                >
                  <PersonIcon sx={{ fontSize: 64, color: '#ff9800' }} />
                  <Typography variant="h6" sx={{ textAlign: 'center' }}>
                    Waiting for Agent to Join
                  </Typography>
                  <Typography variant="body2" sx={{ textAlign: 'center', opacity: 0.8 }}>
                    Please wait while we connect you with an agent
                  </Typography>
                </Box>
              )}
            </Paper>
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
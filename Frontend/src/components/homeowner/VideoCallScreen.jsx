import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useRef, useState, useEffect, useCallback } from 'react';

import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import PersonIcon from '@mui/icons-material/Person';
import RefreshIcon from '@mui/icons-material/Refresh';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import WarningIcon from '@mui/icons-material/Warning';
import {
  Box,
  Chip,
  Alert,
  Paper,
  Button,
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
  const [permissionError, setPermissionError] = useState(null);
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

      // Initialize media devices first
      const mediaInit = await videoService.initializeMediaDevices();
      console.log('Media initialization result:', mediaInit);
      
      setMediaStatus({
        hasCamera: mediaInit.devices.hasCamera,
        hasMicrophone: mediaInit.devices.hasMicrophone
      });

      if (!mediaInit.success) {
        setPermissionError(mediaInit.message);
        enqueueSnackbar(mediaInit.message, { variant: 'warning' });
      } else if (mediaInit.permissions.hasVideo || mediaInit.permissions.hasAudio) {
        enqueueSnackbar(
          `Media access granted - Camera: ${mediaInit.permissions.hasVideo ? 'Yes' : 'No'}, Microphone: ${mediaInit.permissions.hasAudio ? 'Yes' : 'No'}`, 
          { variant: 'info' }
        );
      }

      // Connect to video room
      const room = await videoService.connectToRoom(token, storedRoomName);
      
      console.log('Room connected successfully:', room.name);
      
      // Wait a moment for tracks to be fully published
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Using Twilio's unified participant approach
      const localParticipant = videoService.getLocalParticipant();

      console.log("localParticipant", localParticipant, {
        videoTracks: localParticipant?.videoTracks?.size || 0,
        audioTracks: localParticipant?.audioTracks?.size || 0
      });
      
      const remoteParticipants = videoService.getRemoteParticipants();
      
      // Attach local participant video (homeowner)
      if (localParticipant && localVideoRef.current) {
        console.log('Attempting to attach local video...');
        const attached = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
        console.log('Local video attached:', attached);
        
        if (!attached) {
          console.log('First attempt failed, retrying in 1 second...');
          // Retry with a longer delay if first attempt fails
          setTimeout(() => {
            if (localVideoRef.current && localParticipant) {
              console.log('Retrying local video attachment...');
              const retryResult = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
              console.log('Retry result:', retryResult);
            }
          }, 1000);
        }
      } else {
        console.warn('Cannot attach local video:', {
          hasParticipant: !!localParticipant,
          hasVideoRef: !!localVideoRef.current
        });
      }

      // Attach remote participant video (agent) - for 1-on-1 calls, take the first remote participant
      if (remoteParticipants.length > 0 && remoteVideoRef.current) {
        const agent = remoteParticipants[0]; // In 1-on-1 call, agent is the first remote participant
        console.log('Attempting to attach remote video for agent:', agent.identity);
        const remoteAttached = videoService.attachParticipantVideo(agent, remoteVideoRef.current, false);
        console.log('Remote video attached:', remoteAttached);
      } else {
        console.log('No remote participants yet or no remote video ref');
      }

      // Update participant count (local + remote)
      setParticipantCount(1 + remoteParticipants.length);

      // Listen for participant events
      room.on('participantConnected', participant => {
        console.log('Participant connected:', participant.identity);
        
        // In a 1-on-1 call, the new participant is the agent
        if (remoteVideoRef.current) {
          console.log('Attaching video for newly connected participant:', participant.identity);
          // Small delay to let tracks publish
          setTimeout(() => {
            const attached = videoService.attachParticipantVideo(participant, remoteVideoRef.current, false);
            console.log('Newly connected participant video attached:', attached);
          }, 500);
        }
        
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

      room.on('disconnected', () => {
        console.log('Room disconnected');
        videoService.forceDisconnect();
        setConnected(false);
      });

      setConnected(true);
      enqueueSnackbar('Connected to evaluation call', { variant: 'success' });
      
      // Debug the video state after connection
      setTimeout(() => {
        console.log('Post-connection video state debug:');
        videoService.debugVideoState();
      }, 2000);
      
    } catch (error) {
      console.error('Error initializing video call:', error);
      enqueueSnackbar('Failed to connect to video call', { variant: 'error' });
      navigate('/homeowner/waiting');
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

  const refreshVideo = () => {
    console.log('Refreshing video - debugging current state...');
    videoService.debugVideoState();
    
    const localParticipant = videoService.getLocalParticipant();
    const remoteParticipants = videoService.getRemoteParticipants();
    
    // Refresh local video
    if (localParticipant && localVideoRef.current) {
      console.log('Refreshing local video...');
      const success = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
      console.log('Local video refresh result:', success);
    }
    
    // Refresh remote video
    if (remoteParticipants.length > 0 && remoteVideoRef.current) {
      console.log('Refreshing remote video...');
      const remoteSuccess = videoService.attachParticipantVideo(remoteParticipants[0], remoteVideoRef.current, false);
      console.log('Remote video refresh result:', remoteSuccess);
    }
    
    enqueueSnackbar('Video refresh attempted - check console for details', { variant: 'info' });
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

        {/* Permission Error Alert */}
        {permissionError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Alert 
              severity="warning" 
              icon={<WarningIcon />}
              sx={{ mb: 2, mx: 2 }}
            >
              <Typography variant="body2">
                <strong>Media Access Issue:</strong> {permissionError}
              </Typography>
              <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                You can still participate in the call, but the agent may not be able to see or hear you clearly.
              </Typography>
              <Box sx={{ mt: 1 }}>
                <Button 
                  size="small" 
                  startIcon={<RefreshIcon />}
                  onClick={refreshVideo}
                  variant="outlined"
                  color="warning"
                >
                  Refresh Video
                </Button>
              </Box>
            </Alert>
          </motion.div>
        )}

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
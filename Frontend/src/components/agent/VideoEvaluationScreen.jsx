import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import React, { useRef, useState, useEffect, useCallback } from 'react';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import PersonIcon from '@mui/icons-material/Person';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import {
  Box,
  Chip,
  Paper,
  Button,
  Dialog,
  Select,
  AppBar,
  Toolbar,
  MenuItem,
  Container,
  TextField,
  IconButton,
  Typography,
  InputLabel,
  DialogTitle,
  FormControl,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import { evaluationAPI } from '../../config/api';
import videoService from '../../services/videoService';

const VideoEvaluationScreen = () => {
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
  const [evaluationData, setEvaluationData] = useState(null);
  const [endCallDialog, setEndCallDialog] = useState(false);
  const [endingCall, setEndingCall] = useState(false);
  const [mediaStatus, setMediaStatus] = useState({ hasCamera: false, hasMicrophone: false });

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: {
      outcome: '',
      agentNotes: '',
      outcomeTag: '',
      redirectUrl: '',
    },
  });

  const selectedOutcome = watch('outcome');

  const initializeVideoCall = useCallback(async () => {
    try {
      const storedEvaluationData = JSON.parse(localStorage.getItem('currentEvaluation') || '{}');
      
      if (!storedEvaluationData.agentToken || !storedEvaluationData.roomName) {
        enqueueSnackbar('Missing evaluation data. Redirecting...', { variant: 'error' });
        navigate('/agent/dashboard');
        return;
      }

      setEvaluationData(storedEvaluationData);

      // Initialize media devices first
      const mediaInit = await videoService.initializeMediaDevices();
      console.log('Media initialization result:', mediaInit);
      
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
      const room = await videoService.connectToRoom(storedEvaluationData.agentToken, storedEvaluationData.roomName);
      
      // Using Twilio's unified participant approach
      const localParticipant = videoService.getLocalParticipant();
      const remoteParticipants = videoService.getRemoteParticipants();
      
      // Wait for DOM refs to be ready and attach local participant video (agent)
      const attachLocalVideo = () => {
        if (localParticipant && localVideoRef.current) {
          const localAttached = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
          console.log('Agent local video attachment result:', localAttached);
          
          if (!localAttached) {
            // Retry after a delay if initial attachment failed
            console.log('Agent local video attachment failed, retrying in 2 seconds...');
            setTimeout(() => {
              if (localVideoRef.current) {
                const retryResult = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
                console.log('Agent local video retry result:', retryResult);
              }
            }, 2000);
          }
          return true;
        }
        
        console.warn('Cannot attach agent local video:', {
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
        console.log('Homeowner participant connected:', participant.identity);
        
        // Video track handling is now centralized in videoService
        // The service automatically manages track subscription and video attachment
        console.log(`Participant ${participant.identity} connected - videoService will handle track management`);
        
        setParticipantCount(prev => prev + 1);
        enqueueSnackbar('Homeowner joined the call', { variant: 'success' });
      });

      room.on('participantDisconnected', participant => {
        console.log('Participant disconnected:', participant.identity);
        setParticipantCount(prev => Math.max(1, prev - 1));
        
        if (remoteVideoRef.current) {
          remoteVideoRef.current.innerHTML = '';
        }
        
        enqueueSnackbar('Homeowner left the call', { variant: 'warning' });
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
      console.error('Error initializing video call:', error);
      enqueueSnackbar('Failed to connect to video call', { variant: 'error' });
      navigate('/agent/dashboard');
    } finally {
      setLoading(false);
    }
  }, [navigate, enqueueSnackbar]);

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

  useEffect(() => {
    initializeVideoCall();
    
    // Call duration timer
    const durationTimer = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);

    return () => {
      clearInterval(durationTimer);
      videoService.forceDisconnect();
    };
  }, [initializeVideoCall]);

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

  const handleEndCall = () => {
    setEndCallDialog(true);
  };


  const onSubmitEndCall = async (data) => {
    setEndingCall(true);
    try {
      await evaluationAPI.endEvaluation(evaluationData.evaluationId, data);
      
      // Disconnect from video
      videoService.forceDisconnect();
      
      // Clear evaluation data
      localStorage.removeItem('currentEvaluation');
      
      enqueueSnackbar('Evaluation completed successfully', { variant: 'success' });
      navigate('/agent/dashboard');
    } catch (error) {
      console.error('Error ending evaluation:', error);
      enqueueSnackbar('Failed to end evaluation', { variant: 'error' });
    } finally {
      setEndingCall(false);
      setEndCallDialog(false);
    }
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
          <Typography variant="h6">Connecting to evaluation...</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: '#000' }}>
      {/* App Bar */}
      <AppBar position="static" sx={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
        <Toolbar>
          <IconButton
            color="inherit"
            onClick={() => navigate('/agent/dashboard')}
            sx={{ mr: 2 }}
          >
            <ArrowBackIcon />
          </IconButton>
          
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Live Evaluation - {evaluationData?.homeowner?.name}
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
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg">
        <Box sx={{ py: 2 }}>
          {/* Homeowner Info */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Paper
              elevation={3}
              sx={{
                p: 2,
                mb: 2,
                backgroundColor: 'rgba(255,255,255,0.95)',
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 1 }}>
                Homeowner Information
              </Typography>
              <Box sx={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                <Typography variant="body2">
                  <strong>Name:</strong> {evaluationData?.homeowner?.name}
                </Typography>
                <Typography variant="body2">
                  <strong>Session:</strong> {evaluationData?.homeowner?.sessionId}
                </Typography>
              </Box>
              
              {evaluationData?.homeowner?.prequalifyingAnswers?.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
                    Prequalifying Answers:
                  </Typography>
                  {evaluationData.homeowner.prequalifyingAnswers.map((answer, index) => (
                    <Box key={index} sx={{ mb: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                        {answer.question}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {answer.answer || 'No answer provided'}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </Paper>
          </motion.div>

          {/* Video Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 2,
                height: '60vh',
                mb: 2,
              }}
            >
              {/* Remote Video (Homeowner) */}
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
                  {participantCount > 1 ? `Homeowner - ${evaluationData?.homeowner?.name || 'Unknown'}` : 'Waiting for Homeowner...'}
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
                      Waiting for Homeowner
                    </Typography>
                    <Typography variant="body2" sx={{ textAlign: 'center', opacity: 0.8 }}>
                      {evaluationData?.homeowner?.name || 'Homeowner'} will join shortly
                    </Typography>
                  </Box>
                )}
              </Paper>

              {/* Local Video (Agent) */}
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
                  You (Agent)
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
                mb: 2,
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

              <Button
                variant="contained"
                color="error"
                onClick={handleEndCall}
                startIcon={<CallEndIcon />}
                sx={{ fontWeight: 'bold' }}
              >
                End Evaluation
              </Button>
            </Box>
          </motion.div>
        </Box>
      </Container>

      {/* End Call Dialog */}
      <Dialog
        open={endCallDialog}
        onClose={() => setEndCallDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <NoteAddIcon />
            End Evaluation
          </Box>
        </DialogTitle>
        
        <form onSubmit={handleSubmit(onSubmitEndCall)}>
          <DialogContent>
            <Typography variant="body2" sx={{ mb: 3, color: 'text.secondary' }}>
              What would you like to do with this lead?
            </Typography>

            <FormControl fullWidth margin="normal" required>
              <InputLabel>Outcome</InputLabel>
              <Select
                {...register('outcome', { required: 'Outcome is required' })}
                label="Outcome"
                error={!!errors.outcome}
              >
                <MenuItem value="book_install">Book Install</MenuItem>
                <MenuItem value="follow_up_later">Follow Up Later</MenuItem>
                <MenuItem value="not_a_fit">Not a Fit</MenuItem>
              </Select>
            </FormControl>

            {selectedOutcome === 'book_install' && (
              <TextField
                {...register('redirectUrl')}
                label="Booking URL"
                fullWidth
                margin="normal"
                placeholder="https://booking.example.com"
                helperText="URL to redirect homeowner for booking"
              />
            )}

            <FormControl fullWidth margin="normal">
              <InputLabel>Outcome Tag</InputLabel>
              <Select
                {...register('outcomeTag')}
                label="Outcome Tag"
              >
                <MenuItem value="booked">Booked</MenuItem>
                <MenuItem value="not_a_fit">Not a Fit</MenuItem>
                <MenuItem value="needs_review">Needs Review</MenuItem>
              </Select>
            </FormControl>

            <TextField
              {...register('agentNotes')}
              label="Agent Notes"
              multiline
              rows={4}
              fullWidth
              margin="normal"
              placeholder="Add any notes about this evaluation..."
            />
          </DialogContent>

          <DialogActions>
            <Button
              onClick={() => setEndCallDialog(false)}
              disabled={endingCall}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={endingCall}
              startIcon={
                endingCall ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <CallEndIcon />
                )
              }
            >
              {endingCall ? 'Ending...' : 'End Evaluation'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default VideoEvaluationScreen;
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
  const [permissionError, setPermissionError] = useState(null);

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
        setPermissionError(mediaInit.message);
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
      
      // Attach local participant video (agent)
      if (localParticipant && localVideoRef.current) {
        const attached = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
        if (!attached) {
          // Retry with a slight delay if first attempt fails
          setTimeout(() => {
            if (localVideoRef.current && localParticipant) {
              videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
            }
          }, 100);
        }
      }

      // Attach remote participant video (homeowner) - for 1-on-1 calls, take the first remote participant
      if (remoteParticipants.length > 0 && remoteVideoRef.current) {
        const homeowner = remoteParticipants[0]; // In 1-on-1 call, homeowner is the first remote participant
        videoService.attachParticipantVideo(homeowner, remoteVideoRef.current, false);
      }

      // Update participant count (local + remote)
      setParticipantCount(1 + remoteParticipants.length);

      // Listen for participant events
      room.on('participantConnected', participant => {
        console.log('Participant connected:', participant.identity);
        
        // In a 1-on-1 call, the new participant is the homeowner
        if (remoteVideoRef.current) {
          videoService.attachParticipantVideo(participant, remoteVideoRef.current, false);
        }
        
        setParticipantCount(prev => prev + 1);
        enqueueSnackbar('Homeowner joined the call', { variant: 'success' });
      });

      room.on('participantDisconnected', participant => {
        console.log('Participant disconnected:', participant.identity);
        setParticipantCount(prev => Math.max(1, prev - 1));
        
        // Clean up remote video when homeowner leaves
        if (remoteVideoRef.current) {
          remoteVideoRef.current.innerHTML = '';
        }
        
        enqueueSnackbar('Homeowner left the call', { variant: 'warning' });
      });

      room.on('disconnected', () => {
        console.log('Room disconnected');
        setConnected(false);
      });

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

  const refreshVideo = () => {
    const localParticipant = videoService.getLocalParticipant();
    if (localParticipant && localVideoRef.current) {
      const success = videoService.attachParticipantVideo(localParticipant, localVideoRef.current, true);
      if (success) {
        enqueueSnackbar('Video refreshed successfully', { variant: 'success' });
      } else {
        enqueueSnackbar('Failed to refresh video', { variant: 'error' });
      }
    }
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
                sx={{ mb: 2 }}
              >
                <Typography variant="body2">
                  <strong>Media Access Issue:</strong> {permissionError}
                </Typography>
                <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                  You can still conduct the evaluation, but audio/video quality may be affected.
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
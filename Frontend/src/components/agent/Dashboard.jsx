import React, { useState, useEffect, useCallback } from 'react';

import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';

import {
  Box,
  List,
  Paper,
  Button,
  AppBar,
  Avatar,
  Toolbar,
  Container,
  Typography,
  IconButton,
  Chip,
  ListItem,
  Accordion,
  CircularProgress,
  ListItemText,
  AccordionSummary,
  AccordionDetails,
  ListItemSecondaryAction,
} from '@mui/material';

import LogoutIcon from '@mui/icons-material/Logout';
import PersonIcon from '@mui/icons-material/Person';
import RefreshIcon from '@mui/icons-material/Refresh';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import QuestionAnswerIcon from '@mui/icons-material/QuestionAnswer';

import { authAPI, evaluationAPI } from '../../config/api';
import socketService from '../../services/socketService';

const Dashboard = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [user, setUser] = useState(null);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningCall, setJoiningCall] = useState(null);

  // Define fetchQueue first to avoid hoisting issues
  const fetchQueue = useCallback(async () => {
    try {
      const response = await evaluationAPI.getQueue();
      setQueue(response.data.data.queue);
    } catch (error) {
      console.error('Error fetching queue:', error);
      enqueueSnackbar('Failed to refresh queue', { variant: 'error' });
    }
  }, [enqueueSnackbar]);

  const initializeDashboard = useCallback(async () => {
    try {
      // Get current user
      const userResponse = await authAPI.getCurrentUser();
      const userData = userResponse.data.data.user;
      setUser(userData);

      // Connect to socket
      socketService.connect();
      socketService.joinAgentDashboard(userData.id);

      // Listen for queue updates
      socketService.on('queue_updated', () => {
        fetchQueue();
      });

      // Initial queue fetch
      await fetchQueue();
      
    } catch (error) {
      console.error('Error initializing dashboard:', error);
      enqueueSnackbar('Failed to load dashboard', { variant: 'error' });
      navigate('/agent/login');
    } finally {
      setLoading(false);
    }
  }, [navigate, enqueueSnackbar, fetchQueue]);

  useEffect(() => {
    initializeDashboard();
    return () => {
      socketService.removeAllListeners('queue_updated');
    };
  }, [initializeDashboard]);

  const handleJoinEvaluation = async (homeownerId) => {
    setJoiningCall(homeownerId);
    try {
      const response = await evaluationAPI.joinEvaluation(homeownerId);
      const { evaluation, homeowner } = response.data.data;

      // Store evaluation data
      localStorage.setItem('currentEvaluation', JSON.stringify({
        evaluationId: evaluation.id,
        homeowner,
        agentToken: evaluation.agentToken,
        roomName: evaluation.roomName,
        twilioRoomSid: evaluation.twilioRoomSid,
      }));

      // Navigate to video call
      navigate('/agent/video');
    } catch (error) {
      console.error('Error joining evaluation:', error);
      const message = error.response?.data?.message || 'Failed to join evaluation';
      enqueueSnackbar(message, { variant: 'error' });
    } finally {
      setJoiningCall(null);
    }
  };

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      socketService.disconnect();
      navigate('/agent/login');
    }
  };

  const renderPrequalifyingAnswers = (answers) => {
    if (!answers || answers.length === 0) {
      return <Typography variant="body2" color="text.secondary">No prequalifying answers</Typography>;
    }

    return (
      <Box>
        {answers.map((answer, index) => (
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
    );
  };

  if (loading) {
    return (
      <Container maxWidth="lg">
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
    <Box sx={{ minHeight: '100vh', backgroundColor: 'grey.50' }}>
      {/* App Bar */}
      <AppBar position="static" elevation={2}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            Agent Dashboard
          </Typography>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ bgcolor: 'secondary.main' }}>
              {user?.name?.charAt(0)}
            </Avatar>
            <Typography variant="body1" sx={{ color: 'white' }}>
              {user?.name}
            </Typography>
            <IconButton color="inherit" onClick={handleLogout}>
              <LogoutIcon />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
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
              mb: 3,
            }}
          >
            <Typography variant="h4" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
              Queue View
            </Typography>
            
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <Chip
                icon={<PersonIcon />}
                label={`${queue.length} waiting`}
                color="primary"
                variant="outlined"
              />
              <IconButton onClick={fetchQueue} color="primary">
                <RefreshIcon />
              </IconButton>
            </Box>
          </Box>
        </motion.div>

        {/* Queue List */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <Paper elevation={3} sx={{ borderRadius: 2 }}>
            {queue.length === 0 ? (
              <Box
                sx={{
                  p: 6,
                  textAlign: 'center',
                  color: 'text.secondary',
                }}
              >
                <PersonIcon sx={{ fontSize: 64, mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  No homeowners in queue
                </Typography>
                <Typography variant="body2">
                  Waiting for new evaluation requests...
                </Typography>
              </Box>
            ) : (
              <List>
                <AnimatePresence>
                  {queue.map((homeowner, index) => (
                    <motion.div
                      key={homeowner._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                    >
                      <ListItem
                        divider={index < queue.length - 1}
                        sx={{
                          py: 2,
                          '&:hover': {
                            backgroundColor: 'action.hover',
                          },
                        }}
                      >
                        <Avatar
                          sx={{
                            bgcolor: 'primary.main',
                            mr: 2,
                            width: 48,
                            height: 48,
                          }}
                        >
                          {homeowner.name.charAt(0)}
                        </Avatar>
                        
                        <ListItemText
                          primary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                                {homeowner.name}
                              </Typography>
                              <Chip
                                label={`Session: ${homeowner.sessionId.slice(-6)}`}
                                size="small"
                                variant="outlined"
                              />
                            </Box>
                          }
                          secondary={
                            <Box sx={{ mt: 1 }}>
                              <Typography variant="body2" color="text.secondary">
                                Joined {formatDistanceToNow(new Date(homeowner.joinedAt))} ago
                              </Typography>
                              
                              {homeowner.prequalifyingAnswers && homeowner.prequalifyingAnswers.length > 0 && (
                                <Accordion sx={{ mt: 1, boxShadow: 'none' }}>
                                  <AccordionSummary
                                    expandIcon={<ExpandMoreIcon />}
                                    sx={{ minHeight: 'auto', '& .MuiAccordionSummary-content': { margin: '8px 0' } }}
                                  >
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <QuestionAnswerIcon sx={{ fontSize: 16 }} />
                                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                                        View Prequalifying Answers ({homeowner.prequalifyingAnswers.length})
                                      </Typography>
                                    </Box>
                                  </AccordionSummary>
                                  <AccordionDetails sx={{ pt: 0 }}>
                                    {renderPrequalifyingAnswers(homeowner.prequalifyingAnswers)}
                                  </AccordionDetails>
                                </Accordion>
                              )}
                            </Box>
                          }
                        />
                        
                        <ListItemSecondaryAction>
                          <Button
                            variant="contained"
                            startIcon={
                              joiningCall === homeowner._id ? (
                                <CircularProgress size={16} color="inherit" />
                              ) : (
                                <VideoCallIcon />
                              )
                            }
                            disabled={joiningCall === homeowner._id}
                            onClick={() => handleJoinEvaluation(homeowner._id)}
                            sx={{
                              fontWeight: 'bold',
                              px: 3,
                            }}
                          >
                            {joiningCall === homeowner._id ? 'Joining...' : 'Join Evaluation'}
                          </Button>
                        </ListItemSecondaryAction>
                      </ListItem>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </List>
            )}
          </Paper>
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <Paper elevation={2} sx={{ mt: 3, p: 3, borderRadius: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 2 }}>
              Quick Actions
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                onClick={fetchQueue}
                startIcon={<RefreshIcon />}
              >
                Refresh Queue
              </Button>
              <Button
                variant="outlined"
                onClick={() => navigate('/agent/history')}
              >
                View History
              </Button>
              <Button
                variant="outlined"
                onClick={() => navigate('/agent/scheduling')}
              >
                Scheduling Requests
              </Button>
            </Box>
          </Paper>
        </motion.div>
      </Container>
    </Box>
  );
};

export default Dashboard;
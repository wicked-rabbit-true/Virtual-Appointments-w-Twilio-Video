import React, { useState, useEffect } from 'react';

import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Paper,
  TextField,
  Typography,
} from '@mui/material';

import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import HomeIcon from '@mui/icons-material/Home';
import LaunchIcon from '@mui/icons-material/Launch';

import { homeownerAPI } from '../../config/api';

const PostEvaluationScreen = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [profileData, setProfileData] = useState({
    resume: '',
    profileDetails: '',
  });

  useEffect(() => {
    // Get evaluation outcome
    const outcomeData = JSON.parse(localStorage.getItem('evaluationOutcome') || '{}');
    setOutcome(outcomeData);
  }, []);

  const handleProfileUpdate = async () => {
    setLoading(true);
    try {
      const sessionId = localStorage.getItem('sessionId');
      if (!sessionId) {
        throw new Error('Session ID not found');
      }

      await homeownerAPI.updateProfile(sessionId, profileData);
      enqueueSnackbar('Profile updated successfully!', { variant: 'success' });
      
      // Clear localStorage
      localStorage.removeItem('homeownerData');
      localStorage.removeItem('completeHomeownerData');
      localStorage.removeItem('sessionId');
      localStorage.removeItem('videoToken');
      localStorage.removeItem('roomName');
      localStorage.removeItem('evaluationOutcome');
      
    } catch (error) {
      console.error('Error updating profile:', error);
      enqueueSnackbar('Failed to update profile', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleBookingRedirect = () => {
    if (outcome?.redirectUrl) {
      window.open(outcome.redirectUrl, '_blank');
    }
  };

  const handleStartOver = () => {
    // Clear all localStorage
    localStorage.removeItem('homeownerData');
    localStorage.removeItem('completeHomeownerData');
    localStorage.removeItem('sessionId');
    localStorage.removeItem('videoToken');
    localStorage.removeItem('roomName');
    localStorage.removeItem('evaluationOutcome');
    
    navigate('/homeowner');
  };

  const getOutcomeMessage = () => {
    switch (outcome?.outcome) {
      case 'book_install':
        return {
          title: 'Great News!',
          message: 'Based on your evaluation, we\'d like to schedule an installation appointment with you.',
          color: 'success',
          icon: <CheckCircleIcon />,
        };
      case 'follow_up_later':
        return {
          title: 'Thank You!',
          message: 'We\'ll follow up with you soon with next steps and additional information.',
          color: 'info',
          icon: <CheckCircleIcon />,
        };
      case 'not_a_fit':
        return {
          title: 'Thank You!',
          message: 'While this may not be the right fit at the moment, we appreciate your time.',
          color: 'warning',
          icon: <CheckCircleIcon />,
        };
      default:
        return {
          title: 'Thank You!',
          message: 'Your evaluation has been completed successfully.',
          color: 'primary',
          icon: <CheckCircleIcon />,
        };
    }
  };

  const outcomeInfo = getOutcomeMessage();

  return (
    <Container maxWidth="md">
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
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Paper
            elevation={6}
            sx={{
              p: 4,
              borderRadius: 3,
              textAlign: 'center',
            }}
          >
            {/* Header */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: 'spring', stiffness: 200 }}
            >
              <Box
                sx={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  backgroundColor: `${outcomeInfo.color}.main`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mx: 'auto',
                  mb: 3,
                  color: 'white',
                }}
              >
                {outcomeInfo.icon}
              </Box>
            </motion.div>

            <Typography
              variant="h4"
              component="h1"
              gutterBottom
              sx={{
                fontWeight: 'bold',
                color: 'primary.main',
                mb: 1,
              }}
            >
              {outcomeInfo.title}
            </Typography>

            <Typography
              variant="h6"
              sx={{
                color: 'text.secondary',
                mb: 3,
                lineHeight: 1.6,
              }}
            >
              Thanks for joining your Evaluation!
            </Typography>

            <Chip
              label={outcomeInfo.message}
              color={outcomeInfo.color}
              sx={{
                px: 2,
                py: 1,
                fontSize: '1rem',
                fontWeight: 'bold',
                mb: 4,
              }}
            />

            <Divider sx={{ my: 4 }} />

            {/* Booking Button for successful evaluations */}
            {outcome?.outcome === 'book_install' && outcome?.redirectUrl && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <Button
                  variant="contained"
                  size="large"
                  onClick={handleBookingRedirect}
                  startIcon={<LaunchIcon />}
                  sx={{
                    mb: 3,
                    py: 1.5,
                    px: 4,
                    fontSize: '1.1rem',
                    fontWeight: 'bold',
                    background: 'linear-gradient(45deg, #4CAF50 30%, #45a049 90%)',
                  }}
                >
                  Book Installation
                </Button>
                <Divider sx={{ my: 3 }} />
              </motion.div>
            )}

            {/* Profile Update Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
            >
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 'bold',
                  mb: 2,
                  textAlign: 'left',
                }}
              >
                <CloudUploadIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
                Update Your Profile (Optional)
              </Typography>

              <Box sx={{ textAlign: 'left', mb: 3 }}>
                <TextField
                  label="Resume / Professional Background"
                  multiline
                  rows={4}
                  fullWidth
                  margin="normal"
                  placeholder="Share your professional background, experience, or upload resume details..."
                  value={profileData.resume}
                  onChange={(e) =>
                    setProfileData(prev => ({ ...prev, resume: e.target.value }))
                  }
                />

                <TextField
                  label="Additional Profile Details"
                  multiline
                  rows={3}
                  fullWidth
                  margin="normal"
                  placeholder="Any additional information you'd like to share..."
                  value={profileData.profileDetails}
                  onChange={(e) =>
                    setProfileData(prev => ({ ...prev, profileDetails: e.target.value }))
                  }
                />
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  gap: 2,
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <Button
                  variant="outlined"
                  onClick={handleStartOver}
                  startIcon={<HomeIcon />}
                  sx={{ px: 3 }}
                >
                  Start Over
                </Button>

                <Button
                  variant="contained"
                  onClick={handleProfileUpdate}
                  disabled={loading}
                  startIcon={
                    loading ? (
                      <CircularProgress size={20} color="inherit" />
                    ) : (
                      <CloudUploadIcon />
                    )
                  }
                  sx={{
                    px: 3,
                    fontWeight: 'bold',
                  }}
                >
                  {loading ? 'Updating...' : 'Update Profile & Finish'}
                </Button>
              </Box>
            </motion.div>

            {/* Footer */}
            <Box
              sx={{
                mt: 4,
                p: 2,
                backgroundColor: 'grey.50',
                borderRadius: 2,
              }}
            >
              <Typography variant="body2" color="text.secondary">
                Thank you for using Open Evaluation. We appreciate your time and feedback!
              </Typography>
            </Box>
          </Paper>
        </motion.div>
      </Box>
    </Container>
  );
};

export default PostEvaluationScreen;
import React, { useState } from 'react';

import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

import { Box, Button, Typography, Container, Paper } from '@mui/material';

import ScheduleIcon from '@mui/icons-material/Schedule';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutline';

import SchedulingDialog from './SchedulingDialog';

const WelcomeScreen = () => {
  const navigate = useNavigate();
  const [schedulingOpen, setSchedulingOpen] = useState(false);

  const handleScheduleClick = () => {
    setSchedulingOpen(true);
  };

  const handleScheduleClose = () => {
    setSchedulingOpen(false);
  };

  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          py: 4,
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Paper
            elevation={8}
            sx={{
              p: 6,
              borderRadius: 3,
              textAlign: 'center',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              mb: 4,
            }}
          >
            <Typography
              variant="h3"
              component="h1"
              gutterBottom
              sx={{
                fontWeight: 'bold',
                mb: 2,
              }}
            >
              Welcome to Open Evaluation
            </Typography>
            
            <Typography
              variant="h6"
              sx={{
                mb: 4,
                opacity: 0.9,
                lineHeight: 1.6,
              }}
            >
              Connect with our expert agents for a personalized evaluation experience.
              Get instant feedback and professional guidance.
            </Typography>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Button
                  variant="contained"
                  size="large"
                  onClick={() => navigate('/homeowner/info')}
                  startIcon={<PlayCircleOutlineIcon />}
                  sx={{
                    py: 2,
                    px: 4,
                    fontSize: '1.2rem',
                    fontWeight: 'bold',
                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                    backdropFilter: 'blur(10px)',
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    '&:hover': {
                      backgroundColor: 'rgba(255, 255, 255, 0.3)',
                      transform: 'translateY(-2px)',
                    },
                  }}
                >
                  Start Evaluation
                </Button>
              </motion.div>

              <Button
                variant="text"
                onClick={handleScheduleClick}
                startIcon={<ScheduleIcon />}
                sx={{
                  color: 'rgba(255, 255, 255, 0.8)',
                  textDecoration: 'none',
                  fontSize: '1rem',
                  textTransform: 'none',
                  '&:hover': {
                    color: 'white',
                    textDecoration: 'underline',
                    backgroundColor: 'transparent',
                  },
                }}
              >
                Schedule for Later
              </Button>
            </Box>
          </Paper>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.4 }}
        >
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
              textAlign: 'center',
              mt: 4,
            }}
          >
            Powered by Open Evaluation
          </Typography>
        </motion.div>
      </Box>
      
      {/* Scheduling Dialog */}
      <SchedulingDialog
        open={schedulingOpen}
        onClose={handleScheduleClose}
      />
    </Container>
  );
};

export default WelcomeScreen;
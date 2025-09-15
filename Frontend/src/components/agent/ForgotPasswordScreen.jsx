import * as yup from 'yup';
import { motion } from 'framer-motion';
import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { yupResolver } from '@hookform/resolvers/yup';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EmailIcon from '@mui/icons-material/Email';
import SendIcon from '@mui/icons-material/Send';
import {
  Box,
  Link,
  Paper,
  Button,
  Container,
  TextField,
  Typography,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { authAPI } from '../../config/api';

const schema = yup.object({
  email: yup.string().required('Email is required').email('Please enter a valid email'),
});

const ForgotPasswordScreen = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  const emailValue = watch('email');

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const response = await authAPI.forgotPassword(data.email);
      
      if (response.data.success) {
        setEmailSent(true);
        enqueueSnackbar('Password reset email sent successfully!', { variant: 'success' });
      } else {
        enqueueSnackbar(response.data.message || 'Failed to send reset email', { variant: 'error' });
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to send reset email. Please try again.';
      enqueueSnackbar(message, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    navigate('/agent/login');
  };

  const handleResendEmail = () => {
    setEmailSent(false);
    setLoading(false);
  };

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
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Paper
            elevation={8}
            sx={{
              p: 4,
              borderRadius: 3,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              mb: 3,
            }}
          >
            <Typography
              variant="h3"
              component="h1"
              gutterBottom
              sx={{
                fontWeight: 'bold',
                textAlign: 'center',
                mb: 1,
              }}
            >
              Forgot Password
            </Typography>
            
            <Typography
              variant="h6"
              sx={{
                textAlign: 'center',
                opacity: 0.9,
                mb: 2,
              }}
            >
              Video Evaluation Platform
            </Typography>
          </Paper>

          <Paper
            elevation={4}
            sx={{
              p: 4,
              borderRadius: 2,
            }}
          >
            {!emailSent ? (
              <>
                <Typography
                  variant="h5"
                  component="h2"
                  gutterBottom
                  sx={{
                    fontWeight: 'bold',
                    color: 'primary.main',
                    textAlign: 'center',
                    mb: 3,
                  }}
                >
                  Reset Your Password
                </Typography>

                <Typography
                  variant="body1"
                  sx={{
                    textAlign: 'center',
                    color: 'text.secondary',
                    mb: 3,
                  }}
                >
                  Enter your email address and we&apos;ll send you a link to reset your password.
                </Typography>

                <Box component="form" onSubmit={handleSubmit(onSubmit)}>
                  <TextField
                    {...register('email')}
                    label="Email Address"
                    type="email"
                    fullWidth
                    margin="normal"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                    disabled={loading}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <EmailIcon color="action" />
                        </InputAdornment>
                      ),
                    }}
                    autoFocus
                  />

                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Button
                      type="submit"
                      fullWidth
                      variant="contained"
                      size="large"
                      disabled={loading}
                      startIcon={
                        loading ? (
                          <CircularProgress size={20} color="inherit" />
                        ) : (
                          <SendIcon />
                        )
                      }
                      sx={{
                        mt: 3,
                        mb: 2,
                        py: 1.5,
                        fontSize: '1.1rem',
                        fontWeight: 'bold',
                      }}
                    >
                      {loading ? 'Sending Email...' : 'Send Reset Email'}
                    </Button>
                  </motion.div>
                </Box>
              </>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              >
                <Box sx={{ textAlign: 'center' }}>
                  <CheckCircleIcon
                    sx={{
                      fontSize: 80,
                      color: 'success.main',
                      mb: 2,
                    }}
                  />
                  
                  <Typography
                    variant="h5"
                    component="h2"
                    gutterBottom
                    sx={{
                      fontWeight: 'bold',
                      color: 'primary.main',
                      mb: 2,
                    }}
                  >
                    Email Sent Successfully!
                  </Typography>

                  <Typography
                    variant="body1"
                    sx={{
                      color: 'text.secondary',
                      mb: 3,
                    }}
                  >
                    We&apos;ve sent a password reset link to:
                  </Typography>

                  <Typography
                    variant="body1"
                    sx={{
                      fontWeight: 'bold',
                      color: 'primary.main',
                      mb: 3,
                    }}
                  >
                    {emailValue}
                  </Typography>

                  <Typography
                    variant="body2"
                    sx={{
                      color: 'text.secondary',
                      mb: 3,
                    }}
                  >
                    Please check your email and click the link to reset your password. 
                    The link will expire in 1 hour for security reasons.
                  </Typography>

                  <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Button
                      variant="outlined"
                      onClick={handleResendEmail}
                      startIcon={<SendIcon />}
                      sx={{ minWidth: 120 }}
                    >
                      Resend Email
                    </Button>
                  </Box>
                </Box>
              </motion.div>
            )}

            {/* Back to Login Link */}
            <Box sx={{ textAlign: 'center', mt: 3 }}>
              <Link
                component="button"
                type="button"
                onClick={handleBackToLogin}
                sx={{
                  color: 'primary.main',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  '&:hover': {
                    textDecoration: 'underline',
                  },
                }}
              >
                <ArrowBackIcon fontSize="small" />
                Back to Login
              </Link>
            </Box>
          </Paper>
        </motion.div>
      </Box>
    </Container>
  );
};

export default ForgotPasswordScreen;
import * as yup from 'yup';
import { motion } from 'framer-motion';
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { yupResolver } from '@hookform/resolvers/yup';
import { useSnackbar } from 'notistack';
import { useForm } from 'react-hook-form';

import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import LockIcon from '@mui/icons-material/Lock';
import SaveIcon from '@mui/icons-material/Save';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from '@mui/material';

import { authAPI } from '../../config/api';

const schema = yup.object({
  password: yup.string().required('Password is required').min(6, 'Password must be at least 6 characters'),
  confirmPassword: yup.string()
    .required('Please confirm your password')
    .oneOf([yup.ref('password')], 'Passwords must match'),
});

const ResetPasswordScreen = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [tokenError, setTokenError] = useState(false);

  const resetToken = searchParams.get('token');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  });

  useEffect(() => {
    if (!resetToken || resetToken.length !== 64) {
      setTokenError(true);
      enqueueSnackbar('Invalid or missing reset token', { variant: 'error' });
    }
  }, [resetToken, enqueueSnackbar]);

  const onSubmit = async (data) => {
    if (!resetToken) {
      enqueueSnackbar('Reset token is missing', { variant: 'error' });
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.resetPassword(resetToken, data.password);
      
      if (response.data.success) {
        // Store the new authentication data
        const { token, user } = response.data.data;
        localStorage.setItem('authToken', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        setResetSuccess(true);
        enqueueSnackbar('Password reset successfully! Redirecting to dashboard...', { variant: 'success' });
        
        // Redirect to dashboard after a short delay
        setTimeout(() => {
          navigate('/agent/dashboard');
        }, 2000);
      } else {
        enqueueSnackbar(response.data.message || 'Failed to reset password', { variant: 'error' });
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to reset password. Please try again.';
      enqueueSnackbar(message, { variant: 'error' });
      
      // If token is invalid or expired, show token error
      if (error.response?.status === 400) {
        setTokenError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    navigate('/agent/login');
  };

  const handleRequestNewReset = () => {
    navigate('/agent/forgot-password');
  };

  if (tokenError) {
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
              elevation={4}
              sx={{
                p: 4,
                borderRadius: 2,
                textAlign: 'center',
              }}
            >
              <ErrorIcon
                sx={{
                  fontSize: 80,
                  color: 'error.main',
                  mb: 2,
                }}
              />
              
              <Typography
                variant="h5"
                component="h2"
                gutterBottom
                sx={{
                  fontWeight: 'bold',
                  color: 'error.main',
                  mb: 2,
                }}
              >
                Invalid Reset Link
              </Typography>

              <Typography
                variant="body1"
                sx={{
                  color: 'text.secondary',
                  mb: 3,
                }}
              >
                This password reset link is invalid or has expired. Please request a new one.
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  onClick={handleRequestNewReset}
                  sx={{ minWidth: 160 }}
                >
                  Request New Reset
                </Button>
                
                <Button
                  variant="outlined"
                  onClick={handleBackToLogin}
                  sx={{ minWidth: 120 }}
                >
                  Back to Login
                </Button>
              </Box>
            </Paper>
          </motion.div>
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
              Reset Password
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
            {!resetSuccess ? (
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
                  Create New Password
                </Typography>

                <Alert 
                  severity="info" 
                  sx={{ mb: 3 }}
                >
                  Please choose a strong password with at least 6 characters.
                </Alert>

                <Box component="form" onSubmit={handleSubmit(onSubmit)}>
                  <TextField
                    {...register('password')}
                    label="New Password"
                    type={showPassword ? 'text' : 'password'}
                    fullWidth
                    margin="normal"
                    error={!!errors.password}
                    helperText={errors.password?.message}
                    disabled={loading}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockIcon color="action" />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            onClick={() => setShowPassword(!showPassword)}
                            edge="end"
                          >
                            {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                    autoFocus
                  />

                  <TextField
                    {...register('confirmPassword')}
                    label="Confirm New Password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    fullWidth
                    margin="normal"
                    error={!!errors.confirmPassword}
                    helperText={errors.confirmPassword?.message}
                    disabled={loading}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockIcon color="action" />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            edge="end"
                          >
                            {showConfirmPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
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
                          <SaveIcon />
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
                      {loading ? 'Updating Password...' : 'Update Password'}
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
                    Password Reset Successful!
                  </Typography>

                  <Typography
                    variant="body1"
                    sx={{
                      color: 'text.secondary',
                      mb: 3,
                    }}
                  >
                    Your password has been successfully updated. You are now logged in and will be redirected to your dashboard shortly.
                  </Typography>

                  <CircularProgress sx={{ color: 'primary.main' }} />
                </Box>
              </motion.div>
            )}
          </Paper>
        </motion.div>
      </Box>
    </Container>
  );
};

export default ResetPasswordScreen;
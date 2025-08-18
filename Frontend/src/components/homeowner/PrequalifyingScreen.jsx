import React, { useState } from 'react';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import {
  Box,
  Step,
  Paper,
  Radio,
  Button,
  Stepper,
  Container,
  FormLabel,
  StepLabel,
  TextField,
  RadioGroup,
  Typography,
  FormControl,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';

// Sample prequalifying questions
const questions = [
  {
    id: 1,
    question: 'Are you a homeowner?',
    type: 'yes_no',
    required: true,
  },
  {
    id: 2,
    question: 'What type of property do you own?',
    type: 'multiple_choice',
    options: ['Single Family Home', 'Townhouse', 'Condo', 'Other'],
    required: true,
  },
  {
    id: 3,
    question: 'What brings you to our evaluation today?',
    type: 'short_answer',
    required: false,
  },
];

const PrequalifyingScreen = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);

  const handleAnswer = (questionId, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const getButtonText = () => {
    const isLastQuestion = currentQuestion === questions.length - 1;
    return isLastQuestion ? 'Continue to Waiting Room' : 'Next';
  };

  const handleNext = () => {
    const current = questions[currentQuestion];
    if (current.required && !answers[current.id]) {
      enqueueSnackbar('Please answer this question to continue.', { variant: 'warning' });
      return;
    }

    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // Get homeowner data from localStorage
      const homeownerData = JSON.parse(localStorage.getItem('homeownerData') || '{}');
      
      // Prepare answers for API
      const prequalifyingAnswers = questions.map(q => ({
        question: q.question,
        answer: answers[q.id] || '',
        type: q.type,
      }));

      // Store complete data
      const completeData = {
        ...homeownerData,
        prequalifyingAnswers,
      };
      
      localStorage.setItem('completeHomeownerData', JSON.stringify(completeData));
      
      // Navigate to waiting room
      navigate('/homeowner/waiting');
    } catch (error) {
      enqueueSnackbar('An error occurred. Please try again.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const currentQ = questions[currentQuestion];

  const renderQuestion = () => {
    switch (currentQ.type) {
      case 'yes_no':
        return (
          <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ mb: 2, fontSize: '1.1rem' }}>
              {currentQ.question}
              {currentQ.required && <span style={{ color: 'red' }}> *</span>}
            </FormLabel>
            <RadioGroup
              value={answers[currentQ.id] || ''}
              onChange={(e) => handleAnswer(currentQ.id, e.target.value)}
            >
              <FormControlLabel value="Yes" control={<Radio />} label="Yes" />
              <FormControlLabel value="No" control={<Radio />} label="No" />
            </RadioGroup>
          </FormControl>
        );

      case 'multiple_choice':
        return (
          <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ mb: 2, fontSize: '1.1rem' }}>
              {currentQ.question}
              {currentQ.required && <span style={{ color: 'red' }}> *</span>}
            </FormLabel>
            <RadioGroup
              value={answers[currentQ.id] || ''}
              onChange={(e) => handleAnswer(currentQ.id, e.target.value)}
            >
              {currentQ.options.map((option) => (
                <FormControlLabel
                  key={option}
                  value={option}
                  control={<Radio />}
                  label={option}
                />
              ))}
            </RadioGroup>
          </FormControl>
        );

      case 'short_answer':
        return (
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              {currentQ.question}
              {currentQ.required && <span style={{ color: 'red' }}> *</span>}
            </Typography>
            <TextField
              multiline
              rows={4}
              fullWidth
              placeholder="Please share your thoughts..."
              value={answers[currentQ.id] || ''}
              onChange={(e) => handleAnswer(currentQ.id, e.target.value)}
            />
          </Box>
        );

      default:
        return null;
    }
  };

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
            elevation={4}
            sx={{
              p: 4,
              borderRadius: 2,
            }}
          >
            <Typography
              variant="h4"
              component="h1"
              gutterBottom
              sx={{
                fontWeight: 'bold',
                color: 'primary.main',
                textAlign: 'center',
                mb: 1,
              }}
            >
              Quick Questions
            </Typography>

            <Typography
              variant="body1"
              sx={{
                textAlign: 'center',
                color: 'text.secondary',
                mb: 4,
              }}
            >
              Please answer a few quick questions before entering the waiting room.
            </Typography>

            {/* Progress Stepper */}
            <Stepper activeStep={currentQuestion} sx={{ mb: 4 }}>
              {questions.map((_, index) => (
                <Step key={index}>
                  <StepLabel>Question {index + 1}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {/* Question Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion}
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                transition={{ duration: 0.3 }}
              >
                <Box sx={{ minHeight: 200, mb: 4 }}>
                  {renderQuestion()}
                </Box>
              </motion.div>
            </AnimatePresence>

            {/* Navigation Buttons */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Button
                onClick={handleBack}
                disabled={currentQuestion === 0}
                startIcon={<ArrowBackIcon />}
                sx={{ visibility: currentQuestion === 0 ? 'hidden' : 'visible' }}
              >
                Back
              </Button>

              <Typography variant="body2" color="text.secondary">
                {currentQuestion + 1} of {questions.length}
              </Typography>

              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Button
                  onClick={handleNext}
                  variant="contained"
                  size="large"
                  disabled={loading}
                  endIcon={
                    loading ? (
                      <CircularProgress size={20} color="inherit" />
                    ) : (
                      <ArrowForwardIcon />
                    )
                  }
                  sx={{
                    px: 3,
                    fontWeight: 'bold',
                  }}
                >
                  {loading 
                    ? 'Processing...' 
                    : getButtonText()}
                </Button>
              </motion.div>
            </Box>
          </Paper>
        </motion.div>
      </Box>
    </Container>
  );
};

export default PrequalifyingScreen;
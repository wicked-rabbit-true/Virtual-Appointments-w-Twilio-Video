import React, { useState, useEffect, useCallback } from 'react';

import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';

import {
  Box,
  Chip,
  Paper,
  Table,
  AppBar,
  Toolbar,
  Container,
  TableRow,
  TableCell,
  TableHead,
  TableBody,
  Typography,
  IconButton,
  Accordion,
  TableContainer,
  TablePagination,
  CircularProgress,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import NoteIcon from '@mui/icons-material/Note';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import { evaluationAPI } from '../../config/api';

const EvaluationHistory = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const response = await evaluationAPI.getHistory({
        page: page + 1,
        limit: rowsPerPage,
      });

      const { evaluations: evaluationsList, pagination } = response.data.data;
      setEvaluations(evaluationsList);
      setTotalCount(pagination.total);
    } catch (error) {
      console.error('Error fetching history:', error);
      enqueueSnackbar('Failed to load evaluation history', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, enqueueSnackbar]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getOutcomeColor = (outcome) => {
    switch (outcome) {
      case 'book_install':
        return 'success';
      case 'follow_up_later':
        return 'info';
      case 'not_a_fit':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getOutcomeLabel = (outcome) => {
    switch (outcome) {
      case 'book_install':
        return 'Book Install';
      case 'follow_up_later':
        return 'Follow Up Later';
      case 'not_a_fit':
        return 'Not a Fit';
      default:
        return outcome;
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const renderContent = () => {
    if (loading) {
      return (
        <Box sx={{ p: 6, textAlign: 'center' }}>
          <CircularProgress size={50} />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Loading evaluation history...
          </Typography>
        </Box>
      );
    }

    if (evaluations.length === 0) {
      return (
        <Box sx={{ p: 6, textAlign: 'center', color: 'text.secondary' }}>
          <NoteIcon sx={{ fontSize: 64, mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            No evaluations found
          </Typography>
          <Typography variant="body2">
            Your completed evaluations will appear here.
          </Typography>
        </Box>
      );
    }

    return (
      <>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Homeowner</strong></TableCell>
                <TableCell><strong>Date</strong></TableCell>
                <TableCell><strong>Duration</strong></TableCell>
                <TableCell><strong>Outcome</strong></TableCell>
                <TableCell><strong>Tag</strong></TableCell>
                <TableCell><strong>Notes</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {evaluations.map((evaluation, index) => (
                <motion.tr
                  key={evaluation._id}
                  component={TableRow}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                  hover
                >
                  <TableCell>
                    <Box>
                      <Typography variant="body1" sx={{ fontWeight: 'bold' }}>
                        {evaluation.homeowner?.name || 'Unknown'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {evaluation.homeowner?.email || 'No email'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {evaluation.homeowner?.city || 'No city'}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {format(new Date(evaluation.startTime), 'MMM dd, yyyy')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {format(new Date(evaluation.startTime), 'h:mm a')}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {formatDuration(evaluation.duration)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={getOutcomeLabel(evaluation.outcome)}
                      color={getOutcomeColor(evaluation.outcome)}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    {evaluation.outcomeTag && (
                      <Chip
                        label={evaluation.outcomeTag}
                        size="small"
                        variant="filled"
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {evaluation.agentNotes ? (
                      <Accordion sx={{ boxShadow: 'none' }}>
                        <AccordionSummary
                          expandIcon={<ExpandMoreIcon />}
                          sx={{
                            minHeight: 'auto',
                            padding: 0,
                            '& .MuiAccordionSummary-content': {
                              margin: '4px 0',
                            }
                          }}
                        >
                          <Typography variant="body2" color="primary">
                            View Notes
                          </Typography>
                        </AccordionSummary>
                        <AccordionDetails sx={{ padding: '8px 0 0 0' }}>
                          <Typography variant="body2" color="text.secondary">
                            {evaluation.agentNotes}
                          </Typography>
                        </AccordionDetails>
                      </Accordion>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No notes
                      </Typography>
                    )}
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={totalCount}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'grey.50' }}>
      {/* App Bar */}
      <AppBar position="static" elevation={2}>
        <Toolbar>
          <IconButton
            color="inherit"
            onClick={() => navigate('/agent/dashboard')}
            sx={{ mr: 2 }}
          >
            <ArrowBackIcon />
          </IconButton>
          
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            Evaluation History
          </Typography>
          
          <Chip
            label={`${totalCount} total evaluations`}
            color="secondary"
            variant="outlined"
          />
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Typography variant="h4" sx={{ fontWeight: 'bold', color: 'primary.main', mb: 3 }}>
            Your Evaluation History
          </Typography>
        </motion.div>

        {/* History Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
                    <Paper elevation={3} sx={{ borderRadius: 2 }}>
            {renderContent()}
          </Paper>
        </motion.div>
      </Container>
    </Box>
  );
};

export default EvaluationHistory;
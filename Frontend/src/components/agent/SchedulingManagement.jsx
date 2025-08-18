import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect, useCallback } from 'react';

import EditIcon from '@mui/icons-material/Edit';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import CancelIcon from '@mui/icons-material/Cancel';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import {
  Box,
  Chip,
  Paper,
  Table,
  Button,
  AppBar,
  Dialog,
  Select,
  Toolbar,
  TableRow,
  MenuItem,
  Container,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  IconButton,
  InputLabel,
  DialogTitle,
  FormControl,
  DialogContent,

  DialogActions,
  TableContainer,
  TablePagination,
  CircularProgress,
} from '@mui/material';

import { schedulingAPI } from '../../config/api';

const SchedulingManagement = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalRequests, setTotalRequests] = useState(0);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [updateDialog, setUpdateDialog] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page: page + 1,
        limit: rowsPerPage,
      };
      
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }

      const response = await schedulingAPI.getRequests(params);
      const { schedulingRequests, pagination } = response.data.data;
      
      setRequests(schedulingRequests);
      setTotalRequests(pagination.total);
    } catch (error) {
      console.error('Error fetching scheduling requests:', error);
      enqueueSnackbar('Failed to load scheduling requests', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, statusFilter, enqueueSnackbar]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleUpdateStatus = async (requestId, newStatus) => {
    try {
      await schedulingAPI.updateRequest(requestId, { status: newStatus });
      enqueueSnackbar(`Status updated to ${newStatus}`, { variant: 'success' });
      fetchRequests();
    } catch (error) {
      console.error('Error updating status:', error);
      enqueueSnackbar('Failed to update status', { variant: 'error' });
    }
  };

  const handleEdit = (request) => {
    setSelectedRequest(request);
    setUpdateDialog(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'warning';
      case 'confirmed': return 'success';
      case 'completed': return 'info';
      case 'cancelled': return 'error';
      default: return 'default';
    }
  };

  const formatDate = (dateString) => format(new Date(dateString), 'MMM dd, yyyy');

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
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
            Scheduling Management
          </Typography>
          
          <FormControl size="small" sx={{ minWidth: 120, mr: 2 }}>
            <InputLabel sx={{ color: 'white' }}>Status</InputLabel>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ color: 'white', '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.3)' } }}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="confirmed">Confirmed</MenuItem>
              <MenuItem value="completed">Completed</MenuItem>
              <MenuItem value="cancelled">Cancelled</MenuItem>
            </Select>
          </FormControl>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Paper elevation={3} sx={{ borderRadius: 2 }}>
            {loading ? (
              <Box sx={{ p: 6, textAlign: 'center' }}>
                <CircularProgress size={50} />
                <Typography variant="h6" sx={{ mt: 2 }}>
                  Loading scheduling requests...
                </Typography>
              </Box>
            ) : (
              <>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Name</TableCell>
                        <TableCell>Contact</TableCell>
                        <TableCell>Preferred Date</TableCell>
                        <TableCell>Preferred Time</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell>Created</TableCell>
                        <TableCell>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {requests.map((request) => (
                        <motion.tr
                          key={request._id}
                          component={TableRow}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.3 }}
                          sx={{ '&:hover': { backgroundColor: 'action.hover' } }}
                        >
                          <TableCell>
                            <Typography variant="body1" sx={{ fontWeight: 'bold' }}>
                              {request.name}
                            </Typography>
                            {request.notes && (
                              <Typography variant="caption" color="text.secondary">
                                Note: {request.notes}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <EmailIcon sx={{ fontSize: 16 }} />
                                <Typography variant="body2">{request.email}</Typography>
                              </Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PhoneIcon sx={{ fontSize: 16 }} />
                                <Typography variant="body2">{request.phone}</Typography>
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>{formatDate(request.preferredDate)}</TableCell>
                          <TableCell>{request.preferredTime}</TableCell>
                          <TableCell>
                            <Chip
                              label={request.status}
                              color={getStatusColor(request.status)}
                              size="small"
                              sx={{ textTransform: 'capitalize' }}
                            />
                          </TableCell>
                          <TableCell>{formatDate(request.createdAt)}</TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <IconButton
                                size="small"
                                onClick={() => handleEdit(request)}
                                color="primary"
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                              {request.status === 'pending' && (
                                <>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleUpdateStatus(request._id, 'confirmed')}
                                    color="success"
                                  >
                                    <CheckCircleIcon fontSize="small" />
                                  </IconButton>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleUpdateStatus(request._id, 'cancelled')}
                                    color="error"
                                  >
                                    <CancelIcon fontSize="small" />
                                  </IconButton>
                                </>
                              )}
                            </Box>
                          </TableCell>
                        </motion.tr>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                
                <TablePagination
                  component="div"
                  count={totalRequests}
                  page={page}
                  onPageChange={handleChangePage}
                  rowsPerPage={rowsPerPage}
                  onRowsPerPageChange={handleChangeRowsPerPage}
                  rowsPerPageOptions={[5, 10, 25]}
                />
              </>
            )}
          </Paper>
        </motion.div>
      </Container>

      {/* Update Dialog */}
      <Dialog open={updateDialog} onClose={() => setUpdateDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Update Scheduling Request</DialogTitle>
        <DialogContent>
          {selectedRequest && (
            <Box sx={{ pt: 1 }}>
              <Typography variant="h6">{selectedRequest.name}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {selectedRequest.email} • {selectedRequest.phone}
              </Typography>
              <Typography variant="body1" sx={{ mb: 2 }}>
                Preferred: {formatDate(selectedRequest.preferredDate)} at {selectedRequest.preferredTime}
              </Typography>
              {selectedRequest.notes && (
                <Typography variant="body2" sx={{ mb: 2 }}>
                  <strong>Notes:</strong> {selectedRequest.notes}
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUpdateDialog(false)}>Close</Button>
          {selectedRequest?.status === 'pending' && (
            <>
              <Button
                onClick={() => {
                  handleUpdateStatus(selectedRequest._id, 'confirmed');
                  setUpdateDialog(false);
                }}
                color="success"
                variant="contained"
              >
                Confirm
              </Button>
              <Button
                onClick={() => {
                  handleUpdateStatus(selectedRequest._id, 'cancelled');
                  setUpdateDialog(false);
                }}
                color="error"
                variant="outlined"
              >
                Cancel
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SchedulingManagement;
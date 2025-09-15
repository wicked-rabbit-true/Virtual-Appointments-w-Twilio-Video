import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://tap2connection.com/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    console.log(token);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      window.location.href = '/agent/login';
    }
    return Promise.reject(error);
  }
);

// API endpoints
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getCurrentUser: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, password) => api.post('/auth/reset-password', { token, password }),
};

export const homeownerAPI = {
  joinQueue: (data) => api.post('/homeowner/join-queue', data),
  getQueueStatus: (sessionId) => api.get(`/homeowner/${sessionId}/status`),
  getVideoToken: (sessionId) => api.get(`/homeowner/${sessionId}/video-token`),
  updateProfile: (sessionId, data) => api.put(`/homeowner/${sessionId}/profile`, data),
};

export const evaluationAPI = {
  getQueue: () => api.get('/evaluation/queue'),
  joinEvaluation: (homeownerId) => api.post(`/evaluation/join/${homeownerId}`),
  endEvaluation: (evaluationId, data) => api.put(`/evaluation/${evaluationId}/end`, data),
  getHistory: (params) => api.get('/evaluation/history', { params }),
};

export const schedulingAPI = {
  createRequest: (data) => api.post('/scheduling/request', data),
  getRequests: (params) => api.get('/scheduling', { params }),
  getRequest: (schedulingId) => api.get(`/scheduling/${schedulingId}`),
  updateRequest: (schedulingId, data) => api.put(`/scheduling/${schedulingId}`, data),
  deleteRequest: (schedulingId) => api.delete(`/scheduling/${schedulingId}`),
};

export default api;
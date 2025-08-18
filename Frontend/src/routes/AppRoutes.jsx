import React from 'react';
import PropTypes from 'prop-types';
import { Routes, Route, Navigate } from 'react-router-dom';

// Homeowner Components
import WelcomeScreen from '../components/homeowner/WelcomeScreen';
import NameInputScreen from '../components/homeowner/NameInputScreen';
import PrequalifyingScreen from '../components/homeowner/PrequalifyingScreen';
import WaitingRoom from '../components/homeowner/WaitingRoom';
import VideoCallScreen from '../components/homeowner/VideoCallScreen';
import PostEvaluationScreen from '../components/homeowner/PostEvaluationScreen';

// Agent Components
import LoginScreen from '../components/agent/LoginScreen';
import RegisterScreen from '../components/agent/RegisterScreen';
import Dashboard from '../components/agent/Dashboard';
import VideoEvaluationScreen from '../components/agent/VideoEvaluationScreen';
import EvaluationHistory from '../components/agent/EvaluationHistory';
import SchedulingManagement from '../components/agent/SchedulingManagement';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('authToken');
  return token ? children : <Navigate to="/agent/login" replace />;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
};

const AppRoutes = () => (
  <Routes>
      {/* Default redirect */}
      <Route path="/" element={<Navigate to="/homeowner" replace />} />
      
      {/* Homeowner Routes */}
      <Route path="/homeowner" element={<WelcomeScreen />} />
      <Route path="/homeowner/info" element={<NameInputScreen />} />
      <Route path="/homeowner/prequalifying" element={<PrequalifyingScreen />} />
      <Route path="/homeowner/waiting" element={<WaitingRoom />} />
      <Route path="/homeowner/video" element={<VideoCallScreen />} />
      <Route path="/homeowner/post-evaluation" element={<PostEvaluationScreen />} />
      
      {/* Agent Routes */}
      <Route path="/agent/login" element={<LoginScreen />} />
      <Route path="/agent/register" element={<RegisterScreen />} />
      <Route 
        path="/agent/dashboard" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/agent/video" 
        element={
          <ProtectedRoute>
            <VideoEvaluationScreen />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/agent/history" 
        element={
          <ProtectedRoute>
            <EvaluationHistory />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/agent/scheduling" 
        element={
          <ProtectedRoute>
            <SchedulingManagement />
          </ProtectedRoute>
        } 
      />
      
      {/* Catch all route */}
      <Route path="*" element={<Navigate to="/homeowner" replace />} />
  </Routes>
);

export default AppRoutes;
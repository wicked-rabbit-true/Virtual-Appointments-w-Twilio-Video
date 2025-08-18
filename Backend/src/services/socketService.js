// Socket.IO service for real-time communication
class SocketService {
  constructor(io) {
    this.io = io;
  }

  // Emit to specific homeowner room
  emitToHomeowner(sessionId, event, data) {
    this.io.to(`homeowner_${sessionId}`).emit(event, data);
  }

  // Emit to all agents in dashboard
  emitToAgentDashboard(event, data) {
    this.io.to('agent_dashboard').emit(event, data);
  }

  // Emit to specific agent
  emitToAgent(agentId, event, data) {
    this.io.to(`agent_${agentId}`).emit(event, data);
  }

  // Notify queue update
  notifyQueueUpdate(data) {
    this.emitToAgentDashboard('queue_updated', data);
  }

  // Notify call start
  notifyCallStarted(sessionId, callData) {
    this.emitToHomeowner(sessionId, 'call_started', callData);
  }

  // Notify evaluation completion
  notifyEvaluationCompleted(sessionId, outcomeData) {
    this.emitToHomeowner(sessionId, 'evaluation_completed', outcomeData);
  }

  // Notify agent about new scheduling request
  notifyNewSchedulingRequest(schedulingData) {
    this.emitToAgentDashboard('new_scheduling_request', schedulingData);
  }

  // Notify scheduling status update
  notifySchedulingUpdate(schedulingId, updateData) {
    this.emitToAgentDashboard('scheduling_updated', {
      schedulingId,
      ...updateData
    });
  }

  // Handle homeowner disconnection
  handleHomeownerDisconnect(sessionId) {
    console.log(`Homeowner ${sessionId} disconnected`);
    // Update homeowner status if needed
    this.notifyQueueUpdate({
      type: 'homeowner_disconnected',
      sessionId
    });
  }

  // Handle agent disconnection
  handleAgentDisconnect(agentId) {
    console.log(`Agent ${agentId} disconnected`);
    // Handle any cleanup if agent was in active evaluation
  }
}

module.exports = SocketService;
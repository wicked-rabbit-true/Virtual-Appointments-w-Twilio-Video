const nodemailer = require('nodemailer');

// Create transporter based on environment
const createTransporter = () => {
  if (process.env.SENDGRID_API_KEY) {
    // Use SendGrid
    return nodemailer.createTransport({
      service: 'SendGrid',
      auth: {
        user: 'apikey',
        pass: process.env.SENDGRID_API_KEY
      }
    });
  } else {
    // Use console output for development
    return nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true
    });
  }
};

const transporter = createTransporter();

// Send scheduling request notification to agents
const sendSchedulingNotification = async (schedulingRequest) => {
  const mailOptions = {
    from: process.env.SENDGRID_FROM_EMAIL || 'noreply@example.com',
    to: process.env.AGENT_NOTIFICATION_EMAIL || 'agents@example.com',
    subject: 'New Evaluation Scheduling Request',
    html: `
      <h2>New Evaluation Scheduling Request</h2>
      <p><strong>Name:</strong> ${schedulingRequest.name}</p>
      <p><strong>Email:</strong> ${schedulingRequest.email}</p>
      <p><strong>Phone:</strong> ${schedulingRequest.phone}</p>
      <p><strong>Preferred Date:</strong> ${schedulingRequest.preferredDate.toDateString()}</p>
      <p><strong>Preferred Time:</strong> ${schedulingRequest.preferredTime}</p>
      ${schedulingRequest.notes ? `<p><strong>Notes:</strong> ${schedulingRequest.notes}</p>` : ''}
      <p><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
      
      <p>Please log in to the agent dashboard to manage this request.</p>
    `
  };

  try {
    if (process.env.NODE_ENV === 'development') {
      console.log('📧 Email would be sent:', mailOptions);
      return { success: true, messageId: 'dev-mode' };
    }
    
    const info = await transporter.sendMail(mailOptions);
    console.log('📧 Scheduling notification sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Error sending scheduling notification:', error);
    throw error;
  }
};

// Send evaluation completion notification
const sendEvaluationCompletionNotification = async (evaluation, homeowner, outcome) => {
  const mailOptions = {
    from: process.env.SENDGRID_FROM_EMAIL || 'noreply@example.com',
    to: homeowner.email,
    subject: 'Thank you for your evaluation session',
    html: `
      <h2>Thank you for participating in our evaluation!</h2>
      <p>Hi ${homeowner.name},</p>
      
      <p>Thank you for taking the time to participate in our evaluation session. 
      We appreciate your interest and the information you provided.</p>
      
      ${outcome === 'book_install' ? `
        <p><strong>Next Steps:</strong> We're excited to move forward with you! 
        You should have received information about booking your installation.</p>
      ` : outcome === 'follow_up_later' ? `
        <p><strong>Next Steps:</strong> We'll be in touch soon with more information 
        about how we can help you.</p>
      ` : `
        <p>While this particular opportunity may not be the right fit at this time, 
        we encourage you to stay in touch for future opportunities.</p>
      `}
      
      <p>If you have any questions, please don't hesitate to reach out to us.</p>
      
      <p>Best regards,<br>The Evaluation Team</p>
    `
  };

  try {
    if (process.env.NODE_ENV === 'development') {
      console.log('📧 Evaluation completion email would be sent:', mailOptions);
      return { success: true, messageId: 'dev-mode' };
    }
    
    const info = await transporter.sendMail(mailOptions);
    console.log('📧 Evaluation completion notification sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Error sending evaluation completion notification:', error);
    throw error;
  }
};

module.exports = {
  sendSchedulingNotification,
  sendEvaluationCompletionNotification
};
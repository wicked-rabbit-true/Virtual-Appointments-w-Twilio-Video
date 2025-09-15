const sgMail = require('@sendgrid/mail');

// Configure SendGrid
const initializeSendGrid = () => {
  
  if (!process.env.SENDGRID_API_KEY) {
    throw new Error('SENDGRID_API_KEY environment variable is required');
  }

  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
};

const sendPasswordResetEmail = async (to, resetToken, userName) => {
  try {
    initializeSendGrid();

    // Create reset URL
    const resetUrl = `${process.env.FRONTEND_URL || 'https://tap2connection.com'}/agent/reset-password?token=${resetToken}`;

    const msg = {
      from: process.env.SENDGRID_FROM_EMAIL, // Must be a verified sender
      to: to,
      subject: 'Password Reset Request - Video Evaluation Platform',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .container {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              padding: 30px;
              border-radius: 10px;
              color: white;
              text-align: center;
              margin-bottom: 20px;
            }
            .content {
              background: #f9f9f9;
              padding: 30px;
              border-radius: 10px;
              border: 1px solid #ddd;
            }
            .button {
              display: inline-block;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 12px 30px;
              text-decoration: none;
              border-radius: 5px;
              font-weight: bold;
              margin: 20px 0;
            }
            .button:hover {
              opacity: 0.9;
            }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #eee;
              font-size: 14px;
              color: #666;
              text-align: center;
            }
            .warning {
              background: #fff3cd;
              border: 1px solid #ffeaa7;
              color: #856404;
              padding: 15px;
              border-radius: 5px;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>🔒 Password Reset Request</h1>
            <p>Video Evaluation Platform</p>
          </div>
          
          <div class="content">
            <h2>Hello ${userName},</h2>
            
            <p>We received a request to reset your password for your Video Evaluation Platform account.</p>
            
            <p>Click the button below to reset your password:</p>
            
            <div style="text-align: center;">
              <a href="${resetUrl}" class="button">Reset My Password</a>
            </div>
            
            <div class="warning">
              <strong>⚠️ Important:</strong> This link will expire in <strong>1 hour</strong> for security reasons.
            </div>
            
            <p>If you didn't request this password reset, please ignore this email. Your password will remain unchanged.</p>
            
            <p>For security reasons, if you're unable to click the button above, you can copy and paste the following link into your browser:</p>
            
            <p style="background: #f5f5f5; padding: 10px; border-radius: 5px; word-break: break-all; font-family: monospace; font-size: 12px;">
              ${resetUrl}
            </p>
          </div>
          
          <div class="footer">
            <p>This email was sent from the Video Evaluation Platform.<br/>
            If you have any questions, please contact our support team.</p>
            <p style="font-size: 12px; color: #999;">
              This is an automated email. Please do not reply to this message.
            </p>
          </div>
        </body>
        </html>
      `,
      text: `
        Hello ${userName},

        We received a request to reset your password for your Video Evaluation Platform account.

        Please click the following link to reset your password:
        ${resetUrl}

        This link will expire in 1 hour for security reasons.

        If you didn't request this password reset, please ignore this email. Your password will remain unchanged.

        Best regards,
        Video Evaluation Platform Team
      `
    };

    const result = await sgMail.send(msg);
    console.log('Password reset email sent successfully:', result[0].statusCode);

    return { success: true, statusCode: result[0].statusCode };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      command: error.command,
      response: error.response,
      responseCode: error.responseCode
    });
    throw new Error(`Failed to send password reset email: ${error.message}`);
  }
};

module.exports = {
  sendPasswordResetEmail
};

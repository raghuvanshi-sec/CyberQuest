const nodemailer = require('nodemailer');

// Email transporter configuration
const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    secure: false,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

// Send verification email
async function sendVerificationEmail(email, token, username) {
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email.html?token=${token}`;
    
    const mailOptions = {
        from: process.env.EMAIL_FROM || 'CyberQuest <noreply@cyberquest.com>',
        to: email,
        subject: '🛡️ Verify your CyberQuest account',
        html: `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: 'Inter', Arial, sans-serif; background: #0a0e27; color: #e0e6ff; margin: 0; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: rgba(26, 31, 58, 0.9); border-radius: 16px; padding: 40px; border: 1px solid rgba(0, 255, 136, 0.2); }
                    .logo { text-align: center; font-size: 32px; margin-bottom: 20px; background: linear-gradient(135deg, #00ff88 0%, #00aaff 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
                    .button { display: inline-block; padding: 16px 32px; background: linear-gradient(135deg, #00ff88 0%, #00aaff 100%); color: #0a0e27; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
                    .footer { margin-top: 30px; text-align: center; color: #8b92b8; font-size: 12px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="logo">🛡️ CyberQuest</div>
                    <h2>Welcome, ${username}!</h2>
                    <p>Thanks for joining CyberQuest. To complete your registration, please verify your email address.</p>
                    <p style="text-align: center;">
                        <a href="${verificationUrl}" class="button">Verify Email Address</a>
                    </p>
                    <p>Or copy this link into your browser:</p>
                    <p style="word-break: break-all; color: #00aaff;">${verificationUrl}</p>
                    <p>This link will expire in 24 hours.</p>
                    <div class="footer">
                        <p>If you didn't create this account, please ignore this email.</p>
                        <p>© 2024 CyberQuest - Secure Your Digital Journey</p>
                    </div>
                </div>
            </body>
            </html>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        return { success: true };
    } catch (error) {
        console.error('Email sending error:', error);
        return { success: false, error: error.message };
    }
}

// Send welcome email
async function sendWelcomeEmail(email, username) {
    const mailOptions = {
        from: process.env.EMAIL_FROM || 'CyberQuest <noreply@cyberquest.com>',
        to: email,
        subject: '🎉 Welcome to CyberQuest!',
        html: `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: 'Inter', Arial, sans-serif; background: #0a0e27; color: #e0e6ff; margin: 0; padding: 20px; }
                    .container { max-width: 600px; margin: 0 auto; background: rgba(26, 31, 58, 0.9); border-radius: 16px; padding: 40px; border: 1px solid rgba(0, 255, 136, 0.2); }
                    .logo { text-align: center; font-size: 32px; margin-bottom: 20px; background: linear-gradient(135deg, #00ff88 0%, #00aaff 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="logo">🛡️ CyberQuest</div>
                    <h2>Welcome aboard, ${username}! 🎉</h2>
                    <p>Your email has been verified successfully. You're all set to start your cybersecurity journey!</p>
                    <p><strong>What's next?</strong></p>
                    <ul>
                        <li>Take your first quiz</li>
                        <li>Play interactive games</li>
                        <li>Earn badges and level up</li>
                        <li>Compete on the leaderboard</li>
                    </ul>
                    <p style="text-align: center; margin-top: 30px;">
                        <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard.html" style="display: inline-block; padding: 16px 32px; background: linear-gradient(135deg, #00ff88 0%, #00aaff 100%); color: #0a0e27; text-decoration: none; border-radius: 8px; font-weight: bold;">Go to Dashboard</a>
                    </p>
                </div>
            </body>
            </html>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        return { success: true };
    } catch (error) {
        console.error('Email sending error:', error);
        return { success: false, error: error.message };
    }
}

module.exports = {
    sendVerificationEmail,
    sendWelcomeEmail
};

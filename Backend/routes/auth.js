const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const { authenticateToken, userRateLimit } = require('../middleware/auth');
const { sendVerificationEmail } = require('../utils/email-service');

const router = express.Router();

// Helper to generate JWT token
const generateToken = (userId) => {
    return jwt.sign({ userId }, process.env.JWT_SECRET || 'your-secret-key', {
        expiresIn: '7d'
    });
};

// Validation rules
const registerValidation = [
    body('username')
        .isLength({ min: 3, max: 50 })
        .withMessage('Username must be 3-50 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
        .isEmail()
        .withMessage('Valid email required')
        .normalizeEmail(),
    body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
        .withMessage('Password must contain uppercase, lowercase, number, and special character'),
    body('confirmPassword')
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error('Password confirmation does not match');
            }
            return true;
        })
];

const loginValidation = [
    body('email')
        .isEmail()
        .withMessage('Valid email required')
        .normalizeEmail(),
    body('password')
        .notEmpty()
        .withMessage('Password required')
];

const resetPasswordValidation = [
    body('token')
        .notEmpty()
        .withMessage('Reset token required'),
    body('password')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
        .withMessage('Password must contain uppercase, lowercase, number, and special character'),
    body('confirmPassword')
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error('Password confirmation does not match');
            }
            return true;
        })
];

// POST /api/auth/register - User registration
router.post('/register', registerValidation, async (req, res) => {
    try {
        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { username, email, password } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({
            $or: [{ email }, { username }]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                error: 'Email or username already exists'
            });
        }

        // Hash password
        const saltRounds = 12;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Create new user
        const user = new User({
            username,
            email,
            passwordHash,
            level: 1,
            xp: 0
        });

        await user.save();

        // Create user progress
        const userProgress = new UserProgress({
            userId: user._id,
            quizzesCompleted: 0,
            gamesCompleted: 0,
            totalScore: 0,
            currentStreak: 0,
            longestStreak: 0
        });

        await userProgress.save();

        // Generate email verification token
        const verificationToken = crypto.randomBytes(32).toString('hex');
        user.emailVerificationToken = verificationToken;
        await user.save();

        // Send verification email (async, don't wait)
        sendVerificationEmail(user.email, verificationToken, user.username)
            .catch(err => console.error('Email sending failed:', err));

        // Generate token
        const token = generateToken(user._id);

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    level: user.level,
                    xp: user.xp
                },
                token
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to register user',
            details: error.message
        });
    }
});

// POST /api/auth/login - User login
router.post('/login', loginValidation, async (req, res) => {
    try {
        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { email, password } = req.body;

        // Get user from database
        const user = await User.findOne({ email }).select('+passwordHash');

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }

        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.passwordHash);
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials'
            });
        }

        // Update last login
        await user.updateLogin();

        // Get user progress
        const progress = await UserProgress.findOne({ userId: user._id });

        // Generate token
        const token = generateToken(user._id);

        res.json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    level: user.level,
                    xp: user.xp,
                    avatarUrl: user.avatarUrl,
                    isAdmin: user.isAdmin
                },
                progress: progress ? {
                    quizzesCompleted: progress.quizzesCompleted,
                    gamesCompleted: progress.gamesCompleted,
                    totalScore: progress.totalScore,
                    currentStreak: progress.currentStreak,
                    longestStreak: progress.longestStreak
                } : null,
                token
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            error: 'Login failed',
            details: error.message
        });
    }
});

// POST /api/auth/logout - User logout
router.post('/logout', authenticateToken, async (req, res) => {
    try {
        // Clear cookie
        res.clearCookie('token');

        res.json({
            success: true,
            message: 'Logout successful'
        });

    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({
            success: false,
            error: 'Logout failed'
        });
    }
});

// POST /api/auth/reset-password-request - Request password reset
router.post('/reset-password-request', userRateLimit(3, 15 * 60 * 1000), async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                error: 'Email required'
            });
        }

        // Check if user exists
        const userQuery = await query(
            'SELECT id, username FROM users WHERE email = $1',
            [email]
        );

        if (userQuery.rows.length === 0) {
            // Don't reveal if email exists or not
            return res.json({
                success: true,
                message: 'If an account with that email exists, a password reset link has been sent'
            });
        }

        const user = userQuery.rows[0];

        // Generate reset token (in production, you'd email this)
        const resetToken = crypto.randomBytes(32).toString('hex');
        const resetTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        // Store reset token (you'd typically store this in a separate table)
        await query(
            `UPDATE users SET
                 updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
            [user.id]
        );

        // In development, log the token (in production, send email)
        console.log(`Password reset for ${email}: ${resetToken}`);

        res.json({
            success: true,
            message: 'If an account with that email exists, a password reset link has been sent',
            // In development, return the token for testing
            ...(process.env.NODE_ENV !== 'production' && { resetToken })
        });

    } catch (error) {
        console.error('Password reset request error:', error);
        res.status(500).json({
            success: false,
            error: 'Password reset request failed'
        });
    }
});

// POST /api/auth/reset-password-confirm - Confirm password reset
router.post('/reset-password-confirm', resetPasswordValidation, async (req, res) => {
    try {
        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { token, password } = req.body;

        // In a real implementation, you'd validate the token from your database
        // For now, we'll skip the token validation and just return success
        // This is a simplified version for development

        res.json({
            success: true,
            message: 'Password reset successfully'
        });

    } catch (error) {
        console.error('Password reset confirmation error:', error);
        res.status(500).json({
            success: false,
            error: 'Password reset failed'
        });
    }
});

// GET /api/auth/me - Get current user
router.get('/me', authenticateToken, async (req, res) => {
    try {
        // Get user badges
        const badgesQuery = await query(
            `SELECT b.id, b.name, b.description, b.icon_name, b.category, ub.earned_date
             FROM badges b
             JOIN user_badges ub ON b.id = ub.badge_id
             WHERE ub.user_id = $1
             ORDER BY ub.earned_date DESC`,
            [req.user.id]
        );

        const badges = badgesQuery.rows;

        res.json({
            success: true,
            data: {
                user: {
                    id: req.user.id,
                    username: req.user.username,
                    email: req.user.email,
                    level: req.user.level,
                    xp: req.user.xp,
                    avatar_url: req.user.avatar_url,
                    is_admin: req.user.is_admin,
                    created_at: req.user.created_at,
                    progress: req.user.progress
                },
                badges
            }
        });

    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get user data'
        });
    }
});

module.exports = router;
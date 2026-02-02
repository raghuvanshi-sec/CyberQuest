const express = require('express');
const bcrypt = require('bcryptjs');
const passport = require('passport');
const crypto = require('crypto');
const jwt = require('jsonwebtoken'); 
const { body, validationResult } = require('express-validator');
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const UserBadge = require('../model/UserBadge');
const { authenticateToken, userRateLimit, generateToken } = require('../middleware/auth');
const { sendVerificationEmail } = require('../utils/email-service');

const router = express.Router();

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

// @route   GET /api/auth/google
// @desc    Auth with Google
// @access  Public
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// @route   GET /api/auth/google/callback
// @desc    Google auth callback
// @access  Public
router.get('/google/callback', 
    passport.authenticate('google', { session: false, failureRedirect: '/login.html' }),
    (req, res) => {
        // Generate JWT
        const payload = {
            user: {
                id: req.user.id,
                username: req.user.username,
                email: req.user.email,
                isAdmin: req.user.isAdmin
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '24h' },
            (err, token) => {
                if (err) throw err;
                // Redirect to login with token
                const userStr = encodeURIComponent(JSON.stringify(req.user));
                res.redirect(`/login.html?token=${token}&user=${userStr}`);
            }
        );
    }
);

// @route   GET /api/auth/microsoft
// @desc    Auth with Microsoft
// @access  Public
router.get('/microsoft', passport.authenticate('microsoft', { prompt: 'select_account' }));

// @route   GET /api/auth/microsoft/callback
// @desc    Microsoft auth callback
// @access  Public
router.get('/microsoft/callback', 
    passport.authenticate('microsoft', { session: false, failureRedirect: '/login.html' }),
    (req, res) => {
        // Generate JWT
        const payload = {
            user: {
                id: req.user.id,
                username: req.user.username,
                email: req.user.email,
                isAdmin: req.user.isAdmin
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: '24h' },
            (err, token) => {
                if (err) throw err;
                // Redirect with token
                res.redirect(`/login.html?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
            }
        );
    }
);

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

        // Send verification email (async)
        sendVerificationEmail(user.email, verificationToken, user.username)
            .catch(err => console.error('Email sending failed:', err));

        // Generate token using imported helper
        const token = generateToken(user); 

        // Real-time update for admins/dashboard
        const io = req.app.get('io');
        if (io) {
            io.emit('newUser', {
                username: user.username,
                email: user.email,
                joinedAt: user.createdAt
            });
        }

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
        const token = generateToken(user);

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
        const user = await User.findOne({ email });

        if (!user) {
            // Don't reveal if email exists or not
            return res.json({
                success: true,
                message: 'If an account with that email exists, a password reset link has been sent'
            });
        }

        // Generate reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        
        user.passwordResetToken = resetToken;
        user.passwordResetExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
        await user.save();

        // In development, log the token
        console.log(`Password reset for ${email}: ${resetToken}`);

        res.json({
            success: true,
            message: 'If an account with that email exists, a password reset link has been sent',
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

        // Validate token
        const user = await User.findOne({
            passwordResetToken: token,
            passwordResetExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                error: 'Password reset token is invalid or has expired'
            });
        }

        // Update password
        const saltRounds = 12;
        user.passwordHash = await bcrypt.hash(password, saltRounds);
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        await user.save();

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
        // Get badge stats
        const badgeStats = await UserBadge.getUserBadgeStats(req.user.id);
        
        // Get recent badges
        const recentBadges = await UserBadge.findRecentByUser(req.user.id, 30, 5);

        // Calculate global rank
        const higherRankedUsers = await User.countDocuments({
            $or: [
                { level: { $gt: req.user.level } },
                { level: req.user.level, xp: { $gt: req.user.xp } }
            ]
        });
        const globalRank = higherRankedUsers + 1;
        const rankInfo = req.user.getRankInfo(globalRank);

        res.json({
            success: true,
            data: {
                user: {
                    id: req.user.id,
                    username: req.user.username,
                    email: req.user.email,
                    level: req.user.level,
                    xp: req.user.xp,
                    avatar_url: req.user.avatarUrl,
                    is_admin: req.user.isAdmin,
                    created_at: req.user.createdAt,
                    rank: rankInfo,
                    progress: req.userProgress
                },
                badges: {
                    count: badgeStats.earnedBadges || badgeStats.totalBadges || 0,
                    recent: recentBadges
                }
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

// POST /api/auth/change-password - Change password
router.post('/change-password', authenticateToken, [
    body('currentPassword').notEmpty().withMessage('Current password required'),
    body('newPassword')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
        .withMessage('Password must contain uppercase, lowercase, number, and special character'),
    body('confirmPassword')
        .custom((value, { req }) => {
            if (value !== req.body.newPassword) {
                throw new Error('Password confirmation does not match');
            }
            return true;
        })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, error: 'Validation failed', details: errors.array() });
        }

        const { currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user.id).select('+passwordHash');

        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }

        // Verify current password
        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ success: false, error: 'Incorrect current password' });
        }

        // Update password
        const saltRounds = 12;
        user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        await user.save();

        res.json({ success: true, message: 'Password updated successfully' });

    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ success: false, error: 'Failed to update password' });
    }
});

module.exports = router;
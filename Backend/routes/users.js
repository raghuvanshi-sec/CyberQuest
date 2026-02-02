const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, userRateLimit } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Import Mongoose Models
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const UserBadge = require('../model/UserBadge');
const Game = require('../model/Game');
const Quiz = require('../model/Quiz');
const QuizAttempt = require('../model/QuizAttempt');
const UserGameProgress = require('../model/UserGameProgress');
const UserSession = require('../model/UserSession');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = path.join(__dirname, '../../uploads/avatars/');
        // Ensure directory exists
        fs.mkdirSync(uploadPath, { recursive: true });
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `avatar-${req.user.id}-${uniqueSuffix}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);

        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files (JPEG, JPG, PNG, GIF, WebP) are allowed'));
        }
    }
});

// Validation rules
const updateProfileValidation = [
    body('username')
        .optional()
        .isLength({ min: 3, max: 50 })
        .withMessage('Username must be 3-50 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
        .optional()
        .isEmail()
        .withMessage('Valid email required')
        .normalizeEmail()
];

// GET /api/users/profile - Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // Fetch User and relevant data in parallel
        const [user, userProgress, badgesCount, recentBadges, gameProgressDocs, quizAttempts] = await Promise.all([
            User.findById(userId),
            UserProgress.findOne({ userId }),
            UserBadge.countDocuments({ userId }),
            UserBadge.find({ userId }).sort({ earnedDate: -1 }).limit(5).populate('badgeId'),
            UserGameProgress.find({ userId }).populate('gameId').sort('gameId'),
            QuizAttempt.find({ userId }).sort({ completedAt: -1 }).limit(10).populate('quizId')
        ]);

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        // Format Game Progress
        const gameProgress = gameProgressDocs.map(progress => ({
            id: progress.gameId ? progress.gameId._id : null,
            name: progress.gameId ? progress.gameId.name : 'Unknown Game',
            difficulty: progress.gameId ? progress.gameId.difficulty : 'unknown',
            high_score: progress.highScore,
            times_played: progress.level
        }));

        // Format Quiz History
        const quizHistory = quizAttempts.map(attempt => ({
            title: attempt.quizId ? attempt.quizId.title : 'Unknown Quiz',
            difficulty: attempt.quizId ? attempt.quizId.difficulty : 'unknown',
            score: attempt.score,
            total_questions: attempt.totalQuestions,
            correct_answers: attempt.correctAnswers,
            completed_at: attempt.completedAt
        }));

        // Format Recent Badges
        const formattedBadges = recentBadges.map(ub => ({
            id: ub.badgeId ? ub.badgeId._id : null,
            name: ub.badgeId ? ub.badgeId.name : 'Unknown Badge',
            description: ub.badgeId ? ub.badgeId.description : '',
            icon_name: ub.badgeId ? ub.badgeId.iconName : '',
            category: ub.badgeId ? ub.badgeId.category : '',
            earned_date: ub.earnedDate
        }));

        // Calculate Level Progress
        const currentLevelXP = user.xp;
        const nextLevelXP = Math.floor(100 * (user.level + 1) * Math.pow(1.1, user.level));
        const levelProgress = Math.min((currentLevelXP / nextLevelXP) * 100, 100);

        res.json({
            success: true,
            data: {
                profile: {
                    id: user._id,
                    username: user.username,
                    email: user.email,
                    level: user.level,
                    xp: user.xp,
                    avatar_url: user.avatarUrl,
                    created_at: user.createdAt,
                    last_active: user.lastLoginAt
                },
                stats: {
                    quizzes_completed: userProgress ? userProgress.quizzesCompleted : 0,
                    games_completed: userProgress ? userProgress.gamesCompleted : 0,
                    total_score: userProgress ? userProgress.totalScore : 0,
                    current_streak: userProgress ? userProgress.currentStreak : 0,
                    longest_streak: userProgress ? userProgress.longestStreak : 0,
                    badges_count: badgesCount,
                    level_progress: Math.round(levelProgress)
                },
                recent_badges: formattedBadges,
                game_progress: gameProgress,
                quiz_history: quizHistory
            }
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get profile'
        });
    }
});

// PUT /api/users/profile - Update user profile
router.put('/profile', authenticateToken, updateProfileValidation, userRateLimit(10, 60 * 1000), async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { username, email } = req.body;
        const userId = req.user.id;

        // Check if username or email already exists for other users
        if (username || email) {
            const conflict = await User.findOne({
                _id: { $ne: userId },
                $or: [
                    { username: username },
                    { email: email }
                ]
            });

            if (conflict) {
                let errorField = '';
                if (conflict.username === username) errorField = 'Username';
                else if (conflict.email === email) errorField = 'Email';

                return res.status(409).json({
                    success: false,
                    error: `${errorField} already exists`
                });
            }
        }

        // Update user
        const updateData = {};
        if (username) updateData.username = username;
        if (email) updateData.email = email;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: {
                user: {
                    id: updatedUser._id,
                    username: updatedUser.username,
                    email: updatedUser.email,
                    avatar_url: updatedUser.avatarUrl
                }
            }
        });

    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update profile'
        });
    }
});

// POST /api/users/avatar - Upload avatar
router.post('/avatar', authenticateToken, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded'
            });
        }

        const userId = req.user.id;
        const avatarUrl = `/uploads/avatars/${req.file.filename}`;

        // Get old avatar to delete
        const oldUser = await User.findById(userId);
        if (oldUser.avatarUrl && oldUser.avatarUrl.startsWith('/uploads/')) {
            const oldPath = path.join(__dirname, '../../', oldUser.avatarUrl);
            try {
                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath); // Delete old avatar file
                }
            } catch (err) {
                console.warn('Failed to delete old avatar:', err.message);
            }
        }

        // Update user avatar in database
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { avatarUrl: avatarUrl },
            { new: true }
        );

        res.json({
            success: true,
            message: 'Avatar uploaded successfully',
            data: {
                avatar_url: avatarUrl,
                user: updatedUser
            }
        });

    } catch (error) {
        console.error('Avatar upload error:', error);

        // Handle multer errors
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 5MB'
            });
        }

        if (error.message.includes('Only image files')) {
            return res.status(400).json({
                success: false,
                error: error.message
            });
        }

        res.status(500).json({
            success: false,
            error: 'Failed to upload avatar'
        });
    }
});

// DELETE /api/users/avatar - Remove avatar
router.delete('/avatar', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);

        if (user.avatarUrl && user.avatarUrl.startsWith('/uploads/')) {
            const oldPath = path.join(__dirname, '../../', user.avatarUrl);
            try {
                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
            } catch (err) {
                console.warn('Failed to delete old avatar:', err.message);
            }
        }

        user.avatarUrl = null;
        await user.save();

        res.json({
            success: true,
            message: 'Avatar removed successfully',
            data: {
                user
            }
        });

    } catch (error) {
        console.error('Avatar delete error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to remove avatar'
        });
    }
});

// GET /api/users/stats - Get detailed user statistics
router.get('/stats', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // Basic User Info
        const user = await User.findById(userId);
        const userProgress = await UserProgress.findOne({ userId });

        // Badge Count
        const badgesCount = await UserBadge.countDocuments({ userId });

        // Quiz Stats via Aggregation
        const quizStats = await QuizAttempt.aggregate([
            { $match: { userId: user._id } },
            {
                $group: {
                    _id: null,
                    total_attempts: { $sum: 1 },
                    average_score: { $avg: '$score' },
                    best_score: { $max: '$score' }
                }
            }
        ]);
        const qStats = quizStats[0] || {};

        // Game Stats via Aggregation
        const gameStats = await UserGameProgress.aggregate([
            { $match: { userId: user._id } },
            {
                $group: {
                    _id: null,
                    games_played: { $sum: 1 },
                    total_high_score: { $sum: '$highScore' },
                    average_score: { $avg: '$highScore' },
                    best_game_score: { $max: '$highScore' }
                }
            }
        ]);
        const gStats = gameStats[0] || {};

        // Session Stats
        const sessionStats = await UserSession.aggregate([
            { $match: { userId: user._id } },
            {
                $group: {
                    _id: null,
                    total_sessions: { $sum: 1 },
                    last_login_date: { $max: '$loginDate' }
                }
            }
        ]);
        const sStats = sessionStats[0] || {};

        // Category Breakdown
        const categoryBreakdown = await QuizAttempt.aggregate([
            { $match: { userId: user._id } },
            {
                $lookup: {
                    from: 'quizzes',
                    localField: 'quizId',
                    foreignField: '_id',
                    as: 'quiz'
                }
            },
            { $unwind: '$quiz' },
            {
                $group: {
                    _id: '$quiz.difficulty',
                    quizzes_taken: { $sum: 1 },
                    average_score: { $avg: '$score' }
                }
            }
        ]);

        const formattedCategories = categoryBreakdown.map(cat => ({
            difficulty: cat._id,
            quizzes_taken: cat.quizzes_taken,
            average_score: Math.round(cat.average_score)
        }));

        res.json({
            success: true,
            data: {
                user_stats: {
                    username: user.username,
                    level: user.level,
                    xp: user.xp,
                    total_score: userProgress ? userProgress.totalScore : 0,
                    quizzes_completed: userProgress ? userProgress.quizzesCompleted : 0,
                    games_completed: userProgress ? userProgress.gamesCompleted : 0,
                    badges_count: badgesCount,
                    current_streak: userProgress ? userProgress.currentStreak : 0,
                    longest_streak: userProgress ? userProgress.longestStreak : 0,
                    last_active: user.lastLoginAt
                },
                quiz_performance: {
                    total_attempts: qStats.total_attempts || 0,
                    average_score: Math.round(qStats.average_score || 0),
                    best_score: qStats.best_score || 0,
                    average_completion_time: 0
                },
                game_performance: {
                    games_played: gStats.games_played || 0,
                    total_high_score: gStats.total_high_score || 0,
                    average_score: Math.round(gStats.average_score || 0),
                    best_game_score: gStats.best_game_score || 0
                },
                engagement: {
                    total_sessions: sStats.total_sessions || 0,
                    days_active: 0,
                    last_login_date: sStats.last_login_date
                },
                category_breakdown: formattedCategories
            }
        });

    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get user statistics'
        });
    }
});

module.exports = router;
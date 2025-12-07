const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, transaction } = require('../utils/database');
const { authenticateToken, userRateLimit } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/avatars/'));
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

        // Get user stats with progress
        const statsQuery = await query(
            `SELECT
                u.id, u.username, u.email, u.level, u.xp, u.avatar_url, u.created_at,
                up.quizzes_completed, up.games_completed, up.total_score,
                up.current_streak, up.longest_streak, up.last_active,
                (SELECT COUNT(*) FROM user_badges WHERE user_id = u.id) as badges_count
             FROM users u
             LEFT JOIN user_progress up ON u.id = up.user_id
             WHERE u.id = $1`,
            [userId]
        );

        if (statsQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        const userStats = statsQuery.rows[0];

        // Get recent badges
        const badgesQuery = await query(
            `SELECT b.id, b.name, b.description, b.icon_name, b.category, ub.earned_date
             FROM badges b
             JOIN user_badges ub ON b.id = ub.badge_id
             WHERE ub.user_id = $1
             ORDER BY ub.earned_date DESC
             LIMIT 5`,
            [userId]
        );

        const recentBadges = badgesQuery.rows;

        // Get game progress
        const gameProgressQuery = await query(
            `SELECT g.id, g.name, g.difficulty, ugp.high_score, ugp.times_played
             FROM games g
             LEFT JOIN user_game_progress ugp ON g.id = ugp.game_id AND ugp.user_id = $1
             ORDER BY g.created_at`,
            [userId]
        );

        const gameProgress = gameProgressQuery.rows;

        // Get quiz history
        const quizHistoryQuery = await query(
            `SELECT q.title, q.difficulty, qa.score, qa.total_questions, qa.correct_answers, qa.completed_at
             FROM quiz_attempts qa
             JOIN quizzes q ON qa.quiz_id = q.id
             WHERE qa.user_id = $1
             ORDER BY qa.completed_at DESC
             LIMIT 10`,
            [userId]
        );

        const quizHistory = quizHistoryQuery.rows;

        // Calculate level progress
        const currentLevelXP = userStats.xp;
        const nextLevelXP = Math.floor((userStats.level + 1) * 100 * Math.pow(1.1, userStats.level));
        const levelProgress = Math.min((currentLevelXP / nextLevelXP) * 100, 100);

        res.json({
            success: true,
            data: {
                profile: {
                    id: userStats.id,
                    username: userStats.username,
                    email: userStats.email,
                    level: userStats.level,
                    xp: userStats.xp,
                    avatar_url: userStats.avatar_url,
                    created_at: userStats.created_at,
                    last_active: userStats.last_active
                },
                stats: {
                    quizzes_completed: userStats.quizzes_completed,
                    games_completed: userStats.games_completed,
                    total_score: userStats.total_score,
                    current_streak: userStats.current_streak,
                    longest_streak: userStats.longest_streak,
                    badges_count: userStats.badges_count,
                    level_progress: Math.round(levelProgress)
                },
                recent_badges: recentBadges,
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
        // Check validation errors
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
            const conflictQuery = await query(
                `SELECT id, username, email
                 FROM users
                 WHERE id != $1 AND (username = $2 OR email = $3)`,
                [userId, username, email]
            );

            if (conflictQuery.rows.length > 0) {
                const conflict = conflictQuery.rows[0];
                let errorField = '';

                if (conflict.username === username) {
                    errorField = 'Username';
                } else if (conflict.email === email) {
                    errorField = 'Email';
                }

                return res.status(409).json({
                    success: false,
                    error: `${errorField} already exists`
                });
            }
        }

        // Update user profile
        const updateQuery = await query(
            `UPDATE users
             SET username = COALESCE($1, username),
                 email = COALESCE($2, email),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $3
             RETURNING id, username, email, updated_at`,
            [username, email, userId]
        );

        const updatedUser = updateQuery.rows[0];

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: {
                user: updatedUser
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

        // Update user avatar in database
        const updateQuery = await query(
            `UPDATE users
             SET avatar_url = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING id, username, avatar_url, updated_at`,
            [avatarUrl, userId]
        );

        const updatedUser = updateQuery.rows[0];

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

        // Set avatar to null (will use default avatar)
        const updateQuery = await query(
            `UPDATE users
             SET avatar_url = NULL, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING id, username, avatar_url, updated_at`,
            [userId]
        );

        const updatedUser = updateQuery.rows[0];

        res.json({
            success: true,
            message: 'Avatar removed successfully',
            data: {
                user: updatedUser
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

        // Get comprehensive statistics
        const statsQuery = await query(
            `WITH user_stats AS (
                SELECT
                    u.id,
                    u.username,
                    u.level,
                    u.xp,
                    up.quizzes_completed,
                    up.games_completed,
                    up.total_score,
                    up.current_streak,
                    up.longest_streak,
                    up.last_active,
                    (SELECT COUNT(*) FROM user_badges WHERE user_id = u.id) as badges_count
                FROM users u
                LEFT JOIN user_progress up ON u.id = up.user_id
                WHERE u.id = $1
            ),
            quiz_stats AS (
                SELECT
                    COUNT(*) as total_attempts,
                    AVG(score) as average_score,
                    MAX(score) as best_score,
                    AVG(completion_time) as average_completion_time
                FROM quiz_attempts
                WHERE user_id = $1
            ),
            game_stats AS (
                SELECT
                    COUNT(*) as games_played,
                    SUM(high_score) as total_high_score,
                    AVG(score) as average_score,
                    MAX(high_score) as best_game_score
                FROM user_game_progress
                WHERE user_id = $1
            ),
            streak_stats AS (
                SELECT
                    COUNT(*) as total_sessions,
                    MAX(login_date) as last_login_date,
                    COUNT(DISTINCT login_date) as days_active
                FROM user_sessions
                WHERE user_id = $1
            )
            SELECT
                us.*,
                qs.*,
                gs.*,
                ss.*
            FROM user_stats us
            LEFT JOIN quiz_stats qs ON true
            LEFT JOIN game_stats gs ON true
            LEFT JOIN streak_stats ss ON true`,
            [userId]
        );

        if (statsQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        const stats = statsQuery.rows[0];

        // Get progress by category
        const categoryStatsQuery = await query(
            `SELECT
                'easy' as difficulty,
                COUNT(CASE WHEN q.difficulty = 'easy' THEN 1 END) as quizzes_taken,
                AVG(CASE WHEN q.difficulty = 'easy' THEN qa.score END) as average_score
            FROM quiz_attempts qa
            JOIN quizzes q ON qa.quiz_id = q.id
            WHERE qa.user_id = $1
            GROUP BY 'easy'
            UNION ALL
            SELECT
                'medium' as difficulty,
                COUNT(CASE WHEN q.difficulty = 'medium' THEN 1 END) as quizzes_taken,
                AVG(CASE WHEN q.difficulty = 'medium' THEN qa.score END) as average_score
            FROM quiz_attempts qa
            JOIN quizzes q ON qa.quiz_id = q.id
            WHERE qa.user_id = $1
            GROUP BY 'medium'
            UNION ALL
            SELECT
                'hard' as difficulty,
                COUNT(CASE WHEN q.difficulty = 'hard' THEN 1 END) as quizzes_taken,
                AVG(CASE WHEN q.difficulty = 'hard' THEN qa.score END) as average_score
            FROM quiz_attempts qa
            JOIN quizzes q ON qa.quiz_id = q.id
            WHERE qa.user_id = $1
            GROUP BY 'hard'`,
            [userId]
        );

        const categoryStats = categoryStatsQuery.rows;

        res.json({
            success: true,
            data: {
                user_stats: {
                    username: stats.username,
                    level: stats.level,
                    xp: stats.xp,
                    total_score: stats.total_score,
                    quizzes_completed: stats.quizzes_completed,
                    games_completed: stats.games_completed,
                    badges_count: stats.badges_count,
                    current_streak: stats.current_streak,
                    longest_streak: stats.longest_streak,
                    last_active: stats.last_active
                },
                quiz_performance: {
                    total_attempts: parseInt(stats.total_attempts) || 0,
                    average_score: parseFloat(stats.average_score) || 0,
                    best_score: parseInt(stats.best_score) || 0,
                    average_completion_time: parseFloat(stats.average_completion_time) || 0
                },
                game_performance: {
                    games_played: parseInt(stats.games_played) || 0,
                    total_high_score: parseInt(stats.total_high_score) || 0,
                    average_score: parseFloat(stats.average_score) || 0,
                    best_game_score: parseInt(stats.best_game_score) || 0
                },
                engagement: {
                    total_sessions: parseInt(stats.total_sessions) || 0,
                    days_active: parseInt(stats.days_active) || 0,
                    last_login_date: stats.last_login_date
                },
                category_breakdown: categoryStats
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
const express = require('express');
const { query, transaction } = require('../utils/database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// GET /api/badges - List all badges
router.get('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // Get all badges with user's earned status
        const badgesQuery = await query(
            `SELECT
                b.id, b.name, b.description, b.icon_name, b.category,
                b.requirement_type, b.requirement_value, b.xp_reward, b.created_at,
                CASE WHEN ub.user_id IS NOT NULL THEN true ELSE false END as earned,
                ub.earned_date
             FROM badges b
             LEFT JOIN user_badges ub ON b.id = ub.badge_id AND ub.user_id = $1
             ORDER BY b.category, b.requirement_value`,
            [userId]
        );

        // Group badges by category
        const badgesByCategory = badgesQuery.rows.reduce((acc, badge) => {
            if (!acc[badge.category]) {
                acc[badge.category] = [];
            }
            acc[badge.category].push(badge);
            return acc;
        }, {});

        // Get badge statistics
        const statsQuery = await query(
            `SELECT
                COUNT(*) as total_badges,
                COUNT(CASE WHEN ub.user_id IS NOT NULL THEN 1 END) as earned_badges,
                SUM(CASE WHEN ub.user_id IS NOT NULL THEN b.xp_reward ELSE 0 END) as total_xp_from_badges
             FROM badges b
             LEFT JOIN user_badges ub ON b.id = ub.badge_id AND ub.user_id = $1`,
            [userId]
        );

        const stats = statsQuery.rows[0];

        res.json({
            success: true,
            data: {
                badges_by_category: badgesByCategory,
                all_badges: badgesQuery.rows,
                statistics: {
                    total_badges: parseInt(stats.total_badges) || 0,
                    earned_badges: parseInt(stats.earned_badges) || 0,
                    completion_percentage: stats.total_badges > 0
                        ? Math.round((stats.earned_badges / stats.total_badges) * 100)
                        : 0,
                    total_xp_from_badges: parseInt(stats.total_xp_from_badges) || 0
                }
            }
        });

    } catch (error) {
        console.error('Get badges error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get badges'
        });
    }
});

// GET /api/badges/user - Get user's earned badges
router.get('/user', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // Get user's earned badges with full details
        const userBadgesQuery = await query(
            `SELECT
                b.id, b.name, b.description, b.icon_name, b.category,
                b.xp_reward, b.requirement_type, b.requirement_value,
                ub.earned_date,
                -- Calculate days since earned
                EXTRACT(DAYS FROM CURRENT_TIMESTAMP - ub.earned_date) as days_ago
             FROM user_badges ub
             JOIN badges b ON ub.badge_id = b.id
             WHERE ub.user_id = $1
             ORDER BY ub.earned_date DESC`,
            [userId]
        );

        // Group by recent (earned in last 7 days) vs all
        const recentBadges = userBadgesQuery.rows.filter(badge => badge.days_ago <= 7);
        const allBadges = userBadgesQuery.rows;

        // Get next available badges (not earned yet)
        const nextBadgesQuery = await query(
            `SELECT b.id, b.name, b.description, b.icon_name, b.category,
                    b.requirement_type, b.requirement_value, b.xp_reward,
                    -- Calculate user's current progress toward this badge
                    CASE
                        WHEN b.requirement_type = 'quizzes_count' THEN COALESCE(up.quizzes_completed, 0)
                        WHEN b.requirement_type = 'games_count' THEN COALESCE(up.games_completed, 0)
                        WHEN b.requirement_type = 'total_score' THEN COALESCE(up.total_score, 0)
                        WHEN b.requirement_type = 'level' THEN u.level
                        ELSE 0
                    END as current_progress
             FROM badges b
             LEFT JOIN users u ON u.id = $1
             LEFT JOIN user_progress up ON up.user_id = $1
             WHERE b.id NOT IN (
                 SELECT badge_id FROM user_badges WHERE user_id = $1
             )
             ORDER BY b.requirement_value
             LIMIT 5`,
            [userId]
        );

        res.json({
            success: true,
            data: {
                recent_badges: recentBadges,
                all_badges: allBadges,
                next_badges: nextBadgesQuery.rows.map(badge => ({
                    ...badge,
                    progress_percentage: Math.min(100, Math.round((badge.current_progress / badge.requirement_value) * 100)),
                    progress_remaining: Math.max(0, badge.requirement_value - badge.current_progress)
                })),
                statistics: {
                    total_earned: allBadges.length,
                    recent_earned: recentBadges.length
                }
            }
        });

    } catch (error) {
        console.error('Get user badges error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get user badges'
        });
    }
});

// POST /api/badges/check - Check and award badges for user action
router.post('/check', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { action, data } = req.body;

        if (!action) {
            return res.status(400).json({
                success: false,
                error: 'Action is required'
            });
        }

        // Get user current stats
        const userStatsQuery = await query(
            `SELECT u.level, u.xp,
                    up.quizzes_completed, up.games_completed, up.total_score,
                    up.current_streak, up.longest_streak
             FROM users u
             LEFT JOIN user_progress up ON u.id = up.user_id
             WHERE u.id = $1`,
            [userId]
        );

        if (userStatsQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        const userStats = userStatsQuery.rows[0];

        // Get all available badges
        const badgesQuery = await query(
            `SELECT id, name, description, icon_name, category,
                    requirement_type, requirement_value, xp_reward
             FROM badges
             ORDER BY requirement_value`
        );

        const allBadges = badgesQuery.rows;

        // Get user's earned badges
        const earnedBadgesQuery = await query(
            `SELECT badge_id FROM user_badges WHERE user_id = $1`,
            [userId]
        );

        const earnedBadgeIds = new Set(earnedBadgesQuery.rows.map(row => row.badge_id));

        // Check for newly earned badges
        const newBadges = [];

        for (const badge of allBadges) {
            if (earnedBadgeIds.has(badge.id)) {
                continue; // Already earned this badge
            }

            if (meetsBadgeRequirement(badge, action, data, userStats)) {
                newBadges.push(badge);
            }
        }

        // Award new badges if any
        let awardedBadges = [];
        if (newBadges.length > 0) {
            awardedBadges = await awardBadges(userId, newBadges);
        }

        res.json({
            success: true,
            data: {
                new_badges: awardedBadges,
                total_new_badges: awardedBadges.length,
                action_processed: action,
                user_stats: userStats
            }
        });

    } catch (error) {
        console.error('Check badges error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to check badges'
        });
    }
});

// GET /api/badges/categories - Get badge categories
router.get('/categories', async (req, res) => {
    try {
        const categoriesQuery = await query(
            `SELECT category, COUNT(*) as badge_count
             FROM badges
             GROUP BY category
             ORDER BY category`
        );

        res.json({
            success: true,
            data: {
                categories: categoriesQuery.rows.map(cat => ({
                    name: cat.category,
                    count: parseInt(cat.badge_count),
                    description: getCategoryDescription(cat.category)
                }))
            }
        });

    } catch (error) {
        console.error('Get badge categories error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get badge categories'
        });
    }
});

// Helper functions
function meetsBadgeRequirement(badge, action, data, userStats) {
    const { requirement_type, requirement_value } = badge;

    switch (requirement_type) {
        case 'first_quiz':
            return action === 'quiz_complete' && data.score >= 0;

        case 'first_game':
            return action === 'game_complete' && data.score >= 0;

        case 'quizzes_count':
            return userStats.quizzes_completed >= requirement_value;

        case 'games_count':
            return userStats.games_completed >= requirement_value;

        case 'total_score':
            return userStats.total_score >= requirement_value;

        case 'level':
            return userStats.level >= requirement_value;

        case 'xp_total':
            return userStats.xp >= requirement_value;

        case 'quiz_perfect':
            return action === 'quiz_complete' && data.score === 100;

        case 'quiz_high_score':
            return action === 'quiz_complete' && data.score >= requirement_value;

        case 'game_high_score':
            return action === 'game_complete' && data.score >= requirement_value;

        case 'streak_daily':
            return userStats.current_streak >= requirement_value;

        case 'streak_longest':
            return userStats.longest_streak >= requirement_value;

        case 'quiz_difficulty_complete':
            return action === 'quiz_complete' &&
                   data.difficulty === requirement_value &&
                   data.score >= 80;

        case 'game_difficulty_complete':
            return action === 'game_complete' &&
                   data.difficulty === requirement_value &&
                   data.score >= 80;

        default:
            return false;
    }
}

async function awardBadges(userId, badges) {
    const awardedBadges = [];

    try {
        await transaction(async (client) => {
            for (const badge of badges) {
                // Award the badge
                await client.query(
                    `INSERT INTO user_badges (user_id, badge_id, earned_date)
                     VALUES ($1, $2, CURRENT_TIMESTAMP)`,
                    [userId, badge.id]
                );

                // Award XP if specified
                if (badge.xp_reward > 0) {
                    await client.query(
                        `UPDATE users
                         SET xp = xp + $1, updated_at = CURRENT_TIMESTAMP
                         WHERE id = $2`,
                        [badge.xp_reward, userId]
                    );

                    // Update user progress
                    await client.query(
                        `UPDATE user_progress
                         SET total_score = total_score + $1,
                             updated_at = CURRENT_TIMESTAMP
                         WHERE user_id = $2`,
                        [badge.xp_reward, userId]
                    );
                }

                awardedBadges.push({
                    ...badge,
                    earned_date: new Date().toISOString()
                });
            }
        });

        return awardedBadges;

    } catch (error) {
        console.error('Error awarding badges:', error);
        throw error;
    }
}

function getCategoryDescription(category) {
    const descriptions = {
        'beginner': 'Badges earned by getting started with CyberQuest',
        'achievement': 'Badges earned through specific accomplishments',
        'milestone': 'Badges earned by reaching significant progress milestones',
        'expert': 'Badges earned by demonstrating advanced skills and knowledge'
    };

    return descriptions[category] || 'Badges in this category';
}

module.exports = router;
const express = require('express');
const { query } = require('../utils/database');
const { optionalAuth, authenticateToken } = require('../middleware/auth');
const router = express.Router();

// GET /api/leaderboard/global - Get global leaderboard
router.get('/global', optionalAuth, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);
        const userId = req.user?.id;

        if (limit < 1 || limit > 50) {
            return res.status(400).json({
                success: false,
                error: 'Limit must be between 1 and 50'
            });
        }

        // Get global leaderboard
        const leaderboardQuery = await query(
            `WITH user_stats AS (
                SELECT
                    u.id, u.username, u.level, u.xp, u.avatar_url, u.created_at,
                    up.total_score, up.quizzes_completed, up.games_completed,
                    up.longest_streak, up.last_active,
                    COUNT(ub.id) as badges_count
                 FROM users u
                 LEFT JOIN user_progress up ON u.id = up.user_id
                 LEFT JOIN user_badges ub ON u.id = ub.user_id
                 GROUP BY u.id, up.total_score, up.quizzes_completed, up.games_completed, up.longest_streak, up.last_active
            )
            SELECT
                ROW_NUMBER() OVER (ORDER BY xp DESC, total_score DESC, last_active DESC) as rank,
                id, username, level, xp, avatar_url, created_at,
                total_score, quizzes_completed, games_completed, badges_count,
                longest_streak, last_active,
                -- Calculate activity score (combination of recent activity and consistency)
                CASE
                    WHEN last_active > CURRENT_TIMESTAMP - INTERVAL '7 days' THEN 100
                    WHEN last_active > CURRENT_TIMESTAMP - INTERVAL '30 days' THEN 50
                    ELSE 10
                END as activity_score
             FROM user_stats
             ORDER BY xp DESC, total_score DESC, last_active DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );

        // Get user's rank if authenticated
        let userRank = null;
        if (userId) {
            const userRankQuery = await query(
                `WITH user_stats AS (
                    SELECT
                        u.id, u.xp, up.total_score, up.last_active
                     FROM users u
                     LEFT JOIN user_progress up ON u.id = up.user_id
                     WHERE u.id = $1
                )
                SELECT
                    ROW_NUMBER() OVER (ORDER BY xp DESC, total_score DESC, last_active DESC) as rank
                 FROM user_stats`,
                [userId]
            );

            if (userRankQuery.rows.length > 0) {
                userRank = userRankQuery.rows[0].rank;
            }
        }

        // Get total count for pagination
        const countQuery = await query(
            `SELECT COUNT(*) as total FROM users`
        );

        const total = parseInt(countQuery.rows[0].total);

        // Get leaderboard statistics
        const statsQuery = await query(
            `SELECT
                COUNT(*) as total_users,
                AVG(xp) as average_xp,
                MAX(xp) as max_xp,
                COUNT(CASE WHEN level >= 10 THEN 1 END) as expert_users,
                COUNT(CASE WHEN level >= 5 AND level < 10 THEN 1 END) as intermediate_users,
                COUNT(CASE WHEN level < 5 THEN 1 END) as beginer_users,
                COUNT(CASE WHEN last_active > CURRENT_TIMESTAMP - INTERVAL '7 days' THEN 1 END) as active_users_last_week,
                COUNT(CASE WHEN last_active > CURRENT_TIMESTAMP - INTERVAL '30 days' THEN 1 END) as active_users_last_month
             FROM users u
             LEFT JOIN user_progress up ON u.id = up.user_id`
        );

        const stats = statsQuery.rows[0];

        res.json({
            success: true,
            data: {
                leaderboard: leaderboardQuery.rows.map((user, index) => ({
                    rank: offset + index + 1,
                    user: {
                        id: user.id,
                        username: user.username,
                        level: user.level,
                        xp: user.xp,
                        avatar_url: user.avatar_url,
                        created_at: user.created_at
                    },
                    stats: {
                        total_score: user.total_score,
                        quizzes_completed: user.quizzes_completed,
                        games_completed: user.games_completed,
                        badges_count: user.badges_count,
                        longest_streak: user.longest_streak,
                        activity_score: user.activity_score
                    },
                    is_current_user: userId ? user.id === userId : false
                })),
                user_rank: userRank,
                statistics: {
                    total_users: parseInt(stats.total_users),
                    average_xp: Math.round(parseFloat(stats.average_xp) || 0),
                    max_xp: parseInt(stats.max_xp) || 0,
                    user_distribution: {
                        beginer: parseInt(stats.beginer_users) || 0,
                        intermediate: parseInt(stats.intermediate_users) || 0,
                        expert: parseInt(stats.expert_users) || 0
                    },
                    activity_stats: {
                        active_last_week: parseInt(stats.active_users_last_week) || 0,
                        active_last_month: parseInt(stats.active_users_last_month) || 0
                    }
                },
                pagination: {
                    limit,
                    offset,
                    total,
                    has_more: offset + limit < total,
                    current_page: Math.floor(offset / limit) + 1,
                    total_pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get global leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get global leaderboard'
        });
    }
});

// GET /api/leaderboard/weekly - Get weekly leaderboard
router.get('/weekly', optionalAuth, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);
        const userId = req.user?.id;

        if (limit < 1 || limit > 50) {
            return res.status(400).json({
                success: false,
                error: 'Limit must be between 1 and 50'
            });
        }

        // Get weekly leaderboard (XP earned in last 7 days)
        const leaderboardQuery = await query(
            `WITH weekly_xp AS (
                -- Quiz XP earned this week
                SELECT
                    qa.user_id,
                    COALESCE(SUM(qa.score / 10), 0) as quiz_xp,
                    COUNT(qa.id) as quizzes_completed_this_week
                 FROM quiz_attempts qa
                 WHERE qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY qa.user_id

                UNION ALL

                -- Game XP earned this week
                SELECT
                    ugp.user_id,
                    COALESCE(SUM(ugp.score / 10), 0) as game_xp,
                    COUNT(ugp.id) as games_completed_this_week
                 FROM user_game_progress ugp
                 WHERE ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY ugp.user_id
            ),
            weekly_totals AS (
                SELECT
                    user_id,
                    SUM(quiz_xp) + SUM(game_xp) as weekly_xp,
                    SUM(quizzes_completed_this_week) + SUM(games_completed_this_week) as activities_completed,
                    COUNT(*) as activity_types
                 FROM weekly_xp
                 GROUP BY user_id
                 HAVING activities_completed > 0
            )
            SELECT
                ROW_NUMBER() OVER (ORDER BY wt.weekly_xp DESC) as rank,
                u.id, u.username, u.level, u.xp, u.avatar_url,
                wt.weekly_xp, wt.activities_completed, wt.activity_types,
                -- Calculate previous XP to show growth
                u.xp - wt.weekly_xp as previous_xp,
                -- Weekly growth percentage
                CASE
                    WHEN u.xp - wt.weekly_xp > 0 THEN ROUND((wt.weekly_xp * 100.0 / (u.xp - wt.weekly_xp)), 2)
                    ELSE NULL
                END as growth_percentage
             FROM weekly_totals wt
             JOIN users u ON wt.user_id = u.id
             ORDER BY wt.weekly_xp DESC, wt.activities_completed DESC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );

        // Get user's weekly rank if authenticated
        let userRank = null;
        let userWeeklyStats = null;
        if (userId) {
            const userRankQuery = await query(
                `WITH weekly_xp AS (
                    SELECT
                        qa.user_id,
                        COALESCE(SUM(qa.score / 10), 0) as quiz_xp,
                        COUNT(qa.id) as quizzes_completed_this_week
                     FROM quiz_attempts qa
                     WHERE qa.user_id = $1 AND qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                     GROUP BY qa.user_id

                    UNION ALL

                    SELECT
                        ugp.user_id,
                        COALESCE(SUM(ugp.score / 10), 0) as game_xp,
                        COUNT(ugp.id) as games_completed_this_week
                     FROM user_game_progress ugp
                     WHERE ugp.user_id = $1 AND ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                     GROUP BY ugp.user_id
                ),
                weekly_totals AS (
                    SELECT
                        user_id,
                        SUM(quiz_xp) + SUM(game_xp) as weekly_xp,
                        SUM(quizzes_completed_this_week) + SUM(games_completed_this_week) as activities_completed
                     FROM weekly_xp
                     GROUP BY user_id
                )
                SELECT
                    ROW_NUMBER() OVER (ORDER BY weekly_xp DESC) as rank,
                    weekly_xp,
                    activities_completed
                 FROM weekly_totals
                 WHERE weekly_xp > 0`,
                [userId]
            );

            if (userRankQuery.rows.length > 0) {
                userRank = userRankQuery.rows[0].rank;
                userWeeklyStats = {
                    weekly_xp: userRankQuery.rows[0].weekly_xp,
                    activities_completed: userRankQuery.rows[0].activities_completed
                };
            }
        }

        // Get total count for pagination
        const countQuery = await query(
            `WITH weekly_xp AS (
                SELECT qa.user_id
                 FROM quiz_attempts qa
                 WHERE qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY qa.user_id

                UNION

                SELECT ugp.user_id
                 FROM user_game_progress ugp
                 WHERE ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY ugp.user_id
            )
            SELECT COUNT(DISTINCT user_id) as total FROM weekly_xp`
        );

        const total = parseInt(countQuery.rows[0].total);

        // Get weekly statistics
        const statsQuery = await query(
            `WITH weekly_xp AS (
                SELECT
                    qa.user_id,
                    COALESCE(SUM(qa.score / 10), 0) as quiz_xp
                 FROM quiz_attempts qa
                 WHERE qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY qa.user_id

                UNION ALL

                SELECT
                    ugp.user_id,
                    COALESCE(SUM(ugp.score / 10), 0) as game_xp
                 FROM user_game_progress ugp
                 WHERE ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                 GROUP BY ugp.user_id
            )
            SELECT
                COUNT(*) as active_users,
                AVG(quiz_xp + game_xp) as average_weekly_xp,
                MAX(quiz_xp + game_xp) as max_weekly_xp,
                SUM(quiz_xp + game_xp) as total_weekly_xp
             FROM weekly_xp`
        );

        const stats = statsQuery.rows[0];

        res.json({
            success: true,
            data: {
                leaderboard: leaderboardQuery.rows.map((user, index) => ({
                    rank: offset + index + 1,
                    user: {
                        id: user.id,
                        username: user.username,
                        level: user.level,
                        xp: user.xp,
                        avatar_url: user.avatar_url
                    },
                    weekly_stats: {
                        weekly_xp: user.weekly_xp,
                        previous_xp: user.previous_xp,
                        growth_percentage: user.growth_percentage,
                        activities_completed: user.activities_completed,
                        activity_types: user.activity_types
                    },
                    is_current_user: userId ? user.id === userId : false
                })),
                user_rank: userRank,
                user_weekly_stats: userWeeklyStats,
                statistics: {
                    active_users: parseInt(stats.active_users) || 0,
                    average_weekly_xp: Math.round(parseFloat(stats.average_weekly_xp) || 0),
                    max_weekly_xp: parseInt(stats.max_weekly_xp) || 0,
                    total_weekly_xp: parseInt(stats.total_weekly_xp) || 0
                },
                pagination: {
                    limit,
                    offset,
                    total,
                    has_more: offset + limit < total,
                    current_page: Math.floor(offset / limit) + 1,
                    total_pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get weekly leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get weekly leaderboard'
        });
    }
});

// GET /api/leaderboard/friends - Get friends leaderboard (placeholder)
router.get('/friends', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);

        if (limit < 1 || limit > 50) {
            return res.status(400).json({
                success: false,
                error: 'Limit must be between 1 and 50'
            });
        }

        // This would typically use a friends table, but for now we'll return mock data
        // In a real implementation, you'd have:
        // - A friends table with user_id, friend_id, status
        // - Join with users to get friends' stats
        // - Calculate rankings among friends

        const mockFriends = [
            {
                id: 2,
                username: "CyberNinja",
                level: 12,
                xp: 2400,
                avatar_url: null,
                total_score: 1500,
                quizzes_completed: 25,
                games_completed: 15,
                badges_count: 8
            },
            {
                id: 3,
                username: "SecurityPro",
                level: 8,
                xp: 1800,
                avatar_url: null,
                total_score: 1200,
                quizzes_completed: 18,
                games_completed: 12,
                badges_count: 6
            }
        ];

        res.json({
            success: true,
            data: {
                leaderboard: mockFriends.map((friend, index) => ({
                    rank: index + 1,
                    user: friend,
                    stats: {
                        total_score: friend.total_score,
                        quizzes_completed: friend.quizzes_completed,
                        games_completed: friend.games_completed,
                        badges_count: friend.badges_count
                    },
                    is_current_user: false,
                    friendship_status: "friend"
                })),
                user_rank: 1, // Current user always ranked first among friends
                friends_count: mockFriends.length,
                pagination: {
                    limit,
                    offset,
                    total: mockFriends.length,
                    has_more: false,
                    current_page: 1,
                    total_pages: 1
                }
            }
        });

    } catch (error) {
        console.error('Get friends leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get friends leaderboard'
        });
    }
});

// GET /api/leaderboard/categories - Get leaderboard by categories
router.get('/categories', optionalAuth, async (req, res) => {
    try {
        const { category = 'xp', timeFrame = 'all', difficulty = null } = req.query;
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);
        const userId = req.user?.id;

        // Validate category
        const validCategories = ['xp', 'quizzes', 'games', 'streak', 'badges'];
        if (!validCategories.includes(category)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid category. Must be: xp, quizzes, games, streak, or badges'
            });
        }

        // Validate time frame
        const validTimeFrames = ['all', 'weekly', 'monthly'];
        if (!validTimeFrames.includes(timeFrame)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid time frame. Must be: all, weekly, or monthly'
            });
        }

        let whereClause = '';
        let orderBy = '';
        let selectFields = 'u.id, u.username, u.level, u.xp, u.avatar_url, u.created_at';

        // Build query based on category and time frame
        switch (category) {
            case 'xp':
                if (timeFrame === 'weekly') {
                    whereClause = 'AND qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL \'7 days\' OR ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL \'7 days\'';
                    selectFields += ', COALESCE(COALESCE(SUM(qa.score), 0) + COALESCE(SUM(ugp.score), 0), 0) as category_score';
                    orderBy = 'category_score DESC';
                } else if (timeFrame === 'monthly') {
                    whereClause = 'AND qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL \'30 days\' OR ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL \'30 days\'';
                    selectFields += ', COALESCE(COALESCE(SUM(qa.score), 0) + COALESCE(SUM(ugp.score), 0), 0) as category_score';
                    orderBy = 'category_score DESC';
                } else {
                    selectFields += ', u.xp as category_score';
                    orderBy = 'u.xp DESC';
                }
                break;

            case 'quizzes':
                if (timeFrame === 'weekly') {
                    whereClause = 'AND qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL \'7 days\'';
                    selectFields += ', COUNT(qa.id) as category_score, COALESCE(AVG(qa.score), 0) as average_score';
                    orderBy = 'category_score DESC, average_score DESC';
                } else if (timeFrame === 'monthly') {
                    whereClause = 'AND qa.completed_at >= CURRENT_TIMESTAMP - INTERVAL \'30 days\'';
                    selectFields += ', COUNT(qa.id) as category_score, COALESCE(AVG(qa.score), 0) as average_score';
                    orderBy = 'category_score DESC, average_score DESC';
                } else {
                    selectFields += ', up.quizzes_completed as category_score';
                    orderBy = 'up.quizzes_completed DESC';
                }
                break;

            case 'games':
                if (timeFrame === 'weekly') {
                    whereClause = 'AND ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL \'7 days\'';
                    selectFields += ', COUNT(ugp.id) as category_score, COALESCE(AVG(ugp.score), 0) as average_score';
                    orderBy = 'category_score DESC, average_score DESC';
                } else if (timeFrame === 'monthly') {
                    whereClause = 'AND ugp.last_played >= CURRENT_TIMESTAMP - INTERVAL \'30 days\'';
                    selectFields += ', COUNT(ugp.id) as category_score, COALESCE(AVG(ugp.score), 0) as average_score';
                    orderBy = 'category_score DESC, average_score DESC';
                } else {
                    selectFields += ', up.games_completed as category_score';
                    orderBy = 'up.games_completed DESC';
                }
                break;

            case 'streak':
                selectFields += ', up.longest_streak as category_score';
                orderBy = 'up.longest_streak DESC';
                break;

            case 'badges':
                selectFields += ', COUNT(ub.id) as category_score';
                orderBy = 'category_score DESC';
                break;
        }

        // Build the main query
        let mainQuery = `
            SELECT ${selectFields}
            FROM users u
            LEFT JOIN user_progress up ON u.id = up.user_id
            LEFT JOIN quiz_attempts qa ON u.id = qa.user_id ${timeFrame !== 'all' ? whereClause : ''}
            LEFT JOIN user_game_progress ugp ON u.id = ugp.user_id ${timeFrame !== 'all' ? whereClause : ''}
            LEFT JOIN user_badges ub ON u.id = ub.user_id
            ${timeFrame !== 'all' ? 'WHERE 1=1 ' + whereClause : ''}
            GROUP BY u.id, up.quizzes_completed, up.games_completed, up.longest_streak, up.total_score, ub.id
            ORDER BY ${orderBy}, u.username ASC
            LIMIT $1 OFFSET $2
        `;

        const leaderboardQuery = await query(mainQuery, [limit, offset]);

        // Get user's rank in this category
        let userRank = null;
        if (userId) {
            const rankQuery = `
                SELECT ROW_NUMBER() OVER (ORDER BY ${orderBy}) as rank
                FROM (
                    SELECT ${selectFields.replace('u.id, u.username, u.level, u.xp, u.avatar_url, u.created_at', 'u.id')}
                    FROM users u
                    LEFT JOIN user_progress up ON u.id = up.user_id
                    LEFT JOIN quiz_attempts qa ON u.id = qa.user_id ${timeFrame !== 'all' ? whereClause : ''}
                    LEFT JOIN user_game_progress ugp ON u.id = ugp.user_id ${timeFrame !== 'all' ? whereClause : ''}
                    LEFT JOIN user_badges ub ON u.id = ub.user_id
                    ${timeFrame !== 'all' ? 'WHERE 1=1 ' + whereClause : ''}
                    GROUP BY u.id, up.quizzes_completed, up.games_completed, up.longest_streak, up.total_score, ub.id
                ) ranked_users
                WHERE u.id = $3
            `;

            try {
                const userRankResult = await query(rankQuery, [...(timeFrame !== 'all' ? [] : []), userId]);
                if (userRankResult.rows.length > 0) {
                    userRank = userRankResult.rows[0].rank;
                }
            } catch (rankError) {
                console.warn('Could not get user rank:', rankError.message);
            }
        }

        // Get total count
        const countQuery = await query(`
            SELECT COUNT(DISTINCT u.id) as total
            FROM users u
            LEFT JOIN quiz_attempts qa ON u.id = qa.user_id ${timeFrame !== 'all' ? whereClause : ''}
            LEFT JOIN user_game_progress ugp ON u.id = ugp.user_id ${timeFrame !== 'all' ? whereClause : ''}
            ${timeFrame !== 'all' ? 'WHERE 1=1 ' + whereClause : ''}
        `);

        const total = parseInt(countQuery.rows[0].total);

        // Format the response
        const leaderboard = leaderboardQuery.rows.map((user, index) => ({
            rank: offset + index + 1,
            user: {
                id: user.id,
                username: user.username,
                level: user.level,
                xp: user.xp,
                avatar_url: user.avatar_url,
                created_at: user.created_at
            },
            category_score: Math.round(user.category_score) || 0,
            additional_stats: user.average_score ? {
                average_score: Math.round(user.average_score)
            } : null,
            is_current_user: userId ? user.id === userId : false
        }));

        res.json({
            success: true,
            data: {
                category,
                time_frame: timeFrame,
                leaderboard,
                user_rank: userRank,
                pagination: {
                    limit,
                    offset,
                    total,
                    has_more: offset + limit < total,
                    current_page: Math.floor(offset / limit) + 1,
                    total_pages: Math.ceil(total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get categories leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get categories leaderboard'
        });
    }
});

module.exports = router;
const express = require('express');
const { query, transaction } = require('../utils/database');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const router = express.Router();

// GET /api/games - List all games
router.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = req.user?.id;

        let gamesQuery;
        if (userId) {
            gamesQuery = await query(
                `SELECT
                    g.id, g.name, g.description, g.difficulty, g.max_score, g.game_type, g.created_at,
                    ugp.score as current_score,
                    ugp.high_score,
                    ugp.times_played,
                    ugp.best_completion_time,
                    ugp.last_played
                 FROM games g
                 LEFT JOIN user_game_progress ugp ON g.id = ugp.game_id AND ugp.user_id = $1
                 ORDER BY g.created_at`,
                [userId]
            );
        } else {
            gamesQuery = await query(
                `SELECT id, name, description, difficulty, max_score, game_type, created_at
                 FROM games
                 ORDER BY created_at`
            );
        }

        res.json({
            success: true,
            data: {
                games: gamesQuery.rows,
                user_authenticated: !!userId
            }
        });

    } catch (error) {
        console.error('Get games error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get games'
        });
    }
});

// GET /api/games/:id - Get game details
router.get('/:id', optionalAuth, async (req, res) => {
    try {
        const gameId = parseInt(req.params.id);
        const userId = req.user?.id;

        if (isNaN(gameId)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid game ID'
            });
        }

        // Get game details
        const gameQuery = await query(
            `SELECT id, name, description, difficulty, max_score, game_type, created_at
             FROM games WHERE id = $1`,
            [gameId]
        );

        if (gameQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Game not found'
            });
        }

        const game = gameQuery.rows[0];

        // Get user progress if authenticated
        let userProgress = null;
        if (userId) {
            const progressQuery = await query(
                `SELECT score, high_score, times_played, best_completion_time, last_played
                 FROM user_game_progress
                 WHERE user_id = $1 AND game_id = $2`,
                [userId, gameId]
            );

            if (progressQuery.rows.length > 0) {
                userProgress = progressQuery.rows[0];
            }
        }

        // Get game config based on game type
        let gameConfig = {};
        switch (game.game_type) {
            case 'password':
                gameConfig = {
                    rounds: 5,
                    time_limit: 180, // 3 minutes
                    score_per_requirement: 20,
                    time_bonus_per_second: 1,
                    requirements: ['length', 'uppercase', 'lowercase', 'numbers', 'special', 'no_common']
                };
                break;
            case 'phishing':
                gameConfig = {
                    rounds: 10,
                    time_limit: 600, // 10 minutes
                    score_per_correct: 10,
                    hints_available: 3
                };
                break;
            case 'network':
                gameConfig = {
                    rounds: 8,
                    time_limit: 300, // 5 minutes
                    score_per_correct: 15,
                    lives: 3
                };
                break;
        }

        res.json({
            success: true,
            data: {
                game,
                user_progress: userProgress,
                config: gameConfig
            }
        });

    } catch (error) {
        console.error('Get game error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get game'
        });
    }
});

// POST /api/games/:id/start - Start a game session
router.post('/:id/start', authenticateToken, async (req, res) => {
    try {
        const gameId = parseInt(req.params.id);
        const userId = req.user.id;

        if (isNaN(gameId)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid game ID'
            });
        }

        // Get game details
        const gameQuery = await query(
            `SELECT id, name, game_type, max_score, difficulty
             FROM games WHERE id = $1`,
            [gameId]
        );

        if (gameQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Game not found'
            });
        }

        const game = gameQuery.rows[0];

        // Generate session ID and start time
        const sessionId = Date.now() + '-' + Math.random().toString(36).substr(2, 9);
        const startTime = new Date().toISOString();

        // Get game-specific data
        let gameData = {};
        switch (game.game_type) {
            case 'password':
                gameData = generatePasswordChallenge();
                break;
            case 'phishing':
                gameData = generatePhishingChallenge();
                break;
            case 'network':
                gameData = generateNetworkChallenge();
                break;
        }

        res.json({
            success: true,
            data: {
                session_id: sessionId,
                start_time: startTime,
                game: {
                    id: game.id,
                    name: game.name,
                    type: game.game_type,
                    max_score: game.max_score,
                    difficulty: game.difficulty
                },
                challenge_data: gameData
            }
        });

    } catch (error) {
        console.error('Start game error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to start game'
        });
    }
});

// POST /api/games/:id/complete - Complete game with score
router.post('/:id/complete', authenticateToken, async (req, res) => {
    try {
        const gameId = parseInt(req.params.id);
        const userId = req.user.id;
        const { session_id, score, completion_time, game_data } = req.body;

        if (isNaN(gameId) || score === undefined || completion_time === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Invalid game completion data'
            });
        }

        // Get game details
        const gameQuery = await query(
            `SELECT id, name, game_type, max_score
             FROM games WHERE id = $1`,
            [gameId]
        );

        if (gameQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Game not found'
            });
        }

        const game = gameQuery.rows[0];

        // Validate score doesn't exceed maximum
        const finalScore = Math.min(score, game.max_score);

        // Calculate XP earned (1 XP per 10 score points)
        const xpGained = Math.floor(finalScore / 10);

        // Update user progress and game completion in transaction
        const result = await transaction(async (client) => {
            // Update or insert user game progress
            const progressResult = await client.query(
                `INSERT INTO user_game_progress (user_id, game_id, score, high_score, times_played, best_completion_time, last_played)
                 VALUES ($1, $2, $3, $3, 1, $4, CURRENT_TIMESTAMP)
                 ON CONFLICT (user_id, game_id) DO UPDATE SET
                 score = GREATEST(user_game_progress.score, $3),
                 high_score = GREATEST(user_game_progress.high_score, $3),
                 times_played = user_game_progress.times_played + 1,
                 best_completion_time = CASE
                     WHEN $4 > 0 AND (user_game_progress.best_completion_time IS NULL OR $4 < user_game_progress.best_completion_time)
                     THEN $4
                     ELSE user_game_progress.best_completion_time
                 END,
                 last_played = CURRENT_TIMESTAMP
                 RETURNING score, high_score, times_played, best_completion_time`,
                [userId, gameId, finalScore, completion_time]
            );

            // Update user progress
            await client.query(
                `UPDATE user_progress
                 SET games_completed = games_completed + 1,
                     total_score = total_score + $1,
                     current_streak = current_streak + 1,
                     longest_streak = GREATEST(longest_streak, current_streak + 1),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $2`,
                [finalScore, userId]
            );

            // Update user XP and potentially level
            const xpResult = await client.query(
                `UPDATE users
                 SET xp = xp + $1,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2
                 RETURNING xp, level`,
                [xpGained, userId]
            );

            // Check for level up
            const currentXP = xpResult.rows[0].xp;
            const currentLevel = xpResult.rows[0].level;
            let newLevel = currentLevel;

            // Level calculation: 100 XP * level * 1.1^(level-1)
            let xpForNextLevel = 100;
            for (let level = 1; level < currentLevel + 1; level++) {
                xpForNextLevel = Math.floor(100 * level * Math.pow(1.1, level - 1));
            }

            if (currentXP >= xpForNextLevel) {
                newLevel = currentLevel + 1;
                await client.query(
                    `UPDATE users SET level = $1 WHERE id = $2`,
                    [newLevel, userId]
                );
            }

            return {
                progress: progressResult.rows[0],
                xp_gained: xpGained,
                new_level: newLevel,
                level_up: newLevel > currentLevel
            };
        });

        // Check for badge awards
        const badges = await checkAndAwardBadges(userId, 'game_complete', {
            gameId,
            score: finalScore,
            game_type: game.game_type,
            times_played: result.progress.times_played
        });

        res.json({
            success: true,
            message: result.level_up ? `Level up! You reached level ${result.new_level}` : 'Game completed successfully',
            data: {
                score: finalScore,
                high_score: result.progress.high_score,
                times_played: result.progress.times_played,
                best_completion_time: result.progress.best_completion_time,
                xp_gained: result.xp_gained,
                new_level: result.new_level,
                level_up: result.level_up,
                badges_earned: badges
            }
        });

    } catch (error) {
        console.error('Complete game error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to complete game'
        });
    }
});

// GET /api/games/:id/leaderboard - Get game leaderboard
router.get('/:id/leaderboard', async (req, res) => {
    try {
        const gameId = parseInt(req.params.id);
        const limit = parseInt(req.query.limit) || 10;
        const offset = parseInt(req.query.offset) || 0;

        if (isNaN(gameId)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid game ID'
            });
        }

        // Validate limit
        if (limit > 50 || limit < 1) {
            return res.status(400).json({
                success: false,
                error: 'Limit must be between 1 and 50'
            });
        }

        // Get leaderboard
        const leaderboardQuery = await query(
            `SELECT
                ROW_NUMBER() OVER (ORDER BY ugp.high_score DESC, ugp.last_played ASC) as rank,
                u.id, u.username, u.level, u.xp,
                ugp.high_score, ugp.times_played, ugp.best_completion_time,
                ugp.last_played
             FROM user_game_progress ugp
             JOIN users u ON ugp.user_id = u.id
             WHERE ugp.game_id = $1 AND ugp.high_score > 0
             ORDER BY ugp.high_score DESC, ugp.last_played ASC
             LIMIT $2 OFFSET $3`,
            [gameId, limit, offset]
        );

        // Get user's rank if authenticated
        let userRank = null;
        if (req.user) {
            const userRankQuery = await query(
                `SELECT
                    ROW_NUMBER() OVER (ORDER BY high_score DESC, last_played ASC) as rank
                 FROM user_game_progress
                 WHERE game_id = $1 AND high_score > 0
                 HAVING user_id = $2
                 ORDER BY high_score DESC, last_played ASC
                 LIMIT 1`,
                [gameId, req.user.id]
            );

            if (userRankQuery.rows.length > 0) {
                userRank = userRankQuery.rows[0].rank;
            }
        }

        // Get total entries count
        const countQuery = await query(
            `SELECT COUNT(*) as total
             FROM user_game_progress
             WHERE game_id = $1 AND high_score > 0`,
            [gameId]
        );

        const total = parseInt(countQuery.rows[0].total);

        res.json({
            success: true,
            data: {
                leaderboard: leaderboardQuery.rows,
                user_rank: userRank,
                pagination: {
                    limit,
                    offset,
                    total,
                    has_more: offset + limit < total
                }
            }
        });

    } catch (error) {
        console.error('Get leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get leaderboard'
        });
    }
});

// Helper functions for game challenges
function generatePasswordChallenge() {
    const requirements = [
        { type: 'length', description: 'At least 8 characters', hint: 'Add more characters' },
        { type: 'uppercase', description: 'Include uppercase letters', hint: 'Add capital letters (A-Z)' },
        { type: 'lowercase', description: 'Include lowercase letters', hint: 'Add small letters (a-z)' },
        { type: 'numbers', description: 'Include numbers', hint: 'Add digits (0-9)' },
        { type: 'special', description: 'Include special characters', hint: 'Add symbols (!@#$%^&*)' },
        { type: 'no_common', description: 'Avoid common words', hint: 'Avoid dictionary words' }
    ];

    const rounds = [];
    for (let i = 0; i < 5; i++) {
        const roundRequirements = requirements.slice(0, Math.floor(Math.random() * 4) + 3);
        rounds.push({
            round: i + 1,
            requirements: roundRequirements,
            time_limit: 30 // seconds per round
        });
    }

    return {
        rounds,
        total_rounds: 5,
        common_passwords: ['password', '123456', 'qwerty', 'admin', 'letmein']
    };
}

function generatePhishingChallenge() {
    const emails = [
        {
            id: 1,
            subject: 'URGENT: Your Account Will Be Suspended',
            sender: 'security@appIe.com', // Note the 'I' instead of 'l'
            content: 'Click here immediately to verify your account or it will be suspended permanently!',
            is_phishing: true,
            indicators: ['Suspicious sender domain', 'Urgent language', 'Generic greeting']
        },
        {
            id: 2,
            subject: 'Your Monthly Statement is Ready',
            sender: 'notifications@bankofamerica.com',
            content: 'Your monthly bank statement is ready for viewing. Please log in to your secure account.',
            is_phishing: false,
            indicators: []
        },
        {
            id: 3,
            subject: 'You Won a $1000 Gift Card!',
            sender: 'winner@amazom-prizes.com', // Note the 'o' instead of 'a'
            content: 'Congratulations! You have been selected to receive a $1000 Amazon gift card. Click here to claim now!',
            is_phishing: true,
            indicators: ['Too good to be true', 'Suspicious sender domain', 'Urgent call to action']
        },
        {
            id: 4,
            subject: 'Security Update Required',
            sender: 'security@.microsoft.com',
            content: 'A security update is available for your account. Please review and install at your convenience.',
            is_phishing: false,
            indicators: []
        },
        {
            id: 5,
            subject: 'Verify Your PayPal Account',
            sender: 'service@paypal-security.info', // Unusual domain
            content: 'Your account has been limited. Click here to verify your identity and restore full access.',
            is_phishing: true,
            indicators: ['Unusual domain', 'Account threat language', 'Immediate action required']
        }
    ];

    // Shuffle emails
    const shuffled = [...emails].sort(() => Math.random() - 0.5);
    return {
        emails: shuffled.slice(0, 10),
        total_rounds: 10
    };
}

function generateNetworkChallenge() {
    const scenarios = [
        {
            id: 1,
            type: 'malware',
            description: 'A user reports their computer is running very slow and showing pop-up ads.',
            correct_action: 'Run antivirus scan and remove malware',
            wrong_actions: ['Ignore the issue', 'Restart computer', 'Click on pop-ups'],
            difficulty: 'easy'
        },
        {
            id: 2,
            type: 'firewall',
            description: 'You notice unusual network traffic from an internal IP address.',
            correct_action: 'Block the IP and investigate the source',
            wrong_actions: ['Allow all traffic', 'Shut down the network', 'Ignore the traffic'],
            difficulty: 'medium'
        },
        {
            id: 3,
            type: 'phishing_defense',
            description: 'An employee receives an email asking for login credentials.',
            correct_action: 'Report as phishing and delete the email',
            wrong_actions: ['Provide the credentials', 'Forward to colleagues', 'Reply asking for more info'],
            difficulty: 'easy'
        }
    ];

    const rounds = [];
    for (let i = 0; i < 8; i++) {
        const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
        rounds.push({
            ...scenario,
            round: i + 1,
            options: [scenario.correct_action, ...scenario.wrong_actions].sort(() => Math.random() - 0.5)
        });
    }

    return {
        rounds,
        total_rounds: 8
    };
}

// Badge checking function (simplified version)
async function checkAndAwardBadges(userId, action, data) {
    // This would integrate with the badge system
    // For now, return empty array
    return [];
}

module.exports = router;
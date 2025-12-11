const express = require('express');
const mongoose = require('mongoose');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const Game = require('../model/Game');
const UserGameProgress = require('../model/UserGameProgress');
const Badge = require('../model/Badge');

const router = express.Router();

// GET /api/games - List all games
router.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = req.user?.id;
        
        let games = await Game.findActive().lean();
        
        // If user is logged in, attach their progress
        if (userId) {
            // Get user's progress for these games
            const progress = await UserGameProgress.find({ userId }).lean();
            
            // Create a map for faster lookup
            const progressMap = {};
            progress.forEach(p => {
                progressMap[p.gameId.toString()] = p;
            });
            
            // Merge data
            games = games.map(g => ({
                ...g,
                current_score: progressMap[g._id]?.score || 0,
                high_score: progressMap[g._id]?.highScore || 0,
                times_played: progressMap[g._id]?.timesPlayed || 0,
                best_completion_time: progressMap[g._id]?.bestCompletionTime || 0,
                last_played: progressMap[g._id]?.lastPlayed || null
            }));
        }

        res.json({
            success: true,
            data: {
                games,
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
        const gameId = req.params.id;
        const userId = req.user?.id;

        if (!mongoose.Types.ObjectId.isValid(gameId)) {
             return res.status(400).json({ success: false, error: 'Invalid game ID' });
        }

        const game = await Game.findById(gameId).lean();
        if (!game) {
            return res.status(404).json({ success: false, error: 'Game not found' });
        }

        // Get user progress if authenticated
        let userProgress = null;
        if (userId) {
            userProgress = await UserGameProgress.findOne({ userId, gameId }).lean();
        }

        res.json({
            success: true,
            data: {
                game,
                user_progress: userProgress,
                config: game.gameConfig || {}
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
        const gameId = req.params.id;
        const userId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(gameId)) {
             return res.status(400).json({ success: false, error: 'Invalid game ID' });
        }

        const game = await Game.findById(gameId);
        if (!game) {
            return res.status(404).json({ success: false, error: 'Game not found' });
        }

        // Generate session ID
        const sessionId = Date.now() + '-' + Math.random().toString(36).substr(2, 9);
        const startTime = new Date();

        // Get or create progress
        let progress = await UserGameProgress.findOne({ userId, gameId });
        if (!progress) {
            progress = new UserGameProgress({ userId, gameId });
        }
        
        // Start session in progress model
        await progress.startSession(sessionId, game.difficulty); 

        let gameData = {};
        switch (game.gameType) {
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
                    id: game._id,
                    name: game.name,
                    type: game.gameType,
                    max_score: game.maxScore,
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
        const gameId = req.params.id;
        const userId = req.user._id;
        const { session_id, score, completion_time, game_data } = req.body;

        if (!mongoose.Types.ObjectId.isValid(gameId) || score === undefined) {
             return res.status(400).json({ success: false, error: 'Invalid completion data' });
        }

        const game = await Game.findById(gameId);
        if (!game) {
            return res.status(404).json({ success: false, error: 'Game not found' });
        }

        const finalScore = Math.min(score, game.maxScore);

        const progress = await UserGameProgress.findOne({ userId, gameId });
        if (!progress) {
            return res.status(404).json({ success: false, error: 'No active game progress found' });
        }
        
        // Use model method to complete session
        await progress.completeSession(session_id, finalScore, completion_time);

        // Update User XP manually (as hooks don't do it directly)
        const User = mongoose.model('User');
        const user = await User.findById(userId);
        const xpGained = Math.floor(finalScore / 10);
        const { levelUp, newLevel } = await user.addXP(xpGained);

        // Update UserProgress (Global Stats)
        const UserProgress = mongoose.model('UserProgress');
        let userProgress = await UserProgress.findOne({ userId });
        if (userProgress) {
            await userProgress.updateGameCompletion(finalScore, game.difficulty || 'medium');
        }

        // Fetch earned badges
        const earnedBadges = await Badge.checkAndAwardBadges(userId, 'game_complete', {
            gameId,
            score: finalScore,
            game_type: game.gameType,
            times_played: progress.timesPlayed
        });

        res.json({
            success: true,
            message: levelUp ? `Level up! You reached level ${newLevel}` : 'Game completed successfully',
            data: {
                score: finalScore,
                high_score: progress.highScore,
                times_played: progress.timesPlayed,
                best_completion_time: progress.bestCompletionTime,
                xp_gained: xpGained,
                new_level: newLevel,
                level_up: levelUp,
                badges_earned: earnedBadges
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
        const gameId = req.params.id;
        const limit = parseInt(req.query.limit) || 10;
        
        if (!mongoose.Types.ObjectId.isValid(gameId)) {
             return res.status(400).json({ success: false, error: 'Invalid game ID' });
        }

        const leaderboard = await UserGameProgress.getGameLeaderboard(gameId, limit);
        
        // Find user rank
        let userRank = null;
        if (req.user) {
            // Placeholder for rank
        }

        res.json({
            success: true,
            data: {
                leaderboard,
                user_rank: userRank
            }
        });

    } catch (error) {
        console.error('Leaderboard error:', error);
        res.status(500).json({ success: false, error: 'Failed' });
    }
});

module.exports = router;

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

    // Shuffle options logic needs to be inside the loop
    const rounds = [];
    for (let i = 0; i < 8; i++) {
        const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
        const allOptions = [scenario.correct_action, ...scenario.wrong_actions];
        // Shuffle options
        for (let j = allOptions.length - 1; j > 0; j--) {
            const k = Math.floor(Math.random() * (j + 1));
            [allOptions[j], allOptions[k]] = [allOptions[k], allOptions[j]];
        }
        
        rounds.push({
            ...scenario,
            round: i + 1,
            options: allOptions
        });
    }

    return {
        rounds,
        total_rounds: 8
    };
}
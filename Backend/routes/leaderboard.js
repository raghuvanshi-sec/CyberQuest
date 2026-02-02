const express = require('express');
const router = express.Router();
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const { optionalAuth, authenticateToken } = require('../middleware/auth');

// GET /api/leaderboard/global - Get global leaderboard
router.get('/global', optionalAuth, async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);
        const userId = req.user?.id;

        // Get total count
        const total = await User.countDocuments({ isActive: true });

        // Get leaderboard data
        const users = await User.find({ isActive: true })
            .sort({ xp: -1, level: -1, createdAt: 1 })
            .skip(offset)
            .limit(limit)
            .select('username level xp avatarUrl createdAt');

        // Format response
        const leaderboard = users.map((user, index) => {
            const currentGlobalRank = offset + index + 1;
            return {
                rank: currentGlobalRank,
                user: {
                    id: user._id,
                    username: user.username,
                    level: user.level,
                    xp: user.xp,
                    avatar_url: user.avatarUrl,
                    created_at: user.createdAt,
                    rank_info: user.getRankInfo(currentGlobalRank) // Pass global rank for Legendary sub-tiers
                },
                is_current_user: userId ? user._id.toString() === userId.toString() : false
            };
        });

        let userRank = null;
        if (userId) {
            // Find user rank (expensive operation, simplified for now)
            // Count users with more XP than current user
            const currentUser = await User.findById(userId);
            if (currentUser) {
                const count = await User.countDocuments({
                    isActive: true,
                    xp: { $gt: currentUser.xp }
                });
                userRank = count + 1;
            }
        }

        res.json({
            success: true,
            data: {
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
        console.error('Get global leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get global leaderboard'
        });
    }
});

module.exports = router;
const express = require('express');
const mongoose = require('mongoose');
const Badge = require('../model/Badge');
const UserBadge = require('../model/UserBadge');
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// GET /api/badges - List all badges with user's status
router.get('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        console.log('Fetching badges for user:', userId);

        // Get all badges

        const allBadges = await Badge.find({ isActive: true }).sort({ category: 1, requirementValue: 1 });

        // Get user's earned badges
        const userBadges = await UserBadge.find({ userId });
        const earnedBadgeIds = new Set(userBadges.map(ub => ub.badgeId.toString()));

        // Process badges to include earned status
        const processedBadges = allBadges.map(badge => {
            const userBadge = userBadges.find(ub => ub.badgeId.toString() === badge._id.toString());
            return {
                _id: badge._id,
                name: badge.name,
                description: badge.description,
                iconName: badge.iconName,
                category: badge.category,
                rarity: badge.rarity || 'common',
                xpReward: badge.xpReward,
                earned: earnedBadgeIds.has(badge._id.toString()),
                earnedDate: userBadge ? userBadge.earnedDate : null
            };
        });

        // Calculate statistics
        const totalBadges = allBadges.length;
        const earnedCount = userBadges.length;

        res.json({
            success: true,
            data: {
                badges: processedBadges,
                statistics: {
                    total: totalBadges,
                    earned: earnedCount,
                    completion: totalBadges > 0 ? Math.round((earnedCount / totalBadges) * 100) : 0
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

// GET /api/badges/user - Get only user's earned badges
router.get('/user', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        const earnedBadges = await UserBadge.find({ userId })
            .populate('badgeId')
            .sort({ earnedDate: -1 });

        res.json({
            success: true,
            data: {
                badges: earnedBadges.map(ub => ({
                    ...ub.toObject(),
                    badge: ub.badgeId // Flattener might be preferred by frontend, but keeping structure separate is cleaner
                }))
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

// POST /api/badges/check - Check for new badges (Triggered by events)
router.post('/check', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { action, data } = req.body; // e.g., action='quiz_complete', data={ score: 100 }

        if (!action) {
            return res.status(400).json({ success: false, error: 'Action required' });
        }

        const newBadges = await Badge.checkAndAwardBadges(userId, action, data);

        res.json({
            success: true,
            data: {
                newBadges,
                count: newBadges.length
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

module.exports = router;
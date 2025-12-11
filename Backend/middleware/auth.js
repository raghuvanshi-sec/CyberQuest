const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');

// JWT token verification middleware
const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.cookie || req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                error: 'Access token required'
            });
        }

        // Extract token from cookie or Authorization header
        const tokenMatch = authHeader.match(/token=([^;]+)/);
        const bearerMatch = authHeader.match(/Bearer\s+(.+)/);

        const token = tokenMatch?.[1] || bearerMatch?.[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                error: 'Access token required'
            });
        }

        // Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

        // Get user from database (Mongoose)
        const user = await User.findById(decoded.userId || decoded.id); // Handle both typical payload types

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'User not found'
            });
        }

        // Check if password changed after token was issued
        if (decoded.lastPasswordChange) {
            // Optional: Implement password change invalidation logic
        }

        // Get user progress
        let progress = await UserProgress.findOne({ userId: user._id });

        if (!progress) {
             progress = {
                quizzesCompleted: 0,
                gamesCompleted: 0,
                totalScore: 0,
                currentStreak: 0,
                longestStreak: 0,
                lastActive: null,
                updateQuizCompletion: () => {}, 
                updateGameCompletion: () => {}
             };
        } else {
             // Update last active
             progress.lastActive = new Date();
             await progress.save().catch(err => console.error('Error updating lastActive:', err));
        }

        // Attach user and progress to request object
        req.user = user;
        req.userProgress = progress;
        next();

    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                error: 'Invalid token'
            });
        }

        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                error: 'Token expired'
            });
        }

        console.error('Authentication error:', error);
        return res.status(500).json({
            success: false,
            error: 'Authentication error'
        });
    }
};

// Admin access middleware
const requireAdmin = (req, res, next) => {
    if (!req.user || !req.user.isAdmin) { 
        return res.status(403).json({
            success: false,
            error: 'Admin access required'
        });
    }
    next();
};

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.cookie || req.headers.authorization;

        if (!authHeader) {
            return next();
        }

        const tokenMatch = authHeader.match(/token=([^;]+)/);
        const bearerMatch = authHeader.match(/Bearer\s+(.+)/);

        const token = tokenMatch?.[1] || bearerMatch?.[1];

        if (!token) {
            return next();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        const user = await User.findById(decoded.userId || decoded.id);
        
        if (user) {
            let progress = await UserProgress.findOne({ userId: user._id });
            if (!progress) {
                progress = {
                    quizzesCompleted: 0,
                    gamesCompleted: 0,
                    totalScore: 0,
                    currentStreak: 0,
                    longestStreak: 0,
                    lastActive: null
                };
            }
            req.user = user;
            req.userProgress = progress;
        }

        next();

    } catch (error) {
        // Don't fail on authentication errors for optional auth
        next();
    }
};

// Rate limiting middleware for specific user
const userRateLimit = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
    const requests = new Map();

    return (req, res, next) => {
        if (!req.user) {
            return next();
        }

        const userId = req.user.id;
        const now = Date.now();
        const windowStart = now - windowMs;

        // Clean old entries
        if (requests.has(userId)) {
            requests.set(userId, requests.get(userId).filter(time => time > windowStart));
        } else {
            requests.set(userId, []);
        }

        const userRequests = requests.get(userId);

        if (userRequests.length >= maxRequests) {
            return res.status(429).json({
                success: false,
                error: 'Too many requests, please try again later'
            });
        }

        userRequests.push(now);
        next();
    };
};

// Check if user has earned a specific badge
const hasBadge = async (userId, badgeRequirementType) => {
    try {
        const Badge = mongoose.model('Badge');
        const UserBadge = mongoose.model('UserBadge'); // Assuming UserBadge model exists/loaded
        
        // Find Badge IDs with this requirement type
        const badges = await Badge.find({ requirementType: badgeRequirementType }).select('_id');
        const badgeIds = badges.map(b => b._id);
        
        if (badgeIds.length === 0) return false;
        
        const count = await UserBadge.countDocuments({
            userId,
            badgeId: { $in: badgeIds }
        });
        
        return count > 0;
    } catch (e) {
        console.error('hasBadge check failed:', e);
        return false;
    }
};

// Generate JWT token
const generateToken = (user) => {
    return jwt.sign(
        {
            userId: user._id, 
            username: user.username,
            lastPasswordChange: user.updatedAt
        },
        process.env.JWT_SECRET || 'your-secret-key',
        {
            expiresIn: '24h',
            issuer: 'cyberquest'
        }
    );
};

// Generate refresh token
const generateRefreshToken = (user) => {
    return jwt.sign(
        {
            userId: user._id,
            type: 'refresh'
        },
        process.env.JWT_SECRET || 'your-secret-key',
        {
            expiresIn: '7d',
            issuer: 'cyberquest'
        }
    );
};

module.exports = {
    authenticateToken,
    requireAdmin,
    optionalAuth,
    userRateLimit,
    hasBadge,
    generateToken,
    generateRefreshToken
};
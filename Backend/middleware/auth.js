const jwt = require('jsonwebtoken');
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
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Get user from database
        // Assuming the JWT payload has 'userId' which is the _id in MongoDB
        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'User not found or token expired'
            });
        }

        // Check if password changed after token was issued
        // updated_at might be a Date object or string
        if (decoded.lastPasswordChange) {
            const lastChange = new Date(decoded.lastPasswordChange).getTime();
            const userUpdate = new Date(user.updatedAt).getTime();
            // If user updated password after token issue (allow some time skew)
            if (userUpdate > lastChange + 1000) { 
                 return res.status(401).json({
                    success: false,
                    error: 'Password changed, please login again'
                });
            }
        }

        // Get user progress
        let progress = await UserProgress.findOne({ userId: user._id });
        
        if (!progress) {
             // Create default if missing (resilience)
            progress = {
                quizzesCompleted: 0,
                gamesCompleted: 0,
                totalScore: 0,
                currentStreak: 0,
                longestStreak: 0,
                lastActive: new Date()
            };
        } else {
             // Update last active
             progress.lastActive = new Date();
             await progress.save();
        }

        user.progress = progress;

        // Attach user to request object
        req.user = user;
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
    if (!req.user || !req.user.is_admin) {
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

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.userId);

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
            user.progress = progress;
            req.user = user;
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
    const Badge = require('../model/Badge');
    const result = await Badge.findOne({
        userId: userId, 
        requirementType: badgeRequirementType
        // Note: This logic seems flawed in original code too, usually checking UserBadge.
        // But adhering to the apparent intent of checking if a user has a badge type.
        // Mongoose doesn't support JOINs like SQL. 
        // We need to check UserBadge model.
    });
    
    // Correct way: Check UserBadge
    const UserBadge = require('../model/UserBadge');
    // We need to find the badge IDs that match the requirement type first
    const badgeIds = await Badge.find({ requirementType: badgeRequirementType }).distinct('_id');
    
    const count = await UserBadge.countDocuments({
        userId: userId,
        badgeId: { $in: badgeIds }
    });

    return count > 0;
};

// Generate JWT token
const generateToken = (user) => {
    return jwt.sign(
        {
            userId: user._id,
            username: user.username,
            lastPasswordChange: user.updatedAt
        },
        process.env.JWT_SECRET,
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
            userId: user.id,
            type: 'refresh'
        },
        process.env.JWT_SECRET,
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
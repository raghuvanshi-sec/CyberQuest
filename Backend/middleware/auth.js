const jwt = require('jsonwebtoken');
const { query } = require('../utils/database');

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
        const userQuery = await query(
            `SELECT id, username, email, level, xp, avatar_url, is_admin, created_at
             FROM users WHERE id = $1 AND updated_at > $2`,
            [decoded.userId, decoded.lastPasswordChange]
        );

        if (userQuery.rows.length === 0) {
            return res.status(401).json({
                success: false,
                error: 'User not found or token expired'
            });
        }

        const user = userQuery.rows[0];

        // Get user progress
        const progressQuery = await query(
            `SELECT quizzes_completed, games_completed, total_score, current_streak, longest_streak, last_active
             FROM user_progress WHERE user_id = $1`,
            [user.id]
        );

        user.progress = progressQuery.rows[0] || {
            quizzes_completed: 0,
            games_completed: 0,
            total_score: 0,
            current_streak: 0,
            longest_streak: 0,
            last_active: null
        };

        // Update last active timestamp
        await query(
            `UPDATE user_progress SET last_active = CURRENT_TIMESTAMP
             WHERE user_id = $1`,
            [user.id]
        );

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

        const userQuery = await query(
            `SELECT id, username, email, level, xp, avatar_url, is_admin, created_at
             FROM users WHERE id = $1 AND updated_at > $2`,
            [decoded.userId, decoded.lastPasswordChange]
        );

        if (userQuery.rows.length > 0) {
            const user = userQuery.rows[0];

            const progressQuery = await query(
                `SELECT quizzes_completed, games_completed, total_score, current_streak, longest_streak, last_active
                 FROM user_progress WHERE user_id = $1`,
                [user.id]
            );

            user.progress = progressQuery.rows[0] || {
                quizzes_completed: 0,
                games_completed: 0,
                total_score: 0,
                current_streak: 0,
                longest_streak: 0,
                last_active: null
            };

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
    const result = await query(
        `SELECT COUNT(*) as count
         FROM user_badges ub
         JOIN badges b ON ub.badge_id = b.id
         WHERE ub.user_id = $1 AND b.requirement_type = $2`,
        [userId, badgeRequirementType]
    );

    return result.rows[0].count > 0;
};

// Generate JWT token
const generateToken = (user) => {
    return jwt.sign(
        {
            userId: user.id,
            username: user.username,
            lastPasswordChange: user.updated_at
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
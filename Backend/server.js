const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const passport = require('passport');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const http = require('http');
const { Server } = require('socket.io');

// Import MongoDB connection
const { connect, healthCheck } = require('./utils/database');

// Register all Mongoose models
require('./model/index');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const gamesRoutes = require('./routes/games');
const quizzesRoutes = require('./routes/quizzes');
const toolsRoutes = require('./routes/tools');
const badgesRoutes = require('./routes/badges');
const leaderboardRoutes = require('./routes/leaderboard');
const chatRoutes = require('./routes/chat');

// Initialize Passport
require('./config/passport');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

// Make io accessible to our router
app.set('io', io);

// Socket.io connection handler
io.on('connection', (socket) => {
    // console.log('User connected:', socket.id);
    
    socket.on('disconnect', () => {
        // console.log('User disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            scriptSrcAttr: ["'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "http://localhost:3000", "ws://localhost:3000"] // Allow WS
        },
    },
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use('/api/', limiter);

// More restrictive rate limiting for auth routes
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // limit each IP to 50 auth requests per windowMs
    message: {
        error: 'Too many authentication attempts, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// General middleware
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Initialize Passport Middleware
app.use(passport.initialize());

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../frontend/public'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
            res.setHeader('Content-Type', 'text/html');
        }
        if (filePath.endsWith('.css')) {
            res.setHeader('Content-Type', 'text/css');
        }
        if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript');
        }
    }
}));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Serve CSS files with correct MIME type
app.use('/css', express.static(path.join(__dirname, '../frontend/css'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.css')) {
            res.setHeader('Content-Type', 'text/css');
        }
    }
}));

// Serve JS files with correct MIME type
app.use('/js', express.static(path.join(__dirname, '../frontend/js'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript');
        }
    }
}));

// API routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/games', gamesRoutes);
app.use('/api/quizzes', quizzesRoutes);
app.use('/api/tools', toolsRoutes);
app.use('/api/badges', badgesRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/chat', chatRoutes);

// Health check endpoint
app.get('/api/health', async (req, res) => {
    try {
        const dbHealth = await healthCheck();
        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            database: dbHealth
        });
    } catch (error) {
        res.status(500).json({
            status: 'ERROR',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            database: { status: 'error', error: error.message }
        });
    }
});

// Serve frontend routes - serve index.html for all non-API routes
app.use((req, res, next) => {
    // Only serve index.html for non-API routes
    if (!req.path.startsWith('/api/')) {
        // Check if the path has a file extension (e.g., .html, .js, .css)
        if (path.extname(req.path)) {
            // Let express.static handle files with extensions
            return next();
        }
        // Route without extension - serve index.html for SPA routing
        res.setHeader('Content-Type', 'text/html');
        res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
    } else {
        // API route that doesn't exist - return 404
        res.status(404).json({
            success: false,
            error: 'API endpoint not found'
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);

    // Handle JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            error: 'Invalid token'
        });
    }

    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            error: 'Token expired'
        });
    }

    // Handle validation errors
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            error: 'Invalid JSON format'
        });
    }

    // Default error
    res.status(err.status || 500).json({
        success: false,
        error: err.message || 'Internal server error'
    });
});

const startServer = async () => {
    try {
        // Connect to MongoDB first
        await connect();
        console.log('✅ Database connected successfully');

        server.listen(PORT, () => {
            console.log(`🚀 CyberQuest server running on port ${PORT}`);
            console.log(`📡 API available at http://localhost:${PORT}/api`);
            console.log(`🌐 Frontend available at http://localhost:${PORT}`);
            console.log(`💾 Database: MongoDB`);
            console.log(`⚡ Socket.io initialized`);
        });

        // Graceful shutdown
        process.on('SIGTERM', () => {
            console.log('SIGTERM received, shutting down gracefully');
            server.close(async () => {
                console.log('🔌 Database connection closed');
                process.exit(0);
            });
        });

        process.on('SIGINT', () => {
            console.log('SIGINT received, shutting down gracefully');
            server.close(async () => {
                console.log('🔌 Database connection closed');
                process.exit(0);
            });
        });

        return server;
    } catch (error) {
        console.error('❌ Failed to start server:', error.message);
        process.exit(1);
    }
};

// Start the server
startServer();

module.exports = app;
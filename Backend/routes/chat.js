const express = require('express');
const {body, validationResult} = require('express-validator');
const rateLimit = require('express-rate-limit');
const aiService = require('../utils/ai-service');

const router = express.Router();

// Rate limiting for chat (prevent abuse)
const chatLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 10, // 10 messages per minute
    message: {
        success: false,
        error: 'Too many messages. Please wait a moment before sending more.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Validation rules
const messageValidation = [
    body('message')
        .trim()
        .isLength({ min: 1, max: 1000 })
        .withMessage('Message must be between 1 and 1000 characters'),
    body('provider')
        .isIn(['gemini', 'gpt', 'claude'])
        .withMessage('Invalid AI provider'),
    body('history')
        .optional()
        .isArray()
        .withMessage('History must be an array')
];

// POST /api/chat/message - Send message to AI
router.post('/message', chatLimiter, messageValidation, async (req, res) => {
    try {
        // Check validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { message, provider, history = [] } = req.body;

        // Limit history to last 10 messages to avoid token limits
        const limitedHistory = history.slice(-10);

        // Get AI response
        const response = await aiService.chat(provider, message, limitedHistory);

        if (response.success) {
            res.json({
                success: true,
                data: {
                    message: response.message,
                    provider: response.provider,
                    model: response.model
                }
            });
        } else {
            res.status(500).json({
                success: false,
                error: response.error || 'AI service error'
            });
        }

    } catch (error) {
        console.error('Chat endpoint error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to process chat message'
        });
    }
});

// POST /api/chat/stream - Stream message from AI
router.post('/stream', chatLimiter, messageValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, error: 'Validation failed' });
        }

        const { message, provider, history = [] } = req.body;
        const limitedHistory = history.slice(-10);

        // Set Headers for SSE
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        try {
            for await (const chunk of aiService.streamChat(provider, message, limitedHistory)) {
                res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
            }
            res.write('data: [DONE]\n\n');
            res.end();
        } catch (streamError) {
            console.error('Streaming error:', streamError);
            res.write(`data: ${JSON.stringify({ error: 'Stream error' })}\n\n`);
            res.end();
        }

    } catch (error) {
        // Only if headers strictly not sent, but for SSE usually we just fail the request
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Internal server error' });
        }
    }
});

// GET /api/chat/providers - Get available AI providers
router.get('/providers', (req, res) => {
    try {
        const providers = aiService.getAvailableProviders();
        res.json({
            success: true,
            data: {
                providers,
                default: 'gemini'
            }
        });
    } catch (error) {
        console.error('Get providers error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get AI providers'
        });
    }
});

module.exports = router;

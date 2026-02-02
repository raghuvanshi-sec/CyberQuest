const express = require('express');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const ToolUsage = require('../model/ToolUsage');
const SecurityScore = require('../model/SecurityScore');
const { optionalAuth } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for password generation (more restrictive)
const passwordGeneratorLimit = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // limit each IP to 10 password generations per minute
    message: {
        success: false,
        error: 'Too many password generation requests, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

const hashGeneratorLimit = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // limit each IP to 30 hash generations per minute
    message: {
        success: false,
        error: 'Too many hash generation requests, please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// Validation rules
const passwordGenerationValidation = [
    body('length')
        .optional()
        .isInt({ min: 8, max: 128 })
        .withMessage('Password length must be between 8 and 128 characters'),
    body('includeUppercase')
        .optional()
        .isBoolean()
        .withMessage('includeUppercase must be a boolean'),
    body('includeLowercase')
        .optional()
        .isBoolean()
        .withMessage('includeLowercase must be a boolean'),
    body('includeNumbers')
        .optional()
        .isBoolean()
        .withMessage('includeNumbers must be a boolean'),
    body('includeSymbols')
        .optional()
        .isBoolean()
        .withMessage('includeSymbols must be a boolean'),
    body('excludeSimilar')
        .optional()
        .isBoolean()
        .withMessage('excludeSimilar must be a boolean')
];

const hashGenerationValidation = [
    body('text')
        .notEmpty()
        .withMessage('Text to hash is required')
        .isLength({ max: 1000 })
        .withMessage('Text cannot exceed 1000 characters'),
    body('algorithm')
        .optional()
        .isIn(['sha256', 'sha512', 'md5'])
        .withMessage('Algorithm must be sha256, sha512, or md5')
];

// POST /api/tools/generate-password - Generate secure password
router.post('/generate-password', passwordGeneratorLimit, passwordGenerationValidation, async (req, res) => {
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

        const {
            length = 16,
            includeUppercase = true,
            includeLowercase = true,
            includeNumbers = true,
            includeSymbols = true,
            excludeSimilar = false
        } = req.body;

        // Character sets
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const lowercase = 'abcdefghijklmnopqrstuvwxyz';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        const similar = 'il1Lo0O';

        // Build character pool
        let charPool = '';
        let requiredChars = [];

        if (includeUppercase) {
            charPool += uppercase;
            if (!excludeSimilar) {
                requiredChars.push(uppercase.charAt(crypto.randomInt(uppercase.length)));
            }
        }

        if (includeLowercase) {
            charPool += lowercase;
            if (!excludeSimilar) {
                requiredChars.push(lowercase.charAt(crypto.randomInt(lowercase.length)));
            }
        }

        if (includeNumbers) {
            charPool += numbers;
            if (!excludeSimilar) {
                requiredChars.push(numbers.charAt(crypto.randomInt(numbers.length)));
            }
        }

        if (includeSymbols) {
            charPool += symbols;
            requiredChars.push(symbols.charAt(crypto.randomInt(symbols.length)));
        }

        // Remove similar characters if requested
        if (excludeSimilar) {
            charPool = charPool.split('').filter(char => !similar.includes(char)).join('');
        }

        if (charPool.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'At least one character type must be selected'
            });
        }

        // Generate password
        let password = '';

        // Add required characters first
        requiredChars.forEach(char => {
            password += char;
        });

        // Fill remaining length
        for (let i = password.length; i < length; i++) {
            const randomIndex = crypto.randomInt(0, charPool.length);
            password += charPool[randomIndex];
        }

        // Shuffle the password to randomize character positions
        const passwordArray = password.split('');
        for (let i = passwordArray.length - 1; i > 0; i--) {
            const j = crypto.randomInt(0, i + 1);
            [passwordArray[i], passwordArray[j]] = [passwordArray[j], passwordArray[i]];
        }
        password = passwordArray.join('');

        // Calculate password strength
        const strength = calculatePasswordStrength(password, {
            includeUppercase,
            includeLowercase,
            includeNumbers,
            includeSymbols
        });

        res.json({
            success: true,
            data: {
                password,
                strength,
                length: password.length,
                recommendations: getPasswordRecommendations(strength)
            }
        });

    } catch (error) {
        console.error('Password generation error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate password'
        });
    }
});

// POST /api/tools/generate-hash - Generate cryptographic hash
router.post('/generate-hash', hashGeneratorLimit, hashGenerationValidation, async (req, res) => {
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

        const { text, algorithm = 'sha256' } = req.body;

        let hash;
        switch (algorithm) {
            case 'sha256':
                hash = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
                break;
            case 'sha512':
                hash = crypto.createHash('sha512').update(text, 'utf8').digest('hex');
                break;
            case 'md5':
                // MD5 is not secure, but included for educational purposes
                hash = crypto.createHash('md5').update(text, 'utf8').digest('hex');
                break;
            default:
                return res.status(400).json({
                    success: false,
                    error: 'Invalid hash algorithm'
                });
        }

        // Get hash information
        const hashInfo = {
            algorithm,
            input_length: text.length,
            hash_length: hash.length,
            is_secure: algorithm !== 'md5',
            properties: getHashProperties(algorithm)
        };

        // Log usage for analytics (non-sensitive data only)
        try {
            const toolUsage = new ToolUsage({
                userId: req.user ? req.user.id : null, // Assuming logging might happen for logged in users? But schema requires User. 
                // Wait, ToolUsage model says userId is REQUIRED.
                // But this route might be public? 
                // Let's check ToolUsage.js again. Line 7: required: [true....]
                // If this is public, we can't save it if user is null.
                // tools.js routes use 'hashGeneratorLimit' but no auth middleware for generate-hash?
                // Route is `router.post('/generate-hash'...)`. No authenticateToken.
                // So req.user might be undefined.
                // WE MUST ONLY LOG IF REQ.USER EXISTS OR MAKE USERID OPTIONAL IN MODEL.
                // For now, let's wrap in check.
            });
            
            // Correction: ToolUsage model requires userId. If we want to log anonymous usage, strictly speaking we can't with current model.
            // But the original SQL migration had user_id? 
            // SQL: `INSERT INTO tool_usage ...` 
            // It didn't seem to insert user_id in the SQL query... 
            // `VALUES ('hash', $1, $2, $3, CURRENT_TIMESTAMP)` -> arguments [algorithm, text.length, hash.length]
            // So SQL table `tool_usage` likely didn't require user_id or it was nullable.
            // The Mongoose model DOES require it.
            // I should skip logging if no user, OR update model.
            // Given I can't easily change model without risking invalidation, I will skip logging if no user.
             if (req.user) {
                 await ToolUsage.create({
                    userId: req.user.id,
                    toolType: 'hash',
                    algorithm: algorithm,
                    inputLength: text.length,
                    hashLength: hash.length
                 });
             }
        } catch (logError) {
             console.warn('Failed to log tool usage:', logError.message);
        }

        res.json({
            success: true,
            data: {
                text: algorithm === 'md5' ? '(Input hidden for MD5 demo)' : text,
                hash,
                hash_info: hashInfo,
                educational_info: getEducationalInfo(algorithm)
            }
        });

    } catch (error) {
        console.error('Hash generation error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate hash'
        });
    }
});

// POST /api/tools/calculate-security-score - Calculate security score
router.post('/calculate-security-score', optionalAuth, async (req, res) => {
    try {
        const { checklist } = req.body;

        if (!checklist || typeof checklist !== 'object') {
            return res.status(400).json({
                success: false,
                error: 'Checklist data is required'
            });
        }

        // Security score calculation
        const securityItems = [
            {
                category: 'Password Security',
                items: [
                    { key: 'unique_passwords', weight: 20, label: 'I use unique passwords for each account' },
                    { key: 'password_manager', weight: 20, label: 'I use a password manager' },
                    { key: '2fa_enabled', weight: 25, label: 'I have 2FA enabled on important accounts' },
                    { key: 'password_strength', weight: 15, label: 'My passwords are at least 12 characters' }
                ]
            },
            {
                category: 'Browser Security',
                items: [
                    { key: 'browser_updated', weight: 15, label: 'My browser is always updated' },
                    { key: 'extensions_reviewed', weight: 10, label: 'I review browser extensions regularly' },
                    { key: 'https_only', weight: 15, label: 'I prefer HTTPS websites' },
                    { key: 'adblocker_enabled', weight: 10, label: 'I use an ad blocker' }
                ]
            },
            {
                category: 'Email Security',
                items: [
                    { key: 'phishing_aware', weight: 20, label: 'I can identify phishing emails' },
                    { key: 'suspicious_links', weight: 15, label: 'I avoid clicking suspicious links' },
                    { key: 'email_encryption', weight: 10, label: 'I use email encryption when possible' }
                ]
            },
            {
                category: 'Device Security',
                items: [
                    { key: 'device_encrypted', weight: 20, label: 'My devices are encrypted' },
                    { key: 'antivirus_enabled', weight: 15, label: 'I use antivirus software' },
                    { key: 'firewall_enabled', weight: 15, label: 'I have firewall enabled' },
                    { key: 'regular_backups', weight: 10, label: 'I maintain regular backups' }
                ]
            }
        ];

        let totalScore = 0;
        let maxScore = 0;
        let categoryScores = [];

        securityItems.forEach(category => {
            let categoryScore = 0;
            let categoryMax = 0;

            category.items.forEach(item => {
                categoryMax += item.weight;
                maxScore += item.weight;

                if (checklist[item.key]) {
                    categoryScore += item.weight;
                    totalScore += item.weight;
                }
            });

            categoryScores.push({
                category: category.category,
                score: Math.round((categoryScore / categoryMax) * 100),
                items: category.items.map(item => ({
                    ...item,
                    checked: !!checklist[item.key]
                }))
            });
        });

        const overallScore = Math.round((totalScore / maxScore) * 100);
        const securityLevel = getSecurityLevel(overallScore);

        // Generate recommendations
        const recommendations = generateSecurityRecommendations(checklist, categoryScores);

        // Save score if user is authenticated
        let savedScore = null;
        if (req.user) {
            try {
                const newScore = new SecurityScore({
                    userId: req.user.id,
                    score: overallScore,
                    checklistData: checklist
                });
                savedScore = await newScore.save();
                
                // Also log to ToolUsage for analytics
                await ToolUsage.create({
                    userId: req.user.id,
                    toolType: 'security_checklist',
                    securityScore: overallScore,
                    checklistData: checklist
                });

            } catch (saveError) {
                console.warn('Failed to save security score:', saveError.message);
            }
        }

        res.json({
            success: true,
            data: {
                overall_score: overallScore,
                security_level: securityLevel,
                category_scores: categoryScores,
                recommendations,
                saved_score: savedScore,
                educational_info: {
                    what_is_security_score: 'A security score measures your overall cybersecurity posture based on best practices',
                    how_to_improve: 'Focus on the recommendations provided to improve your security score',
                    regular_assessment: 'Review your security practices regularly as threats evolve'
                }
            }
        });

    } catch (error) {
        console.error('Security score calculation error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to calculate security score'
        });
    }
});

// GET /api/tools/security-history - Get user's security score history
router.get('/security-history', async (req, res) => {
    try {
        const userId = req.user?.id;
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);

        if (!userId) {
            return res.status(401).json({
                success: false,
                error: 'Authentication required'
            });
        }

        // Get user's security score history
        // Get user's security score history
        const historyData = await SecurityScore.find({ userId })
            .sort({ createdAt: -1 })
            .limit(limit);

        // Get statistics
        const stats = await SecurityScore.getUserStats(userId);

        res.json({
            success: true,
            data: {
                history: historyData, // Mongoose returns objects directly
                statistics: {
                    total_assessments: stats.total_assessments || 0,
                    average_score: Math.round(stats.average_score || 0),
                    best_score: stats.best_score || 0,
                    worst_score: stats.worst_score || 0,
                    last_assessment: stats.last_assessment
                }
            }
        });

    } catch (error) {
        console.error('Get security history error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get security history'
        });
    }
});

// Helper functions
function calculatePasswordStrength(password, options) {
    let strength = 0;
    const feedback = [];

    // Length contribution
    if (password.length >= 8) strength += 20;
    if (password.length >= 12) strength += 15;
    if (password.length >= 16) strength += 10;

    // Character type contribution
    if (options.includeUppercase && /[A-Z]/.test(password)) {
        strength += 20;
        feedback.push('Includes uppercase letters');
    }
    if (options.includeLowercase && /[a-z]/.test(password)) {
        strength += 20;
        feedback.push('Includes lowercase letters');
    }
    if (options.includeNumbers && /\d/.test(password)) {
        strength += 15;
        feedback.push('Includes numbers');
    }
    if (options.includeSymbols && /[!@#$%^&*(),.?":{}|<>]/.test(password)) {
        strength += 20;
        feedback.push('Includes special characters');
    }

    // Penalties for common patterns
    if (/(.)\1{2,}/.test(password)) {
        strength -= 10;
        feedback.push('Avoid repeated characters');
    }

    const commonPatterns = ['password', '123456', 'qwerty', 'admin', 'letmein'];
    if (commonPatterns.some(pattern => password.toLowerCase().includes(pattern))) {
        strength -= 15;
        feedback.push('Avoid common passwords');
    }

    return {
        score: Math.max(0, Math.min(100, strength)),
        level: getStrengthLevel(Math.max(0, Math.min(100, strength))),
        feedback
    };
}

function getStrengthLevel(score) {
    if (score >= 80) return 'Very Strong';
    if (score >= 60) return 'Strong';
    if (score >= 40) return 'Medium';
    if (score >= 20) return 'Weak';
    return 'Very Weak';
}

function getPasswordRecommendations(strength) {
    const recommendations = [];

    if (strength.score < 60) {
        recommendations.push('Consider using a longer password (16+ characters)');
    }

    if (strength.score < 80) {
        recommendations.push('Include a mix of character types (uppercase, lowercase, numbers, symbols)');
    }

    if (strength.feedback.length < 3) {
        recommendations.push('Add more character variety for better security');
    }

    if (strength.level === 'Very Strong') {
        recommendations.push('Excellent password strength! Consider using a password manager for different accounts.');
    }

    return recommendations;
}

function getHashProperties(algorithm) {
    const properties = {
        sha256: {
            name: 'SHA-256',
            bits: 256,
            type: 'Cryptographic hash function',
            security: 'Secure',
            collision_resistance: 'High',
            usage: 'Digital signatures, blockchain, password hashing'
        },
        sha512: {
            name: 'SHA-512',
            bits: 512,
            type: 'Cryptographic hash function',
            security: 'Very Secure',
            collision_resistance: 'Very High',
            usage: 'High-security applications, digital signatures'
        },
        md5: {
            name: 'MD5',
            bits: 128,
            type: 'Cryptographic hash function (deprecated)',
            security: 'Not Secure',
            collision_resistance: 'Low',
            usage: 'Educational purposes only - DO NOT use for security'
        }
    };

    return properties[algorithm] || properties.sha256;
}

function getEducationalInfo(algorithm) {
    const info = {
        sha256: {
            description: 'SHA-256 is part of the SHA-2 family of cryptographic hash functions.',
            properties: [
                'Produces a 256-bit (32-byte) hash value',
                'Deterministic: same input always produces same output',
                'One-way: computationally infeasible to reverse',
                'Collision resistant: extremely difficult to find two inputs with same hash',
                'Widely used in Bitcoin, TLS certificates, and many security applications'
            ],
            'security_note': 'Considered secure for current applications'
        },
        sha512: {
            description: 'SHA-512 is the strongest member of the SHA-2 family.',
            properties: [
                'Produces a 512-bit (64-byte) hash value',
                'More resistant to length extension attacks than SHA-256',
                'Better performance on 64-bit systems',
                'Provides higher security margin against future attacks'
            ],
            'security_note': 'Considered very secure for all current applications'
        },
        md5: {
            description: 'MD5 is an older hash function that is no longer considered secure.',
            properties: [
                'Produces a 128-bit (16-byte) hash value',
                'Fast to compute but this is also a security disadvantage',
                'Collision attacks have been demonstrated',
                'Should not be used for cryptographic purposes'
            ],
            'security_note': '⚠️ INSECURE: Never use MD5 for password storage or security applications'
        }
    };

    return info[algorithm] || info.sha256;
}

function getSecurityLevel(score) {
    if (score >= 80) return {
        level: 'Expert',
        color: '#00ff88',
        description: 'Excellent security practices!'
    };
    if (score >= 60) return {
        level: 'Good',
        color: '#00aaff',
        description: 'Good security posture with room for improvement'
    };
    if (score >= 40) return {
        level: 'Fair',
        color: '#ffaa00',
        description: 'Basic security measures in place'
    };
    if (score >= 20) return {
        level: 'Poor',
        color: '#ff6600',
        description: 'Significant security improvements needed'
    };
    return {
        level: 'Very Poor',
        color: '#ff0044',
        description: 'Immediate security attention required'
    };
}

function generateSecurityRecommendations(checklist, categoryScores) {
    const recommendations = [];

    // Analyze each category
    categoryScores.forEach(category => {
        if (category.score < 70) {
            const uncheckedItems = category.items.filter(item => !item.checked);

            switch (category.category) {
                case 'Password Security':
                    if (!checklist.unique_passwords) {
                        recommendations.push('🔐 Use unique passwords for each account to prevent credential stuffing attacks');
                    }
                    if (!checklist.password_manager) {
                        recommendations.push('🗄️ Consider using a reputable password manager for better password management');
                    }
                    if (!checklist.two_fa_enabled) {
                        recommendations.push('🔑 Enable two-factor authentication on all important accounts');
                    }
                    break;

                case 'Browser Security':
                    if (!checklist.browser_updated) {
                        recommendations.push('🔄 Keep your browser updated to protect against security vulnerabilities');
                    }
                    if (!checklist.https_only) {
                        recommendations.push('🔒 Prefer HTTPS websites to ensure encrypted communication');
                    }
                    break;

                case 'Email Security':
                    if (!checklist.phishing_aware) {
                        recommendations.push('📧 Learn to identify phishing emails and suspicious links');
                    }
                    break;

                case 'Device Security':
                    if (!checklist.device_encrypted) {
                        recommendations.push('🛡️ Enable device encryption to protect your data');
                    }
                    if (!checklist.antivirus_enabled) {
                        recommendations.push('🦠 Use reputable antivirus software and keep it updated');
                    }
                    break;
            }
        }
    });

    // General recommendations
    if (recommendations.length === 0) {
        recommendations.push('🎉 Great job! You have excellent security practices in place.');
        recommendations.push('📚 Continue staying informed about new security threats and best practices.');
    }

    recommendations.push('🔄 Regularly review and update your security practices as threats evolve.');
    recommendations.push('📖 Stay educated about new cybersecurity threats and protection methods.');

    return recommendations;
}

module.exports = router;
const mongoose = require('mongoose');

const toolUsageSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    toolType: {
        type: String,
        required: [true, 'Tool type is required'],
        enum: ['hash', 'password', 'security_checklist'],
        lowercase: true
    },
    algorithm: {
        type: String,
        enum: ['sha256', 'sha512', 'md5', null],
        default: null
    },
    inputLength: {
        type: Number,
        min: [0, 'Input length cannot be negative'],
        default: 0
    },
    hashLength: {
        type: Number,
        min: [0, 'Hash length cannot be negative'],
        default: 0
    },
    passwordLength: {
        type: Number,
        min: [0, 'Password length cannot be negative'],
        default: 0
    },
    complexity: {
        uppercase: { type: Boolean, default: false },
        lowercase: { type: Boolean, default: false },
        numbers: { type: Boolean, default: false },
        symbols: { type: Boolean, default: false },
        excludeSimilar: { type: Boolean, default: false }
    },
    checklistData: {
        passwordSecurity: {
            uniquePasswords: Boolean,
            passwordManager: Boolean,
            twoFactorEnabled: Boolean,
            strongPasswords: Boolean
        },
        browserSecurity: {
            browserUpdated: Boolean,
            extensionsReviewed: Boolean,
            httpsOnly: Boolean,
            adblockerEnabled: Boolean
        },
        emailSecurity: {
            phishingAware: Boolean,
            suspiciousLinks: Boolean,
            emailEncryption: Boolean
        },
        deviceSecurity: {
            deviceEncrypted: Boolean,
            antivirusEnabled: Boolean,
            firewallEnabled: Boolean,
            regularBackups: Boolean
        }
    },
    securityScore: {
        type: Number,
        min: [0, 'Security score cannot be negative'],
        max: [100, 'Security score cannot exceed 100']
    },
    ipAddress: {
        type: String,
        trim: true
    },
    userAgent: {
        type: String,
        trim: true
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
toolUsageSchema.index({ userId: 1 });
toolUsageSchema.index({ toolType: 1 });
toolUsageSchema.index({ createdAt: -1 });
toolUsageSchema.index({ securityScore: -1 });

// Virtual fields
toolUsageSchema.virtual('scoreLevel').get(function() {
    if (this.securityScore >= 80) return 'expert';
    if (this.securityScore >= 60) return 'good';
    if (this.securityScore >= 40) return 'fair';
    return 'needs_improvement';
});

toolUsageSchema.virtual('isHighScore').get(function() {
    return this.securityScore >= 90;
});

// Instance methods
toolUsageSchema.methods.getToolInfo = function() {
    return {
        id: this._id,
        toolType: this.toolType,
        algorithm: this.algorithm,
        inputLength: this.inputLength,
        hashLength: this.hashLength,
        passwordLength: this.passwordLength,
        complexity: this.complexity,
        checklistData: this.checklistData,
        securityScore: this.securityScore,
        scoreLevel: this.scoreLevel,
        isHighScore: this.isHighScore,
        createdAt: this.createdAt
    };
};

// Static methods
toolUsageSchema.statics.findByUser = function(userId, options = {}) {
    const { toolType = null, limit = null, skip = 0, sort = { createdAt: -1 } } = options;

    let query = { userId };
    if (toolType) {
        query.toolType = toolType;
    }

    let usageQuery = this.find(query).sort(sort).skip(skip);

    if (limit) {
        usageQuery = usageQuery.limit(limit);
    }

    return usageQuery;
};

toolUsageSchema.statics.findByToolType = function(toolType, options = {}) {
    const { limit = null, skip = 0, sort = { createdAt: -1 } } = options;

    let query = this.find({ toolType }).sort(sort).skip(skip);

    if (limit) {
        query = query.limit(limit);
    }

    return query;
};

toolUsageSchema.statics.getUsageStats = function(userId = null, days = 30) {
    const matchStage = userId ? { userId } : {};

    if (days > 0) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        matchStage.createdAt = { $gte: cutoffDate };
    }

    return this.aggregate([
        { $match: matchStage },
        {
            $group: {
                _id: null,
                totalUsage: { $sum: 1 },
                hashUsage: { $sum: { $cond: [{ $eq: ['$toolType', 'hash'] }, 1, 0] } },
                passwordUsage: { $sum: { $cond: [{ $eq: ['$toolType', 'password'] }, 1, 0] } },
                checklistUsage: { $sum: { $cond: [{ $eq: ['$toolType', 'security_checklist'] }, 1, 0] } },
                averageSecurityScore: { $avg: '$securityScore' },
                bestSecurityScore: { $max: '$securityScore' },
                totalUsers: { $addToSet: '$userId' }
            }
        },
        {
            $addFields: {
                uniqueUsers: { $size: '$totalUsers' }
            }
        }
    ]);
};

toolUsageSchema.statics.getToolPopularity = function() {
    return this.aggregate([
        {
            $group: {
                _id: '$toolType',
                usageCount: { $sum: 1 },
                averageSecurityScore: { $avg: '$securityScore' },
                uniqueUsers: { $addToSet: '$userId' }
            }
        },
        {
            $addFields: {
                uniqueUsers: { $size: '$uniqueUsers' }
            }
        },
        { $sort: { usageCount: -1 } }
    ]);
};

toolUsageSchema.statics.getUserSecurityProgress = function(userId) {
    return this.aggregate([
        { $match: { userId, toolType: 'security_checklist' } },
        { $sort: { createdAt: -1 } },
        {
            $group: {
                _id: '$userId',
                totalAssessments: { $sum: 1 },
                averageScore: { $avg: '$securityScore' },
                bestScore: { $max: '$securityScore' },
                lastAssessment: { $max: '$createdAt' },
                firstAssessment: { $min: '$createdAt' },
                assessments: {
                    $push: {
                        securityScore: '$securityScore',
                        checklistData: '$checklistData',
                        createdAt: '$createdAt'
                    }
                }
            }
        }
    ]);
};

toolUsageSchema.statics.getAlgorithmStats = function(algorithm = null) {
    const matchStage = { toolType: 'hash' };
    if (algorithm) {
        matchStage.algorithm = algorithm;
    }

    return this.aggregate([
        { $match: matchStage },
        {
            $group: {
                _id: algorithm || 'all',
                usageCount: { $sum: 1 },
                averageInputLength: { $avg: '$inputLength' },
                averageHashLength: { $avg: '$hashLength' },
                totalUsers: { $addToSet: '$userId' }
            }
        },
        {
            $addFields: {
                uniqueUsers: { $size: '$totalUsers' }
            }
        },
        { $sort: { usageCount: -1 } }
    ]);
};

toolUsageSchema.statics.getPasswordComplexityStats = function() {
    return this.aggregate([
        { $match: { toolType: 'password' } },
        {
            $group: {
                _id: null,
                totalPasswords: { $sum: 1 },
                averageLength: { $avg: '$passwordLength' },
                maxPasswordLength: { $max: '$passwordLength' },
                minPasswordLength: { $min: '$passwordLength' },
                uppercaseUsage: { $sum: { $cond: ['$complexity.uppercase', 1, 0] } },
                lowercaseUsage: { $sum: { $cond: ['$complexity.lowercase', 1, 0] } },
                numbersUsage: { $sum: { $cond: ['$complexity.numbers', 1, 0] } },
                symbolsUsage: { $sum: { $cond: ['$complexity.symbols', 1, 0] } },
                excludeSimilarUsage: { $sum: { $cond: ['$complexity.excludeSimilar', 1, 0] } },
                allCharacterTypes: {
                    $sum: {
                        $cond: [
                            {
                                $and: [
                                    '$complexity.uppercase',
                                    '$complexity.lowercase',
                                    '$complexity.numbers',
                                    '$complexity.symbols'
                                ]
                            },
                            1,
                            0
                        ]
                    }
                }
            }
        }
    ]);
};

// Middleware
toolUsageSchema.pre('save', function(next) {
    // Update timestamps
    if (this.isNew) {
        this.createdAt = new Date();
    }
    this.updatedAt = new Date();
    next();
});

module.exports = mongoose.model('ToolUsage', toolUsageSchema);
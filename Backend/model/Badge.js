const mongoose = require('mongoose');

const badgeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Badge name is required'],
        trim: true,
        maxlength: [100, 'Badge name cannot exceed 100 characters']
    },
    description: {
        type: String,
        required: [true, 'Badge description is required'],
        trim: true,
        maxlength: [500, 'Badge description cannot exceed 500 characters']
    },
    iconName: {
        type: String,
        required: [true, 'Icon name is required'],
        trim: true
    },
    category: {
        type: String,
        required: [true, 'Badge category is required'],
        enum: {
            values: ['beginner', 'achievement', 'milestone', 'expert'],
            message: 'Category must be beginner, achievement, milestone, or expert'
        }
    },
    requirementType: {
        type: String,
        required: [true, 'Requirement type is required'],
        enum: {
            values: [
                'first_quiz', 'first_game', 'first_login', 'profile_setup',
                'quizzes_count', 'games_count', 'total_score', 'level', 'xp_total',
                'quiz_perfect', 'quiz_high_score', 'quiz_speed', 'game_high_score',
                'streak_daily', 'streak_longest', 'weekly_streak',
                'quiz_difficulty_complete', 'game_difficulty_complete',
                'security_score', 'tool_usage', 'speed_completion', 'consistency'
            ],
            message: 'Invalid requirement type'
        }
    },
    requirementValue: {
        type: Number,
        required: [true, 'Requirement value is required'],
        min: [0, 'Requirement value cannot be negative']
    },
    xpReward: {
        type: Number,
        default: 0,
        min: [0, 'XP reward cannot be negative']
    },
    rarity: {
        type: String,
        enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
        default: 'common'
    },
    points: {
        type: Number,
        default: 10,
        min: [0, 'Badge points cannot be negative']
    },
    isSecret: {
        type: Boolean,
        default: false
    },
    isActive: {
        type: Boolean,
        default: true
    },
    prerequisites: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Badge'
    }],
    tags: [{
        type: String,
        trim: true,
        lowercase: true
    }],
    earnCount: {
        type: Number,
        default: 0,
        min: [0, 'Earn count cannot be negative']
    },
    earnedByUsers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    color: {
        type: String,
        default: '#00ff88',
        validate: {
            validator: function(v) {
                return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
            },
            message: 'Color must be a valid hex color'
        }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
badgeSchema.index({ category: 1 });
badgeSchema.index({ requirementType: 1 });
badgeSchema.index({ rarity: 1 });
badgeSchema.index({ isActive: 1 });
badgeSchema.index({ earnCount: -1 });
badgeSchema.index({ requirementValue: 1 });
badgeSchema.index({ tags: 1 });

// Virtual fields
badgeSchema.virtual('rarityEmoji').get(function() {
    const emojis = {
        common: '⚪',
        uncommon: '🟢',
        rare: '🔵',
        epic: '🟣',
        legendary: '🟡'
    };
    return emojis[this.rarity] || '⚪';
});

badgeSchema.virtual('categoryEmoji').get(function() {
    const emojis = {
        beginner: '🎯',
        achievement: '🏆',
        milestone: '⭐',
        expert: '👨💻'
    };
    return emojis[this.category] || '🏅';
});

badgeSchema.virtual('difficulty').get(function() {
    const difficulties = {
        common: 1,
        uncommon: 2,
        rare: 3,
        epic: 4,
        legendary: 5
    };
    return difficulties[this.rarity] || 1;
});

badgeSchema.virtual('popularity').get(function() {
    // Calculate popularity based on earn count and rarity
    const basePopularity = this.earnCount;
    const rarityMultiplier = this.difficulty;
    return Math.round(basePopularity * rarityMultiplier);
});

// Instance methods
badgeSchema.methods.incrementEarnCount = function() {
    this.earnCount += 1;
    return this.save();
};

badgeSchema.methods.addUserToEarnedBy = function(userId) {
    if (!this.earnedByUsers.includes(userId)) {
        this.earnedByUsers.push(userId);
        return this.incrementEarnCount();
    }
    return Promise.resolve(this);
};

badgeSchema.methods.isEarnedByUser = function(userId) {
    return this.earnedByUsers.includes(userId);
};

badgeSchema.methods.checkRequirement = function(userProgress, action = null, actionData = {}) {
    const { requirementType, requirementValue } = this;

    switch (requirementType) {
        case 'first_quiz':
            return action === 'quiz_complete' && userProgress.totalQuizzesTaken >= 1;

        case 'first_game':
            return action === 'game_complete' && userProgress.totalGamesPlayed >= 1;

        case 'quizzes_count':
            return userProgress.quizzesCompleted >= requirementValue;

        case 'games_count':
            return userProgress.gamesCompleted >= requirementValue;

        case 'total_score':
            return userProgress.totalScore >= requirementValue;

        case 'level':
            return userProgress.level >= requirementValue;

        case 'xp_total':
            return userProgress.xp >= requirementValue;

        case 'quiz_perfect':
            return action === 'quiz_complete' && actionData.score === 100;

        case 'quiz_high_score':
            return action === 'quiz_complete' && actionData.score >= requirementValue;

        case 'game_high_score':
            return action === 'game_complete' && actionData.score >= requirementValue;

        case 'streak_daily':
            return userProgress.currentStreak >= requirementValue;

        case 'streak_longest':
            return userProgress.longestStreak >= requirementValue;

        case 'quiz_difficulty_complete':
            return action === 'quiz_complete' &&
                   actionData.difficulty === requirementValue &&
                   actionData.score >= 80;

        case 'game_difficulty_complete':
            return action === 'game_complete' &&
                   actionData.difficulty === requirementValue &&
                   actionData.score >= 80;

        case 'security_score':
            return action === 'security_assessment' && actionData.score >= requirementValue;

        case 'tool_usage':
            return action === 'tool_used' && userProgress.totalToolsUsed >= requirementValue;

        case 'speed_completion':
            return action === 'quiz_complete' && actionData.completionTime <= requirementValue;

        case 'consistency':
            return userProgress.daysActive >= requirementValue;

        default:
            return false;
    }
};

badgeSchema.methods.getBadgeInfo = function() {
    return {
        id: this._id,
        name: this.name,
        description: this.description,
        iconName: this.iconName,
        category: this.category,
        categoryEmoji: this.categoryEmoji,
        rarity: this.rarity,
        rarityEmoji: this.rarityEmoji,
        color: this.color,
        requirementType: this.requirementType,
        requirementValue: this.requirementValue,
        xpReward: this.xpReward,
        points: this.points,
        tags: this.tags,
        isSecret: this.isSecret,
        isActive: this.isActive,
        prerequisites: this.prerequisites,
        stats: {
            earnCount: this.earnCount,
            popularity: this.popularity,
            earnedByUsers: this.earnedByUsers.length
        },
        createdAt: this.createdAt
    };
};

// Static methods
badgeSchema.statics.findByCategory = function(category) {
    return this.find({ category, isActive: true });
};

badgeSchema.statics.findByRarity = function(rarity) {
    return this.find({ rarity, isActive: true });
};

badgeSchema.statics.findByRequirementType = function(requirementType) {
    return this.find({ requirementType, isActive: true });
};

badgeSchema.statics.findActive = function() {
    return this.find({ isActive: true }).sort({ category: 1, requirementValue: 1 });
};

badgeSchema.statics.findSecret = function() {
    return this.find({ isSecret: true, isActive: true });
};

badgeSchema.statics.findNonSecret = function() {
    return this.find({ isSecret: false, isActive: true });
};

badgeSchema.statics.getMostEarned = function(limit = 10) {
    return this.find({ isActive: true })
        .sort({ earnCount: -1 })
        .limit(limit);
};

badgeSchema.statics.getRarest = function(limit = 10) {
    return this.find({ isActive: true, earnCount: { $gt: 0 } })
        .sort({ earnCount: 1 })
        .limit(limit);
};

badgeSchema.statics.checkAndAwardBadges = async function(userId, action, actionData = {}) {
    try {
        // Get user's current progress
        const UserProgress = mongoose.model('UserProgress');
        const userProgress = await UserProgress.findOne({ userId });
        if (!userProgress) {
            return [];
        }

        // Get user's already earned badges
        const UserBadge = mongoose.model('UserBadge');
        const earnedBadges = await UserBadge.find({ userId }).distinct('badgeId');

        // Get all badges that user hasn't earned yet
        const availableBadges = await this.find({
            _id: { $nin: earnedBadges },
            isActive: true
        });

        // Check which badges requirements are met
        const newlyEarnedBadges = [];
        for (const badge of availableBadges) {
            // Check prerequisites
            if (badge.prerequisites && badge.prerequisites.length > 0) {
                const hasPrerequisites = badge.prerequisites.every(prereqId =>
                    earnedBadges.includes(prereqId)
                );
                if (!hasPrerequisites) {
                    continue;
                }
            }

            // Check main requirement
            if (badge.checkRequirement(userProgress, action, actionData)) {
                newlyEarnedBadges.push(badge);
            }
        }

        // Award the newly earned badges
        if (newlyEarnedBadges.length > 0) {
            const userBadgePromises = newlyEarnedBadges.map(badge =>
                new UserBadge({
                    userId,
                    badgeId: badge._id,
                    earnedDate: new Date()
                }).save()
            );

            const badgeUpdatePromises = newlyEarnedBadges.map(badge =>
                this.findByIdAndUpdate(badge._id, { $inc: { earnCount: 1 } })
            );

            await Promise.all([...userBadgePromises, ...badgeUpdatePromises]);
        }

        return newlyEarnedBadges;
    } catch (error) {
        console.error('Error checking and awarding badges:', error);
        return [];
    }
};

badgeSchema.statics.getBadgeStats = async function() {
    return this.aggregate([
        {
            $group: {
                _id: null,
                totalBadges: { $sum: 1 },
                activeBadges: { $sum: { $cond: ['$isActive', 1, 0] } },
                secretBadges: { $sum: { $cond: ['$isSecret', 1, 0] } },
                totalEarns: { $sum: '$earnCount' },
                categoryStats: {
                    $push: {
                        category: '$category',
                        count: '$earnCount'
                    }
                },
                rarityStats: {
                    $push: {
                        rarity: '$rarity',
                        count: '$earnCount'
                    }
                }
            }
        }
    ]);
};

// Middleware
badgeSchema.pre('save', function(next) {
    // Set default color based on rarity if not provided
    if (this.isNew && !this.color) {
        const rarityColors = {
            common: '#808080',
            uncommon: '#00ff88',
            rare: '#00aaff',
            epic: '#ff00aa',
            legendary: '#ffaa00'
        };
        this.color = rarityColors[this.rarity] || '#00ff88';
    }

    // Set default points based on rarity if not provided
    if (this.isNew && this.points === 10) {
        const rarityPoints = {
            common: 10,
            uncommon: 25,
            rare: 50,
            epic: 100,
            legendary: 200
        };
        this.points = rarityPoints[this.rarity] || 10;
    }

    next();
});

// Check if model already exists to prevent OverwriteModelError
module.exports = mongoose.models.Badge || mongoose.model('Badge', badgeSchema);

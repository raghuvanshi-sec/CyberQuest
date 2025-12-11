const mongoose = require('mongoose');

const userBadgeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    badgeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Badge',
        required: [true, 'Badge ID is required']
    },
    earnedDate: {
        type: Date,
        default: Date.now,
        required: true
    },
    progress: {
        type: Number,
        default: 0,
        min: [0, 'Progress cannot be negative'],
        max: [100, 'Progress cannot exceed 100']
    },
    isDisplayed: {
        type: Boolean,
        default: true
    },
    notes: {
        type: String,
        trim: true,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound index to ensure a user can only earn each badge once
userBadgeSchema.index({ userId: 1, badgeId: 1 }, { unique: true });

// Additional indexes for performance
userBadgeSchema.index({ userId: 1 });
userBadgeSchema.index({ badgeId: 1 });
userBadgeSchema.index({ earnedDate: -1 });
userBadgeSchema.index({ isDisplayed: 1 });

// Virtual fields
userBadgeSchema.virtual('daysAgoEarned').get(function() {
    const now = new Date();
    const diffTime = Math.abs(now - this.earnedDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
});

userBadgeSchema.virtual('isRecent').get(function() {
    return this.daysAgoEarned <= 7;
});

// Instance methods
userBadgeSchema.methods.updateProgress = function(progress) {
    this.progress = Math.max(0, Math.min(100, progress));
    return this.save();
};

userBadgeSchema.methods.toggleDisplay = function() {
    this.isDisplayed = !this.isDisplayed;
    return this.save();
};

userBadgeSchema.methods.addNote = function(note) {
    this.notes = note;
    return this.save();
};

userBadgeSchema.methods.getEarnedInfo = function() {
    return {
        userId: this.userId,
        badgeId: this.badgeId,
        earnedDate: this.earnedDate,
        daysAgoEarned: this.daysAgoEarned,
        isRecent: this.isRecent,
        progress: this.progress,
        isDisplayed: this.isDisplayed,
        notes: this.notes
    };
};

// Static methods
userBadgeSchema.statics.findByUser = function(userId, options = {}) {
    const { includeHidden = false, limit = null, skip = 0, sort = { earnedDate: -1 } } = options;

    let query = { userId };
    if (!includeHidden) {
        query.isDisplayed = true;
    }

    let badgeQuery = this.find(query).sort(sort).skip(skip);

    if (limit) {
        badgeQuery = badgeQuery.limit(limit);
    }

    return badgeQuery.populate('badgeId').populate('userId', 'username avatarUrl');
};

userBadgeSchema.statics.findByBadge = function(badgeId, options = {}) {
    const { limit = null, skip = 0, sort = { earnedDate: -1 } } = options;

    let query = this.find({ badgeId }).sort(sort).skip(skip);

    if (limit) {
        query = query.limit(limit);
    }

    return query.populate('userId', 'username avatarUrl level');
};

userBadgeSchema.statics.findRecentByUser = function(userId, days = 7, limit = 10) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return this.find({
        userId,
        earnedDate: { $gte: cutoffDate },
        isDisplayed: true
    })
    .sort({ earnedDate: -1 })
    .limit(limit)
    .populate('badgeId');
};

userBadgeSchema.statics.getUserBadgeStats = async function(userId) {
    const stats = await this.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(userId) } },
        {
            $group: {
                _id: null,
                totalBadges: { $sum: 1 },
                displayedBadges: { $sum: { $cond: ['$isDisplayed', 1, 0] } },
                averageProgress: { $avg: '$progress' },
                mostRecentEarned: { $max: '$earnedDate' },
                totalXPFromBadges: { $sum: '$badge.xpReward' }
            }
        },
        {
            $lookup: {
                from: 'badges',
                localField: 'mostRecentBadge',
                foreignField: '_id',
                as: 'badgeDetails'
            }
        }
    ]);

    return stats[0] || {
        totalBadges: 0,
        displayedBadges: 0,
        averageProgress: 0,
        mostRecentEarned: null,
        totalXPFromBadges: 0
    };
};

userBadgeSchema.statics.getBadgePopularity = async function(badgeId) {
    const stats = await this.aggregate([
        { $match: { badgeId } },
        {
            $group: {
                _id: null,
                totalEarned: { $sum: 1 },
                displayedCount: { $sum: { $cond: ['$isDisplayed', 1, 0] } },
                averageProgress: { $avg: '$progress' },
                firstEarned: { $min: '$earnedDate' },
                lastEarned: { $max: '$earnedDate' }
            }
        }
    ]);

    return stats[0] || {
        totalEarned: 0,
        displayedCount: 0,
        averageProgress: 0,
        firstEarned: null,
        lastEarned: null
    };
};

userBadgeSchema.statics.getBadgeLeaderboard = function(badgeId, limit = 10) {
    return this.find({ badgeId })
        .sort({ earnedDate: 1 })
        .limit(limit)
        .populate('userId', 'username avatarUrl level xp')
        .select('userId earnedDate');
};

userBadgeSchema.statics.getUserBadgeProgress = async function(userId) {
    const User = mongoose.model('User');
    const Badge = mongoose.model('Badge');

    const totalBadges = await Badge.countDocuments({ isActive: true });
    const earnedBadges = await this.countDocuments({ userId });
    const displayedBadges = await this.countDocuments({ userId, isDisplayed: true });

    // Get badges by category
    const categoryStats = await this.aggregate([
        { $match: { userId } },
        {
            $lookup: {
                from: 'badges',
                localField: 'badgeId',
                foreignField: '_id',
                as: 'badge'
            }
        },
        { $unwind: '$badge' },
        {
            $group: {
                _id: '$badge.category',
                count: { $sum: 1 },
                badges: { $push: '$badge' }
            }
        }
    ]);

    // Get recent badges
    const recentBadges = await this.findRecentByUser(userId, 30, 5);

    return {
        totalBadges,
        earnedBadges,
        displayedBadges,
        completionPercentage: totalBadges > 0 ? Math.round((earnedBadges / totalBadges) * 100) : 0,
        categoryStats,
        recentBadges
    };
};

userBadgeSchema.statics.bulkAwardBadges = async function(userId, badgeIds, notes = null) {
    const UserBadge = this;
    const operations = badgeIds.map(badgeId => ({
        updateOne: {
            filter: { userId, badgeId },
            update: {
                $setOnInsert: {
                    userId,
                    badgeId,
                    earnedDate: new Date(),
                    isDisplayed: true,
                    notes
                }
            },
            upsert: true
        }
    }));

    const result = await UserBadge.bulkWrite(operations);

    // Update badge earn counts
    const Badge = mongoose.model('Badge');
    await Badge.updateMany(
        { _id: { $in: badgeIds } },
        { $inc: { earnCount: 1 } }
    );

    return result;
};

userBadgeSchema.statics.checkPrerequisites = async function(userId, badgeId) {
    const Badge = mongoose.model('Badge');
    const badge = await Badge.findById(badgeId);

    if (!badge || !badge.prerequisites || badge.prerequisites.length === 0) {
        return { hasPrerequisites: true, missingPrerequisites: [] };
    }

    const earnedBadgeIds = await this.find({ userId }).distinct('badgeId');
    const missingPrerequisites = badge.prerequisites.filter(
        prereqId => !earnedBadgeIds.includes(prereqId)
    );

    return {
        hasPrerequisites: missingPrerequisites.length === 0,
        missingPrerequisites
    };
};

// Middleware
userBadgeSchema.pre('save', async function(next) {
    // Validate that the user hasn't already earned this badge
    if (this.isNew) {
        const existing = await this.constructor.findOne({
            userId: this.userId,
            badgeId: this.badgeId
        });

        if (existing) {
            const error = new Error('User has already earned this badge');
            error.code = 'DUPLICATE_BADGE';
            return next(error);
        }
    }

    next();
});

userBadgeSchema.post('save', async function(doc) {
    // Update user's total badges count and XP in background
    if (doc.isNew) {
        try {
            const User = mongoose.model('User');
            const Badge = mongoose.model('Badge');

            // Add XP to user if badge has XP reward
            const badge = await Badge.findById(doc.badgeId);
            if (badge && badge.xpReward > 0) {
                await User.findByIdAndUpdate(
                    doc.userId,
                    { $inc: { xp: badge.xpReward } }
                );
            }
        } catch (error) {
            // Don't throw error in post-save middleware
            console.error('Error updating user XP after badge earned:', error);
        }
    }
});

module.exports = mongoose.model('UserBadge', userBadgeSchema);
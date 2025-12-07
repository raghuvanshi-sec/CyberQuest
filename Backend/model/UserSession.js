const mongoose = require('mongoose');

const userSessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    loginDate: {
        type: Date,
        required: [true, 'Login date is required'],
        default: Date.now
    },
    loginTime: {
        type: Date,
        default: Date.now,
        required: true
    },
    logoutTime: {
        type: Date
    },
    ipAddress: {
        type: String,
        trim: true
    },
    userAgent: {
        type: String,
        trim: true
    },
    deviceInfo: {
        platform: String,
        browser: String,
        os: String
    },
    duration: {
        type: Number,
        min: [0, 'Duration cannot be negative']
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound index to ensure a user can only have one session per day
userSessionSchema.index({ userId: 1, loginDate: 1 }, { unique: true });

// Additional indexes for performance
userSessionSchema.index({ userId: 1 });
userSessionSchema.index({ loginDate: -1 });
userSessionSchema.index({ isActive: 1 });

// Virtual fields
userSessionSchema.virtual('sessionDuration').get(function() {
    if (!this.logoutTime) return null;
    return this.logoutTime - this.loginTime;
});

// Instance methods
userSessionSchema.methods.endSession = function() {
    this.logoutTime = new Date();
    this.isActive = false;
    this.duration = this.sessionDuration;
    return this.save();
};

// Static methods
userSessionSchema.statics.findByUser = function(userId, options = {}) {
    const { limit = null, skip = 0, sort = { loginDate: -1 } } = options;

    let query = this.find({ userId }).sort(sort).skip(skip);

    if (limit) {
        query = query.limit(limit);
    }

    return query;
};

userSessionSchema.statics.findActiveByUser = function(userId) {
    return this.find({ userId, isActive: true });
};

userSessionSchema.statics.getUserStreak = function(userId) {
    return this.aggregate([
        { $match: { userId } },
        {
            $group: {
                _id: null,
                currentStreak: { $sum: { $cond: ['$isActive', 1, 0] } },
                longestStreak: { $max: { $size: '$sessions' } },
                totalSessions: { $sum: 1 }
            }
        }
    ]);
};

userSessionSchema.statics.getDailyActiveUsers = function(days = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return this.aggregate([
        { $match: { loginDate: { $gte: cutoffDate } } },
        {
            $group: {
                _id: '$loginDate',
                activeUsers: { $addToSet: '$userId' },
                loginCount: { $sum: 1 }
            }
        },
        {
            $addFields: {
                uniqueUsers: { $size: '$activeUsers' }
            }
        },
        { $sort: { _id: 1 } }
    ]);
};

// Middleware
userSessionSchema.pre('save', function(next) {
    // Normalize login date to start of day
    if (this.loginDate) {
        this.loginDate = new Date(this.loginDate.getFullYear(), this.loginDate.getMonth(), this.loginDate.getDate());
    }
    next();
});

module.exports = mongoose.model('UserSession', userSessionSchema);
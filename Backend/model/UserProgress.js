const mongoose = require('mongoose');

const userProgressSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required'],
        unique: true
    },
    quizzesCompleted: {
        type: Number,
        default: 0,
        min: [0, 'Quizzes completed cannot be negative']
    },
    gamesCompleted: {
        type: Number,
        default: 0,
        min: [0, 'Games completed cannot be negative']
    },
    totalScore: {
        type: Number,
        default: 0,
        min: [0, 'Total score cannot be negative']
    },
    currentStreak: {
        type: Number,
        default: 0,
        min: [0, 'Current streak cannot be negative']
    },
    longestStreak: {
        type: Number,
        default: 0,
        min: [0, 'Longest streak cannot be negative']
    },
    lastActive: {
        type: Date,
        default: Date.now
    },
    averageQuizScore: {
        type: Number,
        default: 0,
        min: [0, 'Average quiz score cannot be negative'],
        max: [100, 'Average quiz score cannot exceed 100']
    },
    averageGameScore: {
        type: Number,
        default: 0,
        min: [0, 'Average game score cannot be negative']
    },
    bestQuizScore: {
        type: Number,
        default: 0,
        min: [0, 'Best quiz score cannot be negative'],
        max: [100, 'Best quiz score cannot exceed 100']
    },
    bestGameScore: {
        type: Number,
        default: 0,
        min: [0, 'Best game score cannot be negative']
    },
    totalQuizzesTaken: {
        type: Number,
        default: 0,
        min: [0, 'Total quizzes taken cannot be negative']
    },
    totalGamesPlayed: {
        type: Number,
        default: 0,
        min: [0, 'Total games played cannot be negative']
    },
    categoryStats: {
        easy: {
            quizzesCompleted: { type: Number, default: 0 },
            averageScore: { type: Number, default: 0 },
            totalXP: { type: Number, default: 0 },
            gamesCompleted: { type: Number, default: 0 },
            averageGameScore: { type: Number, default: 0 }
        },
        medium: {
            quizzesCompleted: { type: Number, default: 0 },
            averageScore: { type: Number, default: 0 },
            totalXP: { type: Number, default: 0 },
            gamesCompleted: { type: Number, default: 0 },
            averageGameScore: { type: Number, default: 0 }
        },
        hard: {
            quizzesCompleted: { type: Number, default: 0 },
            averageScore: { type: Number, default: 0 },
            totalXP: { type: Number, default: 0 },
            gamesCompleted: { type: Number, default: 0 },
            averageGameScore: { type: Number, default: 0 }
        }
    },
    achievements: {
        firstQuiz: { type: Boolean, default: false },
        firstGame: { type: Boolean, default: false },
        perfectQuiz: { type: Boolean, default: false },
        weekStreak: { type: Boolean, default: false },
        monthStreak: { type: Boolean, default: false }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
userProgressSchema.index({ userId: 1 });
userProgressSchema.index({ totalScore: -1 });
userProgressSchema.index({ quizzesCompleted: -1 });
userProgressSchema.index({ gamesCompleted: -1 });
userProgressSchema.index({ currentStreak: -1 });
userProgressSchema.index({ lastActive: -1 });

// Virtual fields
userProgressSchema.virtual('completionRate').get(function() {
    const totalPossibleActivities = this.totalQuizzesTaken + this.totalGamesPlayed;
    if (totalPossibleActivities === 0) return 0;

    const totalCompleted = this.quizzesCompleted + this.gamesCompleted;
    return Math.round((totalCompleted / totalPossibleActivities) * 100);
});

userProgressSchema.virtual('level').get(function() {
    // Calculate level based on total score
    // Level 1: 0-100 points, Level 2: 101-300 points, etc.
    if (this.totalScore < 100) return 1;
    if (this.totalScore < 300) return 2;
    if (this.totalScore < 600) return 3;
    if (this.totalScore < 1000) return 4;
    if (this.totalScore < 1500) return 5;

    // For higher levels, use exponential scaling
    return Math.floor(Math.sqrt(this.totalScore / 100)) + 1;
});

userProgressSchema.virtual('nextLevelScore').get(function() {
    const currentLevel = this.level;

    if (currentLevel >= 50) {
        // For very high levels, use exponential growth
        return currentLevel * currentLevel * 100;
    }

    // Calculate score needed for next level
    const levelThresholds = [0, 100, 300, 600, 1000, 1500];
    return levelThresholds[currentLevel] || currentLevel * currentLevel * 100;
});

userProgressSchema.virtual('progressToNextLevel').get(function() {
    const nextLevelScore = this.nextLevelScore;
    const currentLevelScore = this.level > 5 ? (this.level - 1) * (this.level - 1) * 100 : 0;
    const scoreInRange = nextLevelScore - currentLevelScore;
    const userScoreInRange = Math.min(this.totalScore - currentLevelScore, scoreInRange);

    return Math.max(0, Math.min(100, Math.round((userScoreInRange / scoreInRange) * 100)));
});

// Instance methods
userProgressSchema.methods.updateQuizCompletion = function(score, totalQuestions, difficulty = 'medium', xpEarned = 0) {
    this.quizzesCompleted++;
    this.totalQuizzesTaken++;
    this.totalScore += score;
    this.lastActive = new Date();

    // Update category stats
    if (this.categoryStats[difficulty]) {
        const prevAverage = this.categoryStats[difficulty].averageScore || 0;
        const prevCount = this.categoryStats[difficulty].quizzesCompleted || 0;

        this.categoryStats[difficulty].quizzesCompleted++;
        this.categoryStats[difficulty].averageScore =
            Math.round(((prevAverage * prevCount) + score) / (prevCount + 1));
        
        // Update XP stats
        this.categoryStats[difficulty].totalXP = (this.categoryStats[difficulty].totalXP || 0) + xpEarned;
    }

    // Update overall averages
    const overallPrevAverage = this.averageQuizScore || 0;
    const overallPrevCount = this.totalQuizzesTaken - 1 || 0;
    this.averageQuizScore = Math.round(((overallPrevAverage * overallPrevCount) + score) / overallPrevCount);

    // Update best score
    if (score > this.bestQuizScore) {
        this.bestQuizScore = score;
    }

    // Mark achievements
    if (this.quizzesCompleted === 1) {
        this.achievements.firstQuiz = true;
    }
    if (score === 100) {
        this.achievements.perfectQuiz = true;
    }

    return this.save();
};

userProgressSchema.methods.updateGameCompletion = function(score, difficulty = 'medium') {
    this.gamesCompleted++;
    this.totalGamesPlayed++;
    this.totalScore += score;
    this.lastActive = new Date();

    // Update category stats
    if (this.categoryStats[difficulty]) {
        const prevAverage = this.categoryStats[difficulty].averageGameScore || 0;
        const prevCount = this.categoryStats[difficulty].gamesCompleted || 0;

        this.categoryStats[difficulty].gamesCompleted++;
        this.categoryStats[difficulty].averageGameScore =
            Math.round(((prevAverage * prevCount) + score) / (prevCount + 1));
    }

    // Update overall averages
    const overallPrevAverage = this.averageGameScore || 0;
    const overallPrevCount = this.totalGamesPlayed - 1 || 0;
    this.averageGameScore = Math.round(((overallPrevAverage * overallPrevCount) + score) / overallPrevCount);

    // Update best score
    if (score > this.bestGameScore) {
        this.bestGameScore = score;
    }

    // Mark achievements
    if (this.gamesCompleted === 1) {
        this.achievements.firstGame = true;
    }

    return this.save();
};

userProgressSchema.methods.updateStreak = function(daysActive) {
    this.currentStreak = daysActive;
    this.lastActive = new Date();

    if (daysActive > this.longestStreak) {
        this.longestStreak = daysActive;
    }

    // Mark streak achievements
    if (daysActive >= 7) {
        this.achievements.weekStreak = true;
    }
    if (daysActive >= 30) {
        this.achievements.monthStreak = true;
    }

    return this.save();
};

userProgressSchema.methods.updateActivity = function() {
    this.lastActive = new Date();
    return this.save();
};

userProgressSchema.methods.getStats = function() {
    return {
        quizzesCompleted: this.quizzesCompleted,
        gamesCompleted: this.gamesCompleted,
        totalScore: this.totalScore,
        currentStreak: this.currentStreak,
        longestStreak: this.longestStreak,
        averageQuizScore: this.averageQuizScore,
        averageGameScore: this.averageGameScore,
        bestQuizScore: this.bestQuizScore,
        bestGameScore: this.bestGameScore,
        level: this.level,
        completionRate: this.completionRate,
        progressToNextLevel: this.progressToNextLevel,
        categoryStats: this.categoryStats,
        achievements: this.achievements,
        lastActive: this.lastActive
    };
};

// Static methods
userProgressSchema.statics.findByUserId = function(userId) {
    return this.findOne({ userId }).populate('userId', 'username email level xp avatarUrl');
};

userProgressSchema.statics.getLeaderboard = function(limit = 10, skip = 0) {
    return this.find({})
        .sort({ totalScore: -1, quizzesCompleted: -1, gamesCompleted: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'username level xp avatarUrl');
};

userProgressSchema.statics.getActiveUsers = function(days = 7) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return this.find({ lastActive: { $gte: cutoffDate } })
        .sort({ lastActive: -1 })
        .populate('userId', 'username level xp avatarUrl');
};

userProgressSchema.statics.getTopPerformers = function(category = 'totalScore', limit = 10) {
    const sortField = category === 'quizzes' ? 'quizzesCompleted' :
                     category === 'games' ? 'gamesCompleted' : 'totalScore';

    return this.find({})
        .sort({ [sortField]: -1 })
        .limit(limit)
        .populate('userId', 'username level xp avatarUrl');
};

// Middleware
userProgressSchema.pre('save', function(next) {
    this.lastActive = new Date();
    next();
});

module.exports = mongoose.model('UserProgress', userProgressSchema);
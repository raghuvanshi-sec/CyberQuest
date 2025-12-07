const mongoose = require('mongoose');

const userGameProgressSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    gameId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Game',
        required: [true, 'Game ID is required']
    },
    score: {
        type: Number,
        default: 0,
        min: [0, 'Score cannot be negative']
    },
    highScore: {
        type: Number,
        default: 0,
        min: [0, 'High score cannot be negative']
    },
    timesPlayed: {
        type: Number,
        default: 0,
        min: [0, 'Times played cannot be negative']
    },
    bestCompletionTime: {
        type: Number,
        min: [0, 'Best completion time cannot be negative']
    },
    lastPlayed: {
        type: Date,
        default: Date.now
    },
    sessions: [{
        sessionId: {
            type: String,
            required: true
        },
        startTime: {
            type: Date,
            required: true
        },
        endTime: Date,
        score: {
            type: Number,
            min: [0, 'Session score cannot be negative']
        },
        completionTime: Number,
        completed: {
            type: Boolean,
            default: false
        },
        difficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard'],
            default: 'medium'
        },
        gameData: mongoose.Schema.Types.Mixed,
        deviceInfo: {
            userAgent: String,
            platform: String
        }
    }],
    statistics: {
        totalPlayTime: {
            type: Number,
            default: 0,
            min: [0, 'Total play time cannot be negative']
        },
        averageScore: {
            type: Number,
            default: 0,
            min: [0, 'Average score cannot be negative']
        },
        averageCompletionTime: {
            type: Number,
            default: 0,
            min: [0, 'Average completion time cannot be negative']
        },
        completedSessions: {
            type: Number,
            default: 0,
            min: [0, 'Completed sessions cannot be negative']
        },
        abandonedSessions: {
            type: Number,
            default: 0,
            min: [0, 'Abandoned sessions cannot be negative']
        },
        favoriteDifficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard']
        },
        longestSession: Number,
        bestStreak: {
            type: Number,
            default: 0
        },
        currentStreak: {
            type: Number,
            default: 0
        }
    },
    achievements: {
        firstPlay: { type: Boolean, default: false },
        perfectScore: { type: Boolean, default: false },
        speedRunner: { type: Boolean, default: false },
        dedicated: { type: Boolean, default: false }, // 10+ plays
        master: { type: Boolean, default: false }, // All difficulties
        timeAttack: { type: Boolean, default: false } // Fast completion
    },
    preferences: {
        defaultDifficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard'],
            default: 'medium'
        },
        soundEnabled: {
            type: Boolean,
            default: true
        },
        musicEnabled: {
            type: Boolean,
            default: true
        },
        graphicsQuality: {
            type: String,
            enum: ['low', 'medium', 'high'],
            default: 'medium'
        }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Compound index to ensure a user can only have one progress record per game
userGameProgressSchema.index({ userId: 1, gameId: 1 }, { unique: true });

// Additional indexes for performance
userGameProgressSchema.index({ userId: 1 });
userGameProgressSchema.index({ gameId: 1 });
userGameProgressSchema.index({ highScore: -1 });
userGameProgressSchema.index({ timesPlayed: -1 });
userGameProgressSchema.index({ lastPlayed: -1 });

// Virtual fields
userGameProgressSchema.virtual('successRate').get(function() {
    if (this.timesPlayed === 0) return 0;
    const totalSessions = this.statistics.completedSessions + this.statistics.abandonedSessions;
    if (totalSessions === 0) return 0;
    return Math.round((this.statistics.completedSessions / totalSessions) * 100);
});

userGameProgressSchema.virtual('isHighScore').get(function() {
    return this.score >= this.highScore;
});

userGameProgressSchema.virtual('skillLevel').get(function() {
    if (this.highScore >= 90) return 'expert';
    if (this.highScore >= 70) return 'advanced';
    if (this.highScore >= 50) return 'intermediate';
    return 'beginner';
});

userGameProgressSchema.virtual('recentSession').get(function() {
    if (this.sessions.length === 0) return null;
    return this.sessions[this.sessions.length - 1];
});

userGameProgressSchema.virtual('daysSinceLastPlay').get(function() {
    const now = new Date();
    const diffTime = Math.abs(now - this.lastPlayed);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
});

// Instance methods
userGameProgressSchema.methods.startSession = function(sessionId, difficulty = 'medium', gameData = null) {
    const session = {
        sessionId,
        startTime: new Date(),
        score: 0,
        completionTime: 0,
        completed: false,
        difficulty,
        gameData
    };

    this.sessions.push(session);
    this.lastPlayed = new Date();

    return this.save();
};

userGameProgressSchema.methods.completeSession = function(sessionId, score, completionTime, deviceInfo = null) {
    const sessionIndex = this.sessions.findIndex(s => s.sessionId === sessionId);
    if (sessionIndex === -1) {
        throw new Error('Session not found');
    }

    const session = this.sessions[sessionIndex];
    session.endTime = new Date();
    session.score = score;
    session.completionTime = completionTime;
    session.completed = true;

    if (deviceInfo) {
        session.deviceInfo = deviceInfo;
    }

    // Update game progress
    this.score = Math.max(this.score, score);
    this.timesPlayed += 1;
    this.lastPlayed = new Date();

    // Update statistics
    this.statistics.completedSessions += 1;
    this.statistics.totalPlayTime += completionTime;

    // Update scores and times
    const allScores = [...this.sessions.filter(s => s.completed).map(s => s.score)];
    this.statistics.averageScore = Math.round(allScores.reduce((sum, score) => sum + score, 0) / allScores.length);

    if (score > this.highScore) {
        this.highScore = score;
    }

    if (!this.bestCompletionTime || completionTime < this.bestCompletionTime) {
        this.bestCompletionTime = completionTime;
    }

    const completionTimes = this.sessions.filter(s => s.completed && s.completionTime).map(s => s.completionTime);
    this.statistics.averageCompletionTime = Math.round(completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length);

    // Update streak
    this.statistics.currentStreak += 1;
    if (this.statistics.currentStreak > this.statistics.bestStreak) {
        this.statistics.bestStreak = this.statistics.currentStreak;
    }

    // Update longest session
    if (!this.statistics.longestSession || completionTime > this.statistics.longestSession) {
        this.statistics.longestSession = completionTime;
    }

    // Check achievements
    this.checkAchievements(score, completionTime);

    return this.save();
};

userGameProgressSchema.methods.abandonSession = function(sessionId) {
    const sessionIndex = this.sessions.findIndex(s => s.sessionId === sessionId);
    if (sessionIndex === -1) {
        throw new Error('Session not found');
    }

    const session = this.sessions[sessionIndex];
    session.endTime = new Date();
    session.completed = false;

    this.statistics.abandonedSessions += 1;
    this.statistics.currentStreak = 0;

    return this.save();
};

userGameProgressSchema.methods.checkAchievements = function(score, completionTime) {
    // First play achievement
    if (this.timesPlayed === 1 && !this.achievements.firstPlay) {
        this.achievements.firstPlay = true;
    }

    // Perfect score achievement
    if (score === 100 && !this.achievements.perfectScore) {
        this.achievements.perfectScore = true;
    }

    // Speed runner achievement (completed in under 75% of average time)
    const Game = mongoose.model('Game');
    Game.findById(this.gameId).then(game => {
        if (game && completionTime < (game.gameConfig.timeLimit * 0.75)) {
            if (!this.achievements.speedRunner) {
                this.achievements.speedRunner = true;
            }
        }
    });

    // Dedicated achievement (10+ plays)
    if (this.timesPlayed >= 10 && !this.achievements.dedicated) {
        this.achievements.dedicated = true;
    }

    // Time attack achievement (very fast completion)
    if (completionTime < 60 && !this.achievements.timeAttack) {
        this.achievements.timeAttack = true;
    }
};

userGameProgressSchema.methods.updatePreferences = function(preferences) {
    Object.assign(this.preferences, preferences);
    return this.save();
};

userGameProgressSchema.methods.getRecentSessions = function(limit = 5) {
    return this.sessions
        .filter(s => s.completed)
        .sort((a, b) => b.startTime - a.startTime)
        .slice(0, limit);
};

userGameProgressSchema.methods.getPerformanceStats = function() {
    const completedSessions = this.sessions.filter(s => s.completed);
    const scores = completedSessions.map(s => s.score);
    const times = completedSessions.map(s => s.completionTime);

    return {
        totalSessions: this.sessions.length,
        completedSessions: this.statistics.completedSessions,
        abandonedSessions: this.statistics.abandonedSessions,
        successRate: this.successRate,
        highScore: this.highScore,
        averageScore: this.statistics.averageScore,
        bestCompletionTime: this.bestCompletionTime,
        averageCompletionTime: this.statistics.averageCompletionTime,
        totalPlayTime: this.statistics.totalPlayTime,
        skillLevel: this.skillLevel,
        currentStreak: this.statistics.currentStreak,
        bestStreak: this.statistics.bestStreak,
        achievements: this.achievements,
        preferences: this.preferences
    };
};

// Static methods
userGameProgressSchema.statics.findByUser = function(userId, options = {}) {
    const { limit = null, skip = 0, sort = { lastPlayed: -1 } } = options;

    let query = this.find({ userId }).sort(sort).skip(skip);

    if (limit) {
        query = query.limit(limit);
    }

    return query.populate('gameId', 'name difficulty gameType maxScore');
};

userGameProgressSchema.statics.findByGame = function(gameId, options = {}) {
    const { limit = null, skip = 0, sort = { highScore: -1 } } = options;

    let query = this.find({ gameId }).sort(sort).skip(skip);

    if (limit) {
        query = query.limit(limit);
    }

    return query.populate('userId', 'username level xp avatarUrl');
};

userGameProgressSchema.statics.getUserGameStats = async function(userId) {
    return this.aggregate([
        { $match: { userId } },
        {
            $group: {
                _id: null,
                totalGames: { $sum: 1 },
                totalSessions: { $sum: '$timesPlayed' },
                totalHighScore: { $sum: '$highScore' },
                averageHighScore: { $avg: '$highScore' },
                bestGame: { $max: '$highScore' },
                totalPlayTime: { $sum: '$statistics.totalPlayTime' },
                averagePlayTime: { $avg: '$statistics.totalPlayTime' },
                completedSessions: { $sum: '$statistics.completedSessions' },
                abandonedSessions: { $sum: '$statistics.abandonedSessions' },
                achievements: {
                    $push: {
                        firstPlay: '$achievements.firstPlay',
                        perfectScore: '$achievements.perfectScore',
                        speedRunner: '$achievements.speedRunner',
                        dedicated: '$achievements.dedicated',
                        master: '$achievements.master',
                        timeAttack: '$achievements.timeAttack'
                    }
                }
            }
        },
        {
            $addFields: {
                overallSuccessRate: {
                    $multiply: [{
                        $divide: ['$completedSessions', {
                            $add: ['$completedSessions', '$abandonedSessions']
                        }]
                    }, 100]
                },
                allFirstPlay: { $allElementsTrue: ['$achievements.firstPlay'] },
                allPerfectScore: { $allElementsTrue: ['$achievements.perfectScore'] },
                allSpeedRunner: { $allElementsTrue: ['$achievements.speedRunner'] },
                allDedicated: { $allElementsTrue: ['$achievements.dedicated'] },
                allMaster: { $allElementsTrue: ['$achievements.master'] },
                allTimeAttack: { $allElementsTrue: ['$achievements.timeAttack'] }
            }
        }
    ]);
};

userGameProgressSchema.statics.getGameLeaderboard = function(gameId, limit = 10) {
    return this.find({ gameId })
        .sort({ highScore: -1, lastPlayed: -1 })
        .limit(limit)
        .populate('userId', 'username level xp avatarUrl')
        .select('userId highScore timesPlayed bestCompletionTime lastPlayed');
};

userGameProgressSchema.statics.getMostPlayedGames = function(limit = 10) {
    return this.aggregate([
        {
            $group: {
                _id: '$gameId',
                totalPlayers: { $sum: 1 },
                totalSessions: { $sum: '$timesPlayed' },
                averageHighScore: { $avg: '$highScore' },
                bestOverallScore: { $max: '$highScore' }
            }
        },
        { $sort: { totalSessions: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'games',
                localField: '_id',
                foreignField: '_id',
                as: 'game'
            }
        },
        { $unwind: '$game' },
        {
            $project: {
                game: '$game',
                totalPlayers: 1,
                totalSessions: 1,
                averageHighScore: 1,
                bestOverallScore: 1
            }
        }
    ]);
};

// Middleware
userGameProgressSchema.pre('save', async function(next) {
    // Update game's play count when a new session is completed
    if (this.isModified('sessions')) {
        const newSessions = this.sessions.filter(s => s.isNew);
        if (newSessions.length > 0) {
            try {
                const Game = mongoose.model('Game');
                await Game.findByIdAndUpdate(this.gameId, { $inc: { playCount: 1 } });
            } catch (error) {
                // Don't fail the save if game update fails
                console.error('Error updating game play count:', error);
            }
        }
    }

    next();
});

userGameProgressSchema.post('save', async function(doc) {
    // Update user progress and check for badges in background
    if (doc.isModified('highScore') || doc.isModified('timesPlayed')) {
        try {
            const UserProgress = mongoose.model('UserProgress');
            const Badge = mongoose.model('Badge');

            // Update user progress
            await UserProgress.findOneAndUpdate(
                { userId: doc.userId },
                {
                    $inc: { gamesCompleted: 1, totalScore: doc.highScore },
                    $set: {
                        lastActive: new Date(),
                        bestGameScore: Math.max(doc.highScore, doc.score)
                    }
                },
                { upsert: true, new: true }
            ).then(progress => {
                progress.updateGameCompletion(doc.highScore);
            });

            // Check for badge awards
            await Badge.checkAndAwardBadges(doc.userId, 'game_complete', {
                score: doc.highScore,
                gameType: 'unknown', // Would need to fetch game
                timesPlayed: doc.timesPlayed
            });
        } catch (error) {
            // Don't throw error in post-save middleware
            console.error('Error updating user game progress:', error);
        }
    }
});

module.exports = mongoose.model('UserGameProgress', userGameProgressSchema);
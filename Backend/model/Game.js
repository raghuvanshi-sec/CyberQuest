const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Game name is required'],
        trim: true,
        maxlength: [100, 'Game name cannot exceed 100 characters']
    },
    description: {
        type: String,
        required: [true, 'Game description is required'],
        trim: true,
        maxlength: [500, 'Game description cannot exceed 500 characters']
    },
    difficulty: {
        type: String,
        required: [true, 'Game difficulty is required'],
        enum: {
            values: ['easy', 'medium', 'hard'],
            message: 'Difficulty must be easy, medium, or hard'
        }
    },
    maxScore: {
        type: Number,
        required: [true, 'Max score is required'],
        min: [0, 'Max score cannot be negative'],
        default: 100
    },
    gameType: {
        type: String,
        required: [true, 'Game type is required'],
        enum: {
            values: ['password', 'phishing', 'network', 'malware', 'encryption'],
            message: 'Game type must be password, phishing, network, malware, or encryption'
        }
    },
    gameConfig: {
        timeLimit: {
            type: Number,
            min: [0, 'Time limit cannot be negative'],
            default: 300 // 5 minutes in seconds
        },
        rounds: {
            type: Number,
            min: [1, 'Rounds must be at least 1'],
            default: 5
        },
        scorePerRound: {
            type: Number,
            min: [0, 'Score per round cannot be negative'],
            default: 20
        },
        timeBonus: {
            type: Number,
            min: [0, 'Time bonus cannot be negative'],
            default: 1
        },
        lives: {
            type: Number,
            min: [0, 'Lives cannot be negative'],
            default: 3
        },
        hintsAvailable: {
            type: Number,
            min: [0, 'Hints available cannot be negative'],
            default: 3
        }
    },
    instructions: {
        type: String,
        trim: true,
        maxlength: [2000, 'Instructions cannot exceed 2000 characters']
    },
    learningObjectives: [{
        type: String,
        trim: true
    }],
    tags: [{
        type: String,
        trim: true,
        lowercase: true
    }],
    isActive: {
        type: Boolean,
        default: true
    },
    playCount: {
        type: Number,
        default: 0,
        min: [0, 'Play count cannot be negative']
    },
    averageScore: {
        type: Number,
        default: 0,
        min: [0, 'Average score cannot be negative'],
        max: [100, 'Average score cannot exceed 100']
    },
    bestScore: {
        type: Number,
        default: 0,
        min: [0, 'Best score cannot be negative']
    },
    averageCompletionTime: {
        type: Number,
        default: 0,
        min: [0, 'Average completion time cannot be negative']
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
gameSchema.index({ gameType: 1 });
gameSchema.index({ difficulty: 1 });
gameSchema.index({ isActive: 1 });
gameSchema.index({ averageScore: -1 });
gameSchema.index({ playCount: -1 });
gameSchema.index({ createdAt: -1 });
gameSchema.index({ tags: 1 });

// Virtual fields
gameSchema.virtual('difficultyEmoji').get(function() {
    const emojis = {
        easy: '🟢',
        medium: '🟡',
        hard: '🔴'
    };
    return emojis[this.difficulty] || '⚪';
});

gameSchema.virtual('typeEmoji').get(function() {
    const emojis = {
        password: '🔐',
        phishing: '🎣',
        network: '🌐',
        malware: '💀',
        encryption: '🔒'
    };
    return emojis[this.gameType] || '🎮';
});

gameSchema.virtual('popularity').get(function() {
    // Calculate popularity score based on play count and average score
    const playScore = Math.min(this.playCount / 100, 1) * 50; // Max 50 points for plays
    const scoreScore = (this.averageScore / 100) * 50; // Max 50 points for quality
    return Math.round(playScore + scoreScore);
});

gameSchema.virtual('estimatedTime').get(function() {
    return Math.round(this.gameConfig.timeLimit / 60); // Convert seconds to minutes
});

// Instance methods
gameSchema.methods.incrementPlayCount = function() {
    this.playCount += 1;
    return this.save();
};

gameSchema.methods.updateStats = function(newScore, completionTime) {
    // Update average score
    const totalPlayers = this.playCount || 1;
    this.averageScore = Math.round(((this.averageScore * (totalPlayers - 1)) + newScore) / totalPlayers);

    // Update best score
    if (newScore > this.bestScore) {
        this.bestScore = newScore;
    }

    // Update average completion time
    if (completionTime > 0) {
        this.averageCompletionTime = Math.round(((this.averageCompletionTime * (totalPlayers - 1)) + completionTime) / totalPlayers);
    }

    return this.save();
};

gameSchema.methods.getGameInfo = function() {
    return {
        id: this._id,
        name: this.name,
        description: this.description,
        difficulty: this.difficulty,
        difficultyEmoji: this.difficultyEmoji,
        gameType: this.gameType,
        typeEmoji: this.typeEmoji,
        maxScore: this.maxScore,
        estimatedTime: this.estimatedTime,
        instructions: this.instructions,
        learningObjectives: this.learningObjectives,
        tags: this.tags,
        gameConfig: this.gameConfig,
        stats: {
            playCount: this.playCount,
            averageScore: this.averageScore,
            bestScore: this.bestScore,
            averageCompletionTime: this.averageCompletionTime,
            popularity: this.popularity
        },
        isActive: this.isActive,
        createdAt: this.createdAt
    };
};

// Static methods
gameSchema.statics.findByType = function(gameType) {
    return this.find({ gameType, isActive: true });
};

gameSchema.statics.findByDifficulty = function(difficulty) {
    return this.find({ difficulty, isActive: true });
};

gameSchema.statics.findActive = function() {
    return this.find({ isActive: true }).sort({ createdAt: 1 });
};

gameSchema.statics.getLeaderboard = function(gameId, limit = 10) {
    return this.aggregate([
        { $match: { _id: gameId } },
        {
            $lookup: {
                from: 'usergameprogresses',
                localField: '_id',
                foreignField: 'gameId',
                as: 'progress'
            }
        },
        { $unwind: '$progress' },
        {
            $lookup: {
                from: 'users',
                localField: 'progress.userId',
                foreignField: '_id',
                as: 'user'
            }
        },
        { $unwind: '$user' },
        {
            $project: {
                username: '$user.username',
                avatarUrl: '$user.avatarUrl',
                level: '$user.level',
                xp: '$user.xp',
                highScore: '$progress.highScore',
                timesPlayed: '$progress.timesPlayed',
                bestCompletionTime: '$progress.bestCompletionTime',
                lastPlayed: '$progress.lastPlayed'
            }
        },
        { $sort: { highScore: -1, lastPlayed: 1 } },
        { $limit: limit }
    ]);
};

gameSchema.statics.getMostPlayed = function(limit = 5) {
    return this.find({ isActive: true })
        .sort({ playCount: -1 })
        .limit(limit)
        .select('name difficulty gameType playCount averageScore');
};

gameSchema.statics.getHighestRated = function(limit = 5) {
    return this.find({ isActive: true, playCount: { $gte: 10 } })
        .sort({ averageScore: -1 })
        .limit(limit)
        .select('name difficulty gameType playCount averageScore');
};

gameSchema.statics.searchByTag = function(tag) {
    return this.find({
        tags: { $in: [new RegExp(tag, 'i')] },
        isActive: true
    });
};

// Middleware
gameSchema.pre('save', function(next) {
    // Ensure game config has all required fields
    if (!this.gameConfig) {
        this.gameConfig = {};
    }

    const defaults = {
        timeLimit: 300,
        rounds: 5,
        scorePerRound: 20,
        timeBonus: 1,
        lives: 3,
        hintsAvailable: 3
    };

    Object.keys(defaults).forEach(key => {
        if (this.gameConfig[key] === undefined) {
            this.gameConfig[key] = defaults[key];
        }
    });

    next();
});

module.exports = mongoose.model('Game', gameSchema);
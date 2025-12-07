const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
    questionText: {
        type: String,
        required: [true, 'Question text is required'],
        trim: true,
        maxlength: [1000, 'Question text cannot exceed 1000 characters']
    },
    optionA: {
        type: String,
        required: [true, 'Option A is required'],
        trim: true,
        maxlength: [200, 'Option cannot exceed 200 characters']
    },
    optionB: {
        type: String,
        required: [true, 'Option B is required'],
        trim: true,
        maxlength: [200, 'Option cannot exceed 200 characters']
    },
    optionC: {
        type: String,
        required: [true, 'Option C is required'],
        trim: true,
        maxlength: [200, 'Option cannot exceed 200 characters']
    },
    optionD: {
        type: String,
        required: [true, 'Option D is required'],
        trim: true,
        maxlength: [200, 'Option cannot exceed 200 characters']
    },
    correctAnswer: {
        type: String,
        required: [true, 'Correct answer is required'],
        enum: {
            values: ['a', 'b', 'c', 'd'],
            message: 'Correct answer must be a, b, c, or d'
        }
    },
    explanation: {
        type: String,
        trim: true,
        maxlength: [1000, 'Explanation cannot exceed 1000 characters']
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium'
    },
    category: {
        type: String,
        trim: true,
        maxlength: [50, 'Category cannot exceed 50 characters']
    },
    tags: [{
        type: String,
        trim: true,
        lowercase: true
    }]
});

const quizSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Quiz title is required'],
        trim: true,
        maxlength: [200, 'Quiz title cannot exceed 200 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [1000, 'Quiz description cannot exceed 1000 characters']
    },
    difficulty: {
        type: String,
        required: [true, 'Quiz difficulty is required'],
        enum: {
            values: ['easy', 'medium', 'hard'],
            message: 'Difficulty must be easy, medium, or hard'
        }
    },
    estimatedTime: {
        type: Number,
        required: [true, 'Estimated time is required'],
        min: [1, 'Estimated time must be at least 1 minute'],
        max: [120, 'Estimated time cannot exceed 120 minutes']
    },
    questions: [questionSchema],
    tags: [{
        type: String,
        trim: true,
        lowercase: true
    }],
    category: {
        type: String,
        trim: true,
        maxlength: [50, 'Category cannot exceed 50 characters']
    },
    learningObjectives: [{
        type: String,
        trim: true
    }],
    prerequisites: [{
        type: String,
        trim: true
    }],
    isActive: {
        type: Boolean,
        default: true
    },
    attemptCount: {
        type: Number,
        default: 0,
        min: [0, 'Attempt count cannot be negative']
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
        min: [0, 'Best score cannot be negative'],
        max: [100, 'Best score cannot exceed 100']
    },
    averageCompletionTime: {
        type: Number,
        default: 0,
        min: [0, 'Average completion time cannot be negative']
    },
    passThreshold: {
        type: Number,
        default: 70,
        min: [0, 'Pass threshold cannot be negative'],
        max: [100, 'Pass threshold cannot exceed 100']
    },
    isTimed: {
        type: Boolean,
        default: true
    },
    allowRetries: {
        type: Boolean,
        default: true
    },
    maxAttempts: {
        type: Number,
        default: 0,
        min: [0, 'Max attempts cannot be negative']
    },
    shuffleQuestions: {
        type: Boolean,
        default: true
    },
    shuffleAnswers: {
        type: Boolean,
        default: false
    },
    showCorrectAnswers: {
        type: Boolean,
        default: true
    },
    showExplanation: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
quizSchema.index({ difficulty: 1 });
quizSchema.index({ category: 1 });
quizSchema.index({ tags: 1 });
quizSchema.index({ isActive: 1 });
quizSchema.index({ averageScore: -1 });
quizSchema.index({ attemptCount: -1 });
quizSchema.index({ createdAt: -1 });

// Virtual fields
quizSchema.virtual('totalQuestions').get(function() {
    return this.questions ? this.questions.length : 0;
});

quizSchema.virtual('difficultyEmoji').get(function() {
    const emojis = {
        easy: '🟢',
        medium: '🟡',
        hard: '🔴'
    };
    return emojis[this.difficulty] || '⚪';
});

quizSchema.virtual('passRate').get(function() {
    if (this.attemptCount === 0) return 0;
    // This would be calculated from actual attempts in a real implementation
    return Math.round((this.averageScore / 100) * this.passThreshold);
});

quizSchema.virtual('popularity').get(function() {
    // Calculate popularity based on attempts and average score
    const attemptScore = Math.min(this.attemptCount / 50, 1) * 50; // Max 50 points for attempts
    const scoreScore = (this.averageScore / 100) * 50; // Max 50 points for quality
    return Math.round(attemptScore + scoreScore);
});

// Instance methods
quizSchema.methods.incrementAttempts = function() {
    this.attemptCount += 1;
    return this.save();
};

quizSchema.methods.updateStats = function(newScore, completionTime) {
    // Update average score
    const totalAttempts = this.attemptCount || 1;
    this.averageScore = Math.round(((this.averageScore * (totalAttempts - 1)) + newScore) / totalAttempts);

    // Update best score
    if (newScore > this.bestScore) {
        this.bestScore = newScore;
    }

    // Update average completion time
    if (completionTime > 0) {
        this.averageCompletionTime = Math.round(((this.averageCompletionTime * (totalAttempts - 1)) + completionTime) / totalAttempts);
    }

    return this.save();
};

quizSchema.methods.getRandomQuestions = function(count = null) {
    if (!this.questions || this.questions.length === 0) {
        return [];
    }

    const questionsToReturn = count ? Math.min(count, this.questions.length) : this.questions.length;

    if (this.shuffleQuestions) {
        // Fisher-Yates shuffle
        const shuffled = [...this.questions];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled.slice(0, questionsToReturn);
    }

    return this.questions.slice(0, questionsToReturn);
};

quizSchema.methods.shuffleAnswersForQuestion = function(question) {
    if (!this.shuffleAnswers) {
        return question;
    }

    const options = [
        { key: 'a', text: question.optionA, isCorrect: question.correctAnswer === 'a' },
        { key: 'b', text: question.optionB, isCorrect: question.correctAnswer === 'b' },
        { key: 'c', text: question.optionC, isCorrect: question.correctAnswer === 'c' },
        { key: 'd', text: question.optionD, isCorrect: question.correctAnswer === 'd' }
    ];

    // Shuffle the options
    for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
    }

    return {
        ...question.toObject(),
        shuffledOptions: options
    };
};

quizSchema.methods.canAttempt = function(userId, previousAttempts = []) {
    // Check if quiz is active
    if (!this.isActive) {
        return { canAttempt: false, reason: 'Quiz is not active' };
    }

    // Check if retries are allowed
    if (!this.allowRetries && previousAttempts.length > 0) {
        return { canAttempt: false, reason: 'Retries are not allowed for this quiz' };
    }

    // Check max attempts limit
    if (this.maxAttempts > 0 && previousAttempts.length >= this.maxAttempts) {
        return { canAttempt: false, reason: 'Maximum attempts reached' };
    }

    return { canAttempt: true };
};

quizSchema.methods.getQuizInfo = function() {
    return {
        id: this._id,
        title: this.title,
        description: this.description,
        difficulty: this.difficulty,
        difficultyEmoji: this.difficultyEmoji,
        estimatedTime: this.estimatedTime,
        totalQuestions: this.totalQuestions,
        category: this.category,
        tags: this.tags,
        learningObjectives: this.learningObjectives,
        prerequisites: this.prerequisites,
        settings: {
            isTimed: this.isTimed,
            allowRetries: this.allowRetries,
            maxAttempts: this.maxAttempts,
            shuffleQuestions: this.shuffleQuestions,
            shuffleAnswers: this.shuffleAnswers,
            showCorrectAnswers: this.showCorrectAnswers,
            showExplanation: this.showExplanation,
            passThreshold: this.passThreshold
        },
        stats: {
            attemptCount: this.attemptCount,
            averageScore: this.averageScore,
            bestScore: this.bestScore,
            averageCompletionTime: this.averageCompletionTime,
            passRate: this.passRate,
            popularity: this.popularity
        },
        isActive: this.isActive,
        createdAt: this.createdAt
    };
};

// Static methods
quizSchema.statics.findByDifficulty = function(difficulty) {
    return this.find({ difficulty, isActive: true });
};

quizSchema.statics.findByCategory = function(category) {
    return this.find({ category, isActive: true });
};

quizSchema.statics.findActive = function() {
    return this.find({ isActive: true }).sort({ createdAt: 1 });
};

quizSchema.statics.searchByTag = function(tag) {
    return this.find({
        tags: { $in: [new RegExp(tag, 'i')] },
        isActive: true
    });
};

quizSchema.statics.getLeaderboard = function(quizId, limit = 10) {
    return this.aggregate([
        { $match: { _id: quizId } },
        {
            $lookup: {
                from: 'quizattempts',
                localField: '_id',
                foreignField: 'quizId',
                as: 'attempts'
            }
        },
        { $unwind: '$attempts' },
        {
            $lookup: {
                from: 'users',
                localField: 'attempts.userId',
                foreignField: '_id',
                as: 'user'
            }
        },
        { $unwind: '$user' },
        {
            $group: {
                _id: '$attempts.userId',
                user: { $first: '$user' },
                bestScore: { $max: '$attempts.score' },
                totalAttempts: { $sum: 1 },
                averageScore: { $avg: '$attempts.score' },
                lastAttempt: { $max: '$attempts.completedAt' }
            }
        },
        {
            $project: {
                username: '$user.username',
                avatarUrl: '$user.avatarUrl',
                level: '$user.level',
                xp: '$user.xp',
                bestScore: 1,
                totalAttempts: 1,
                averageScore: 1,
                lastAttempt: 1
            }
        },
        { $sort: { bestScore: -1, lastAttempt: 1 } },
        { $limit: limit }
    ]);
};

quizSchema.statics.getMostPopular = function(limit = 5) {
    return this.find({ isActive: true, attemptCount: { $gte: 5 } })
        .sort({ attemptCount: -1 })
        .limit(limit)
        .select('title difficulty estimatedTime attemptCount averageScore');
};

quizSchema.statics.getHighestRated = function(limit = 5) {
    return this.find({ isActive: true, attemptCount: { $gte: 10 } })
        .sort({ averageScore: -1 })
        .limit(limit)
        .select('title difficulty estimatedTime attemptCount averageScore');
};

// Middleware
quizSchema.pre('save', function(next) {
    // Ensure totalQuestions is updated when questions array changes
    if (this.isModified('questions')) {
        // Validate that questions have valid correct answers
        const validAnswers = ['a', 'b', 'c', 'd'];
        this.questions.forEach((question, index) => {
            if (!validAnswers.includes(question.correctAnswer)) {
                return next(new Error(`Question ${index + 1} has invalid correct answer: ${question.correctAnswer}`));
            }
        });
    }

    next();
});

module.exports = mongoose.model('Quiz', quizSchema);
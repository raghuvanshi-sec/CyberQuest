const mongoose = require('mongoose');

const quizAttemptSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required']
    },
    quizId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Quiz',
        required: [true, 'Quiz ID is required']
    },
    sessionId: {
        type: String,
        required: [true, 'Session ID is required'],
        trim: true
    },
    score: {
        type: Number,
        required: [true, 'Score is required'],
        min: [0, 'Score cannot be negative'],
        max: [100, 'Score cannot exceed 100']
    },
    xpEarned: {
        type: Number,
        default: 0
    },
    totalQuestions: {
        type: Number,
        required: [true, 'Total questions is required'],
        min: [1, 'Total questions must be at least 1']
    },
    correctAnswers: {
        type: Number,
        required: [true, 'Correct answers count is required'],
        min: [0, 'Correct answers cannot be negative'],
        max: [100, 'Correct answers cannot exceed 100']
    },
    completionTime: {
        type: Number,
        required: [true, 'Completion time is required'],
        min: [0, 'Completion time cannot be negative']
    },
    startedAt: {
        type: Date,
        required: [true, 'Start time is required']
    },
    completedAt: {
        type: Date,
        default: Date.now
    },
    timeLimit: {
        type: Number,
        min: [0, 'Time limit cannot be negative']
    },
    answers: [{
        questionId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },
        questionOrder: {
            type: Number,
            required: true
        },
        selectedAnswer: {
            type: String,
            enum: ['a', 'b', 'c', 'd'],
            required: true
        },
        isCorrect: {
            type: Boolean,
            required: true
        },
        timeSpent: {
            type: Number,
            min: [0, 'Time spent cannot be negative']
        }
    }],
    status: {
        type: String,
        enum: ['in_progress', 'completed', 'abandoned', 'expired'],
        default: 'in_progress'
    },
    passed: {
        type: Boolean
    },
    attempts: {
        type: Number,
        default: 1,
        min: [1, 'Attempts must be at least 1']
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
    deviceInfo: {
        userAgent: String,
        platform: String,
        screenResolution: String
    },
    location: {
        country: String,
        city: String,
        timezone: String
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for performance
quizAttemptSchema.index({ userId: 1, quizId: 1 });
quizAttemptSchema.index({ userId: 1 });
quizAttemptSchema.index({ quizId: 1 });
quizAttemptSchema.index({ status: 1 });
quizAttemptSchema.index({ completedAt: -1 });
quizAttemptSchema.index({ score: -1 });
quizAttemptSchema.index({ sessionId: 1 }, { unique: true });

// Virtual fields
quizAttemptSchema.virtual('accuracy').get(function() {
    if (this.totalQuestions === 0) return 0;
    return Math.round((this.correctAnswers / this.totalQuestions) * 100);
});

quizAttemptSchema.virtual('timePerQuestion').get(function() {
    if (this.totalQuestions === 0) return 0;
    return Math.round(this.completionTime / this.totalQuestions);
});

quizAttemptSchema.virtual('isPerfect').get(function() {
    return this.score === 100;
});

quizAttemptSchema.virtual('isFast').get(function() {
    // Consider fast if completed in less than 75% of time limit
    if (!this.timeLimit) return false;
    return this.completionTime < (this.timeLimit * 0.75);
});

quizAttemptSchema.virtual('performance').get(function() {
    if (this.score >= 90) return 'excellent';
    if (this.score >= 80) return 'great';
    if (this.score >= 70) return 'good';
    if (this.score >= 60) return 'fair';
    return 'needs_improvement';
});

// Instance methods
quizAttemptSchema.methods.addAnswer = function(questionId, questionOrder, selectedAnswer, isCorrect, timeSpent = 0) {
    this.answers.push({
        questionId,
        questionOrder,
        selectedAnswer,
        isCorrect,
        timeSpent
    });
    return this.save();
};

quizAttemptSchema.methods.calculateScore = function() {
    if (this.answers.length === 0) {
        this.score = 0;
        this.correctAnswers = 0;
    } else {
        this.correctAnswers = this.answers.filter(answer => answer.isCorrect).length;
        this.score = Math.round((this.correctAnswers / this.totalQuestions) * 100);
    }

    // Set passed status based on quiz pass threshold (would need to fetch quiz)
    this.passed = this.score >= 70; // Default threshold

    return this.save();
};

quizAttemptSchema.methods.complete = function() {
    this.status = 'completed';
    this.completedAt = new Date();
    this.completionTime = this.completedAt - this.startedAt;
    return this.calculateScore();
};

quizAttemptSchema.methods.abandon = function() {
    this.status = 'abandoned';
    this.completedAt = new Date();
    this.completionTime = this.completedAt - this.startedAt;
    return this.calculateScore();
};

quizAttemptSchema.methods.expire = function() {
    this.status = 'expired';
    this.completedAt = new Date();
    this.completionTime = this.completedAt - this.startedAt;
    return this.calculateScore();
};

quizAttemptSchema.methods.updatePerformanceStats = async function() {
    const Quiz = mongoose.model('Quiz');
    const quiz = await Quiz.findById(this.quizId);

    if (quiz) {
        this.passed = this.score >= quiz.passThreshold;

        // Get user's previous attempts for this quiz
        const previousAttempts = await this.constructor.find({
            userId: this.userId,
            quizId: this.quizId,
            status: 'completed'
        }).sort({ completedAt: 1 });

        const allScores = [...previousAttempts.map(a => a.score), this.score];
        this.averageScore = Math.round(allScores.reduce((sum, score) => sum + score, 0) / allScores.length);
        this.bestScore = Math.max(...allScores);
        this.attempts = allScores.length;
    }

    return this.save();
};

quizAttemptSchema.methods.getAttemptSummary = function() {
    return {
        id: this._id,
        quizId: this.quizId,
        userId: this.userId,
        sessionId: this.sessionId,
        score: this.score,
        accuracy: this.accuracy,
        correctAnswers: this.correctAnswers,
        totalQuestions: this.totalQuestions,
        completionTime: this.completionTime,
        timePerQuestion: this.timePerQuestion,
        performance: this.performance,
        passed: this.passed,
        status: this.status,
        attempts: this.attempts,
        averageScore: this.averageScore,
        bestScore: this.bestScore,
        startedAt: this.startedAt,
        completedAt: this.completedAt
    };
};

// Static methods
quizAttemptSchema.statics.findByUser = function(userId, options = {}) {
    const { status = null, limit = null, skip = 0, sort = { completedAt: -1 } } = options;

    let query = { userId };
    if (status) {
        query.status = status;
    }

    let attemptQuery = this.find(query).sort(sort).skip(skip);

    if (limit) {
        attemptQuery = attemptQuery.limit(limit);
    }

    return attemptQuery.populate('quizId', 'title difficulty estimatedTime');
};

quizAttemptSchema.statics.findByQuiz = function(quizId, options = {}) {
    const { status = 'completed', limit = null, skip = 0, sort = { score: -1 } } = options;

    let query = { quizId, status };

    let attemptQuery = this.find(query).sort(sort).skip(skip);

    if (limit) {
        attemptQuery = attemptQuery.limit(limit);
    }

    return attemptQuery.populate('userId', 'username level xp avatarUrl');
};

quizAttemptSchema.statics.findBySession = function(sessionId) {
    return this.findOne({ sessionId })
        .populate('quizId')
        .populate('userId', 'username level xp');
};

quizAttemptSchema.statics.getUserQuizHistory = async function(userId, quizId = null) {
    const matchStage = quizId
        ? { userId, quizId, status: 'completed' }
        : { userId, status: 'completed' };

    return this.aggregate([
        { $match: matchStage },
        {
            $group: {
                _id: quizId ? '$quizId' : null,
                attempts: { $sum: 1 },
                averageScore: { $avg: '$score' },
                bestScore: { $max: '$score' },
                totalCorrectAnswers: { $sum: '$correctAnswers' },
                totalQuestions: { $sum: '$totalQuestions' },
                averageCompletionTime: { $avg: '$completionTime' },
                firstAttempt: { $min: '$completedAt' },
                lastAttempt: { $max: '$completedAt' },
                passedCount: {
                    $sum: { $cond: ['$passed', 1, 0] }
                }
            }
        },
        {
            $addFields: {
                accuracy: { $multiply: [{ $divide: ['$totalCorrectAnswers', '$totalQuestions'] }, 100] },
                passRate: { $multiply: [{ $divide: ['$passedCount', '$attempts'] }, 100] }
            }
        },
        {
            $lookup: {
                from: 'quizzes',
                localField: '_id',
                foreignField: '_id',
                as: 'quiz'
            }
        },
        { $unwind: '$quiz' }
    ]);
};

quizAttemptSchema.statics.getQuizStats = function(quizId) {
    return this.aggregate([
        { $match: { quizId, status: 'completed' } },
        {
            $group: {
                _id: null,
                totalAttempts: { $sum: 1 },
                averageScore: { $avg: '$score' },
                bestScore: { $max: '$score' },
                worstScore: { $min: '$score' },
                averageCompletionTime: { $avg: '$completionTime' },
                fastestCompletion: { $min: '$completionTime' },
                slowestCompletion: { $max: '$completionTime' },
                passedCount: {
                    $sum: { $cond: ['$passed', 1, 0] }
                },
                perfectScores: {
                    $sum: { $cond: [{ $eq: ['$score', 100] }, 1, 0] }
                },
                uniqueUsers: { $addToSet: '$userId' }
            }
        },
        {
            $addFields: {
                passRate: { $multiply: [{ $divide: ['$passedCount', '$totalAttempts'] }, 100] },
                perfectScoreRate: { $multiply: [{ $divide: ['$perfectScores', '$totalAttempts'] }, 100] },
                uniqueUserCount: { $size: '$uniqueUsers' }
            }
        }
    ]);
};

quizAttemptSchema.statics.getUserQuizPerformance = function(userId, limit = 10) {
    return this.aggregate([
        { $match: { userId, status: 'completed' } },
        {
            $group: {
                _id: '$quizId',
                attempts: { $sum: 1 },
                bestScore: { $max: '$score' },
                averageScore: { $avg: '$score' },
                lastAttempt: { $max: '$completedAt' }
            }
        },
        { $sort: { bestScore: -1, lastAttempt: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'quizzes',
                localField: '_id',
                foreignField: '_id',
                as: 'quiz'
            }
        },
        { $unwind: '$quiz' },
        {
            $project: {
                quizId: '$_id',
                quizTitle: '$quiz.title',
                quizDifficulty: '$quiz.difficulty',
                attempts: 1,
                bestScore: 1,
                averageScore: 1,
                lastAttempt: 1
            }
        }
    ]);
};

// Middleware
quizAttemptSchema.pre('save', function(next) {
    // Ensure totalQuestions matches answers length for completed attempts
    if (this.status === 'completed' && this.answers.length > 0) {
        this.totalQuestions = Math.max(this.totalQuestions, this.answers.length);
    }

    next();
});

quizAttemptSchema.post('save', async function(doc) {
    // Update quiz and user progress/stats in background
    if (doc.status === 'completed' && doc.isModified('status')) {
        try {
            const Quiz = mongoose.model('Quiz');
            const UserProgress = mongoose.model('UserProgress');
            const Badge = mongoose.model('Badge');

            // Fetch quiz to get difficulty
            const quiz = await Quiz.findById(doc.quizId);
            if (!quiz) return;

            // Update quiz stats
            await Quiz.findByIdAndUpdate(
                doc.quizId,
                {
                    $inc: { attemptCount: 1 },
                    $set: {
                        averageScore: doc.averageScore,
                        bestScore: doc.bestScore
                    }
                }
            );

            // Update user progress
            await UserProgress.findOneAndUpdate(
                { userId: doc.userId },
                {
                    $inc: { totalQuizzesTaken: 1 },
                    $set: {
                        lastActive: new Date(),
                        bestQuizScore: Math.max(doc.bestScore, doc.score)
                    }
                },
                { upsert: true, new: true }
            ).then(progress => {
                progress.updateQuizCompletion(doc.score, doc.totalQuestions, quiz.difficulty || 'medium', doc.xpEarned || 0);
            });

            // Check for badge awards
            await Badge.checkAndAwardBadges(doc.userId, 'quiz_complete', {
                score: doc.score,
                totalQuestions: doc.totalQuestions,
                completionTime: doc.completionTime,
                difficulty: quiz.difficulty
            });
        } catch (error) {
            // Don't throw error in post-save middleware
            console.error('Error updating quiz attempt stats:', error);
        }
    }
});

module.exports = mongoose.model('QuizAttempt', quizAttemptSchema);
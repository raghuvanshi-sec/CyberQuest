const express = require('express');
const mongoose = require('mongoose');
const { authenticateToken, optionalAuth, userRateLimit } = require('../middleware/auth');
const Quiz = require('../model/Quiz');
const UserProgress = require('../model/UserProgress');
const Badge = require('../model/Badge');
const QuizAttempt = require('../model/QuizAttempt'); 

const router = express.Router();

// GET /api/quizzes - List all active quizzes
router.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = req.user?.id;
        
        let quizzes = await Quiz.findActive().lean();
        
        // If user is logged in, attach their status
        if (userId) {
            // Get user's attempts for these quizzes
            const attempts = await QuizAttempt.aggregate([
                { $match: { userId: new mongoose.Types.ObjectId(userId) } },
                { $group: {
                    _id: '$quizId',
                    attempt_count: { $sum: 1 },
                    best_score: { $max: '$score' },
                    last_attempt: { $max: '$completedAt' }
                }}
            ]);
            
            // Create a map for faster lookup
            const attemptMap = {};
            attempts.forEach(a => {
                attemptMap[a._id.toString()] = a;
            });
            
            // Merge data
            quizzes = quizzes.map(q => ({
                ...q,
                attempts_count: attemptMap[q._id]?.attempt_count || 0,
                best_score: attemptMap[q._id]?.best_score || 0,
                last_attempt: attemptMap[q._id]?.last_attempt || null
            }));
        }

        res.json({
            success: true,
            data: {
                quizzes,
                user_authenticated: !!userId
            }
        });
    } catch (error) {
        console.error('Get quizzes error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get quizzes'
        });
    }
});

// GET /api/quizzes/:id - Get quiz details
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const quizId = req.params.id;
        const userId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(quizId)) {
             return res.status(400).json({ success: false, error: 'Invalid quiz ID' });
        }

        const quiz = await Quiz.findById(quizId).lean();
        if (!quiz) {
            return res.status(404).json({ success: false, error: 'Quiz not found' });
        }

        // Get recent attempts
        const recentAttempts = await QuizAttempt.find({ 
            userId, 
            quizId,
            completedAt: { $ne: null }
        })
        .sort({ completedAt: -1 })
        .limit(5)
        .lean();

        // Get active attempt
        const activeAttempt = await QuizAttempt.findOne({
            userId,
            quizId,
            completedAt: null
        }).sort({ startedAt: -1 });

        // Calculate stats
        const allAttempts = await QuizAttempt.find({ userId, quizId, completedAt: { $ne: null } }).select('score');
        const bestScore = allAttempts.length > 0 ? Math.max(...allAttempts.map(a => a.score)) : 0;
        const avgScore = allAttempts.length > 0 ? Math.round(allAttempts.reduce((a, b) => a + b.score, 0) / allAttempts.length) : 0;

        res.json({
            success: true,
            data: {
                quiz,
                user_stats: {
                    total_attempts: allAttempts.length,
                    best_score: bestScore,
                    average_score: avgScore,
                    recent_attempts: recentAttempts
                },
                active_attempt: activeAttempt
            }
        });

    } catch (error) {
        console.error('Get quiz error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get quiz'
        });
    }
});

// POST /api/quizzes/:id/start - Start quiz attempt
router.post('/:id/start', authenticateToken, userRateLimit(3, 60 * 1000), async (req, res) => {
    try {
        const quizId = req.params.id;
        const userId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(quizId)) {
             return res.status(400).json({ success: false, error: 'Invalid quiz ID' });
        }

        const quiz = await Quiz.findById(quizId);
        if (!quiz) {
            return res.status(404).json({ success: false, error: 'Quiz not found' });
        }

        // Check for active attempt
        const existingAttempt = await QuizAttempt.findOne({
            userId,
            quizId,
            completedAt: null
        });

        if (existingAttempt) {
            return res.status(409).json({
                success: false,
                error: 'You already have an active attempt for this quiz'
            });
        }

        // Create new attempt
        const attempt = new QuizAttempt({
            userId,
            quizId,
            sessionId: Date.now() + '-' + Math.random().toString(36).substr(2, 9),
            startedAt: new Date(),
            timeLimit: quiz.estimatedTime * 60 * 1000, // Convert mins to ms
            score: 0,
            totalQuestions: quiz.questions.length,
            correctAnswers: 0,
            completionTime: 0,
            completedAt: null
        });
        await attempt.save();

        // Get questions (randomized if allowed)
        let questions = await quiz.getRandomQuestions();
        
        // Transform for client (remove correct answers)
        const clientQuestions = questions.map(q => {
            const qObj = q.toObject ? q.toObject() : q;
            const { correctAnswer, ...safeQuestion } = qObj;
            return safeQuestion;
        });

        res.json({
            success: true,
            data: {
                attempt_id: attempt._id,
                started_at: attempt.startedAt,
                time_limit: attempt.timeLimit,
                quiz: {
                    id: quiz._id,
                    title: quiz.title,
                    difficulty: quiz.difficulty,
                    total_questions: quiz.totalQuestions,
                    estimated_time: quiz.estimatedTime
                },
                questions: clientQuestions
            }
        });

    } catch (error) {
        console.error('Start quiz error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to start quiz'
        });
    }
});

// POST /api/quizzes/:id/submit - Submit quiz answers
router.post('/:id/submit', authenticateToken, async (req, res) => {
    try {
        const quizId = req.params.id;
        const userId = req.user.id;
        const { attempt_id, answers, completion_time } = req.body;

        if (!mongoose.Types.ObjectId.isValid(quizId) || !attempt_id) {
             return res.status(400).json({ success: false, error: 'Invalid data' });
        }

        const attempt = await QuizAttempt.findOne({
            _id: attempt_id,
            userId,
            quizId,
            completedAt: null
        });

        if (!attempt) {
            return res.status(404).json({ success: false, error: 'Active quiz attempt not found' });
        }

        const quiz = await Quiz.findById(quizId);
        if (!quiz) {
            return res.status(404).json({ success: false, error: 'Quiz not found' });
        }

        // Grade the quiz
        let correctAnswers = 0;
        const gradedAnswers = [];
        // Using strict quiz.questions order for simplicity and reliability
        
        for (let i = 0; i < Math.min(answers.length, quiz.questions.length); i++) {
            const question = quiz.questions[i];
            const userAnswer = answers[i] || '';
            const isCorrect = Number(userAnswer) === Number(question.correctAnswer);
            
            if (isCorrect) correctAnswers++;
            
            gradedAnswers.push({
                question_id: question._id,
                user_answer: userAnswer,
                correct_answer: question.correctAnswer,
                is_correct: isCorrect,
                explanation: question.explanation
            });
        }

        const score = Math.round((correctAnswers / quiz.questions.length) * 100);

        // Update Attempt
        attempt.score = score;
        attempt.completedAt = new Date();
        attempt.totalQuestions = quiz.questions.length;
        attempt.correctAnswers = correctAnswers;
        attempt.status = 'completed'; // Explicitly set status to trigger hooks properly
        
        // Save (triggers hooks for Badge/UserProgress updates!)
        await attempt.save();

        // Check stats manually or trust hooks?
        // Hooks in QuizAttempt.js do NOT update User.xp, only UserProgress.
        // So we MUST update User XP here.

        const User = mongoose.model('User');
        const user = await User.findById(userId);
        
        // XP Calculation
        // 1. Difficulty Multiplier
        let difficultyMultiplier = 1;
        if (quiz.difficulty === 'medium') difficultyMultiplier = 1.5;
        if (quiz.difficulty === 'hard') difficultyMultiplier = 2;

        // 2. Time Bonus (if finished in < 50% of estimated time)
        // quiz.estimatedTime is in minutes. completion_time is in seconds.
        const timeLimitSeconds = quiz.estimatedTime * 60;
        let timeBonus = 1;
        if (completion_time > 0 && completion_time < (timeLimitSeconds / 2)) {
            timeBonus = 1.2; // 20% bonus
        }

        // Formula: Score * Difficulty * TimeBonus
        const xpGained = Math.round(score * difficultyMultiplier * timeBonus);
        const { levelUp, newLevel } = await user.addXP(xpGained);



        // Fetch Badges (Wait for hook? or fetch directly?)
        // The hook runs asynchronously. It might not be done yet.
        // But `Badge.checkAndAwardBadges` is fast.
        // Let's call it manually to get the return value for the UI.
        const earnedBadges = await Badge.checkAndAwardBadges(userId, 'quiz_complete', {
            quizId,
            score,
            total_questions: quiz.questions.length,
            correct_answers: correctAnswers,
            difficulty: quiz.difficulty,
            completion_time
        });

        // Socket.IO Updates
        const io = req.app.get('io');
        if (io) {
            // Leaderboard
            io.emit('leaderboardUpdate', {
                userId: userId,
                username: user.username,
                xpGained: xpGained,
                totalXp: user.xp
            });

            // User Progress (Targeted update)
            io.emit('userProgressUpdate', {
                userId: userId,
                xp: user.xp,
                level: user.level,
                badgesCount: earnedBadges.length // Increment client side or fetch
            });

            // Badges
            if (earnedBadges.length > 0) {
                io.emit('badgesEarned', {
                    userId: userId,
                    badges: earnedBadges
                });
            }
        }

        // Performance Message
        let performanceMessage = '';
        if (score >= 90) performanceMessage = 'Excellent! You mastered this quiz!';
        else if (score >= 80) performanceMessage = 'Great job! You did very well!';
        else if (score >= 70) performanceMessage = 'Good work! Room for improvement.';
        else if (score >= 60) performanceMessage = 'Not bad, but you can do better!';
        else performanceMessage = 'Keep practicing and try again!';

        res.json({
            success: true,
            message: levelUp ? `Level up! You reached level ${newLevel}` : 'Quiz completed successfully',
            data: {
                score,
                total_questions: quiz.questions.length,
                correct_answers: correctAnswers,
                completion_time,
                xp_gained: xpGained,
                new_level: newLevel,
                level_up: levelUp,
                badges_earned: earnedBadges,
                performance_message: performanceMessage,
                question_review: gradedAnswers,
                quiz_details: {
                    id: quiz._id,
                    title: quiz.title,
                    difficulty: quiz.difficulty
                }
            }
        });

    } catch (error) {
        console.error('Submit quiz error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to submit quiz'
        });
    }
});

module.exports = router;
const express = require('express');
const { query, transaction } = require('../utils/database');
const { authenticateToken, optionalAuth, userRateLimit } = require('../middleware/auth');
const router = express.Router();

// GET /api/quizzes - List all quizzes
router.get('/', optionalAuth, async (req, res) => {
    try {
        const userId = req.user?.id;

        let quizzesQuery;
        if (userId) {
            quizzesQuery = await query(
                `SELECT
                    q.id, q.title, q.description, q.difficulty, q.total_questions, q.estimated_time, q.created_at,
                    COALESCE(attempts.attempt_count, 0) as attempts_count,
                    COALESCE(attempts.best_score, 0) as best_score,
                    COALESCE(attempts.last_attempt, NULL) as last_attempt
                 FROM quizzes q
                 LEFT JOIN (
                     SELECT
                         quiz_id,
                         COUNT(*) as attempt_count,
                         MAX(score) as best_score,
                         MAX(completed_at) as last_attempt
                     FROM quiz_attempts
                     WHERE user_id = $1
                     GROUP BY quiz_id
                 ) attempts ON q.id = attempts.quiz_id
                 ORDER BY q.created_at`,
                [userId]
            );
        } else {
            quizzesQuery = await query(
                `SELECT id, title, description, difficulty, total_questions, estimated_time, created_at
                 FROM quizzes
                 ORDER BY created_at`
            );
        }

        res.json({
            success: true,
            data: {
                quizzes: quizzesQuery.rows,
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

// GET /api/quizzes/:id - Get quiz details with questions
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const quizId = parseInt(req.params.id);
        const userId = req.user.id;

        if (isNaN(quizId)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid quiz ID'
            });
        }

        // Get quiz details
        const quizQuery = await query(
            `SELECT id, title, description, difficulty, total_questions, estimated_time, created_at
             FROM quizzes WHERE id = $1`,
            [quizId]
        );

        if (quizQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found'
            });
        }

        const quiz = quizQuery.rows[0];

        // Get user's previous attempts
        const attemptsQuery = await query(
            `SELECT id, score, total_questions, correct_answers, completion_time, completed_at
             FROM quiz_attempts
             WHERE user_id = $1 AND quiz_id = $2
             ORDER BY completed_at DESC
             LIMIT 5`,
            [userId, quizId]
        );

        // Check if user has an active attempt
        const activeAttemptQuery = await query(
            `SELECT id, started_at, time_limit
             FROM quiz_attempts
             WHERE user_id = $1 AND quiz_id = $2 AND completed_at IS NULL
             ORDER BY started_at DESC
             LIMIT 1`,
            [userId, quizId]
        );

        const activeAttempt = activeAttemptQuery.rows[0] || null;

        res.json({
            success: true,
            data: {
                quiz,
                user_stats: {
                    total_attempts: attemptsQuery.rows.length,
                    best_score: Math.max(...attemptsQuery.rows.map(a => a.score), 0),
                    average_score: attemptsQuery.rows.length > 0
                        ? Math.round(attemptsQuery.rows.reduce((sum, a) => sum + a.score, 0) / attemptsQuery.rows.length)
                        : 0,
                    recent_attempts: attemptsQuery.rows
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
        const quizId = parseInt(req.params.id);
        const userId = req.user.id;

        if (isNaN(quizId)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid quiz ID'
            });
        }

        // Get quiz details
        const quizQuery = await query(
            `SELECT id, title, difficulty, total_questions, estimated_time
             FROM quizzes WHERE id = $1`,
            [quizId]
        );

        if (quizQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Quiz not found'
            });
        }

        const quiz = quizQuery.rows[0];

        // Check for active attempts
        const activeAttemptQuery = await query(
            `SELECT id FROM quiz_attempts
             WHERE user_id = $1 AND quiz_id = $2 AND completed_at IS NULL`,
            [userId, quizId]
        );

        if (activeAttemptQuery.rows.length > 0) {
            return res.status(409).json({
                success: false,
                error: 'You already have an active attempt for this quiz'
            });
        }

        // Generate attempt ID and calculate time limit
        const attemptId = Date.now() + '-' + Math.random().toString(36).substr(2, 9);
        const timeLimit = quiz.estimated_time * 60 * 1000; // Convert minutes to milliseconds

        // Create quiz attempt
        const attemptResult = await query(
            `INSERT INTO quiz_attempts (user_id, quiz_id, started_at, time_limit)
             VALUES ($1, $2, CURRENT_TIMESTAMP, $3)
             RETURNING id, started_at, time_limit`,
            [userId, quizId, timeLimit]
        );

        // Get quiz questions (randomized order)
        const questionsQuery = await query(
            `SELECT id, question_text, option_a, option_b, option_c, option_d, correct_answer, explanation
             FROM quiz_questions
             WHERE quiz_id = $1
             ORDER BY RANDOM()`,
            [quizId]
        );

        // Shuffle the order of questions
        const questions = questionsQuery.rows
            .map((q, index) => ({
                ...q,
                question_number: index + 1
            }))
            .sort(() => Math.random() - 0.5);

        res.json({
            success: true,
            data: {
                attempt_id: attemptResult.rows[0].id,
                started_at: attemptResult.rows[0].started_at,
                time_limit: attemptResult.rows[0].time_limit,
                quiz: {
                    id: quiz.id,
                    title: quiz.title,
                    difficulty: quiz.difficulty,
                    total_questions: quiz.total_questions,
                    estimated_time: quiz.estimated_time
                },
                questions: questions.map(q => ({
                    id: q.id,
                    question_number: q.question_number,
                    question_text: q.question_text,
                    options: [q.option_a, q.option_b, q.option_c, q.option_d],
                    // Don't include correct_answer in the response
                    explanation: q.explanation
                }))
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
        const quizId = parseInt(req.params.id);
        const userId = req.user.id;
        const { attempt_id, answers, completion_time } = req.body;

        if (isNaN(quizId) || !attempt_id || !Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid submission data'
            });
        }

        // Get quiz details and questions
        const quizDetailsQuery = await query(
            `SELECT q.id, q.title, q.total_questions, q.difficulty,
                 qa.id as attempt_id, qa.started_at, qa.time_limit, qa.completed_at
             FROM quizzes q
             LEFT JOIN quiz_attempts qa ON q.id = qa.quiz_id
             WHERE q.id = $1 AND qa.id = $2 AND qa.user_id = $3`,
            [quizId, attempt_id, userId]
        );

        if (quizDetailsQuery.rows.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Quiz attempt not found'
            });
        }

        const quizAttempt = quizDetailsQuery.rows[0];

        if (quizAttempt.completed_at) {
            return res.status(409).json({
                success: false,
                error: 'Quiz attempt already submitted'
            });
        }

        // Check time limit
        const startTime = new Date(quizAttempt.started_at).getTime();
        const currentTime = Date.now();
        const timeElapsed = currentTime - startTime;

        if (timeElapsed > quizAttempt.time_limit) {
            return res.status(410).json({
                success: false,
                error: 'Time limit exceeded'
            });
        }

        // Get questions for grading
        const questionsQuery = await query(
            `SELECT id, correct_answer, explanation
             FROM quiz_questions
             WHERE quiz_id = $1
             ORDER BY question_order`,
            [quizId]
        );

        const questions = questionsQuery.rows;

        // Grade the quiz
        let correctAnswers = 0;
        const gradedAnswers = [];

        for (let i = 0; i < Math.min(answers.length, questions.length); i++) {
            const question = questions[i];
            const userAnswer = answers[i] || '';
            const isCorrect = userAnswer.toLowerCase() === question.correct_answer.toLowerCase();

            if (isCorrect) {
                correctAnswers++;
            }

            gradedAnswers.push({
                question_id: question.id,
                user_answer: userAnswer,
                correct_answer: question.correct_answer,
                is_correct: isCorrect,
                explanation: question.explanation
            });
        }

        // Calculate score
        const score = Math.round((correctAnswers / questions.length) * 100);

        // Calculate XP earned (1 XP per point)
        const xpGained = Math.floor(score / 10);

        // Update quiz attempt and user progress in transaction
        const result = await transaction(async (client) => {
            // Update quiz attempt
            await client.query(
                `UPDATE quiz_attempts
                 SET score = $1, total_questions = $2, correct_answers = $3,
                     completion_time = $4, completed_at = CURRENT_TIMESTAMP
                 WHERE id = $5`,
                [score, questions.length, correctAnswers, completion_time, attempt_id]
            );

            // Update user progress
            await client.query(
                `UPDATE user_progress
                 SET quizzes_completed = quizzes_completed + 1,
                     total_score = total_score + $1,
                     current_streak = current_streak + 1,
                     longest_streak = GREATEST(longest_streak, current_streak + 1),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $2`,
                [score, userId]
            );

            // Update user XP and potentially level
            const xpResult = await client.query(
                `UPDATE users
                 SET xp = xp + $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2
                 RETURNING xp, level`,
                [xpGained, userId]
            );

            const currentXP = xpResult.rows[0].xp;
            const currentLevel = xpResult.rows[0].level;
            let newLevel = currentLevel;

            // Level calculation: 100 XP * level * 1.1^(level-1)
            let xpForNextLevel = 100;
            for (let level = 1; level < currentLevel + 1; level++) {
                xpForNextLevel = Math.floor(100 * level * Math.pow(1.1, level - 1));
            }

            if (currentXP >= xpForNextLevel) {
                newLevel = currentLevel + 1;
                await client.query(
                    `UPDATE users SET level = $1 WHERE id = $2`,
                    [newLevel, userId]
                );
            }

            return {
                new_level: newLevel,
                level_up: newLevel > currentLevel,
                xp_gained: xpGained,
                total_xp: currentXP
            };
        });

        // Check for badge awards
        const badges = await checkAndAwardBadges(userId, 'quiz_complete', {
            quizId,
            score,
            total_questions: questions.length,
            correct_answers: correctAnswers,
            difficulty: quizAttempt.difficulty,
            completion_time
        });

        // Generate performance message
        let performanceMessage = '';
        if (score >= 90) {
            performanceMessage = 'Excellent! You mastered this quiz!';
        } else if (score >= 80) {
            performanceMessage = 'Great job! You did very well!';
        } else if (score >= 70) {
            performanceMessage = 'Good work! Room for improvement.';
        } else if (score >= 60) {
            performanceMessage = 'Not bad, but you can do better!';
        } else {
            performanceMessage = 'Keep practicing and try again!';
        }

        res.json({
            success: true,
            message: result.level_up ? `Level up! You reached level ${result.new_level}` : 'Quiz completed successfully',
            data: {
                score,
                total_questions: questions.length,
                correct_answers: correctAnswers,
                completion_time,
                xp_gained: result.xp_gained,
                new_level: result.new_level,
                level_up: result.level_up,
                badges_earned: badges,
                performance_message: performanceMessage,
                question_review: gradedAnswers,
                quiz_details: {
                    id: quizAttempt.id,
                    title: quizAttempt.title,
                    difficulty: quizAttempt.difficulty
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

// GET /api/quizzes/history - Get user's quiz history
router.get('/history', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);

        // Get quiz history with pagination
        const historyQuery = await query(
            `SELECT
                qa.id, qa.score, qa.total_questions, qa.correct_answers,
                qa.completion_time, qa.completed_at,
                q.title, q.difficulty,
                ROW_NUMBER() OVER (ORDER BY qa.completed_at DESC) as attempt_number
             FROM quiz_attempts qa
             JOIN quizzes q ON qa.quiz_id = q.id
             WHERE qa.user_id = $1 AND qa.completed_at IS NOT NULL
             ORDER BY qa.completed_at DESC
             LIMIT $2 OFFSET $3`,
            [userId, limit, offset]
        );

        // Get total count for pagination
        const countQuery = await query(
            `SELECT COUNT(*) as total
             FROM quiz_attempts
             WHERE user_id = $1 AND completed_at IS NOT NULL`,
            [userId]
        );

        // Get statistics
        const statsQuery = await query(
            `SELECT
                COUNT(*) as total_attempts,
                AVG(score) as average_score,
                MAX(score) as best_score,
                AVG(completion_time) as average_completion_time,
                SUM(correct_answers) as total_correct,
                SUM(total_questions) as total_questions_answered
             FROM quiz_attempts
             WHERE user_id = $1 AND completed_at IS NOT NULL`,
            [userId]
        );

        const stats = statsQuery.rows[0];

        res.json({
            success: true,
            data: {
                history: historyQuery.rows,
                statistics: {
                    total_attempts: parseInt(stats.total_attempts) || 0,
                    average_score: Math.round(parseFloat(stats.average_score) || 0),
                    best_score: parseInt(stats.best_score) || 0,
                    average_completion_time: Math.round(parseFloat(stats.average_completion_time) || 0),
                    total_correct: parseInt(stats.total_correct) || 0,
                    total_questions_answered: parseInt(stats.total_questions_answered) || 0,
                    success_rate: stats.total_questions_answered > 0
                        ? Math.round((stats.total_correct / stats.total_questions_answered) * 100)
                        : 0
                },
                pagination: {
                    limit,
                    offset,
                    total: parseInt(countQuery.rows[0].total),
                    has_more: offset + limit < parseInt(countQuery.rows[0].total)
                }
            }
        });

    } catch (error) {
        console.error('Get quiz history error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get quiz history'
        });
    }
});

// GET /api/quizzes/leaderboard - Get quiz leaderboard
router.get('/leaderboard', async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 10, 50);
        const offset = Math.max(parseInt(req.query.offset) || 0, 0);
        const difficulty = req.query.difficulty || null;

        let whereClause = '';
        let queryParams = [];

        if (difficulty) {
            whereClause = 'AND q.difficulty = $' + (queryParams.length + 1);
            queryParams.push(difficulty);
        }

        // Get leaderboard
        const leaderboardQuery = await query(
            `SELECT DISTINCT ON (u.id)
                u.id, u.username, u.level, u.xp,
                AVG(qa.score) as average_score,
                MAX(qa.score) as best_score,
                COUNT(qa.id) as total_attempts,
                MAX(qa.completed_at) as last_attempt
             FROM users u
             JOIN quiz_attempts qa ON u.id = qa.user_id
             JOIN quizzes q ON qa.quiz_id = q.id
             WHERE qa.completed_at IS NOT NULL ${whereClause}
             GROUP BY u.id, u.username, u.level, u.xp
             HAVING COUNT(qa.id) >= 3
             ORDER BY average_score DESC, best_score DESC, last_attempt DESC
             LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`,
            [...queryParams, limit, offset]
        );

        // Get user's rank if authenticated
        let userRank = null;
        if (req.user) {
            const userRankQuery = await query(
                `SELECT COUNT(*) + 1 as rank
                 FROM (
                     SELECT user_id, AVG(score) as avg_score
                     FROM quiz_attempts
                     WHERE completed_at IS NOT NULL ${whereClause}
                     GROUP BY user_id
                     HAVING COUNT(*) >= 3
                 ) stats
                 WHERE stats.avg_score > (
                     SELECT AVG(score)
                     FROM quiz_attempts
                     WHERE user_id = $1 AND completed_at IS NOT NULL ${whereClause}
                     GROUP BY user_id
                 )`,
                [req.user.id, ...queryParams]
            );

            if (userRankQuery.rows.length > 0) {
                userRank = userRankQuery.rows[0].rank;
            }
        }

        // Get total count
        const countQuery = await query(
            `SELECT COUNT(*) as total
             FROM (
                 SELECT user_id
                 FROM quiz_attempts
                 WHERE completed_at IS NOT NULL ${whereClause}
                 GROUP BY user_id
                 HAVING COUNT(*) >= 3
             ) users_with_attempts`,
            queryParams
        );

        const total = parseInt(countQuery.rows[0].total);

        res.json({
            success: true,
            data: {
                leaderboard: leaderboardQuery.rows,
                user_rank: userRank,
                pagination: {
                    limit,
                    offset,
                    total,
                    has_more: offset + limit < total
                }
            }
        });

    } catch (error) {
        console.error('Get quiz leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get quiz leaderboard'
        });
    }
});

// Badge checking function (simplified version)
async function checkAndAwardBadges(userId, action, data) {
    // This would integrate with the badge system
    // For now, return empty array
    return [];
}

module.exports = router;
// Export all Mongoose models for easy importing
const User = require('./UserGameProgress.js');
const UserProgress = require('./UserProgress.js');
const Game = require('./Game.js');
const Quiz = require('./Quiz.js');
const Badge = require('./Badge.js');
const UserBadge = require('./UserBadge.js');
const QuizAttempt = require('./QuizAttempt.js');
const UserGameProgress = require('./UserGameProgress.js');
const UserSession = require('./UserSession.js');
const ToolUsage = require('./ToolUsage.js');
const SecurityScore = require('./SecurityScore.js');

module.exports = {
    User,
    UserProgress,
    Game,
    Quiz,
    Badge,
    UserBadge,
    QuizAttempt,
    UserGameProgress,
    UserSession,
    ToolUsage,
    SecurityScore
};
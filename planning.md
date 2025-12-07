# CyberQuest Implementation Plan

## Overview

CyberQuest is a gamified cybersecurity learning platform with a dark, techy aesthetic featuring neon accents (blue, purple, green). The platform includes mini-games, quizzes, educational cyber tools, and a comprehensive badge/progress system to engage students and beginners in cybersecurity education through interactive gameplay.

## Repository Structure

**Repo:** CyberQuest (single full-stack application)

**Folder Structure:**

```text
CyberQuest/
├── frontend/                 # Client-side assets
│   ├── public/
│   │   ├── index.html
│   │   ├── login.html
│   │   ├── dashboard.html
│   │   ├── games.html
│   │   ├── quizzes.html
│   │   └── tools.html
│   ├── css/
│   │   ├── main.css
│   │   ├── components.css
│   │   └── responsive.css
│   ├── js/
│   │   ├── main.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── games.js
│   │   ├── quizzes.js
│   │   └── tools.js
│   └── assets/
│       ├── images/
│       └── icons/
├── backend/                  # Server-side code
│   ├── server.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── games.js
│   │   ├── quizzes.js
│   │   └── tools.js
│   ├── models/
│   │   ├── User.js
│   │   ├── GameProgress.js
│   │   ├── QuizAttempt.js
│   │   └── Badge.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── validation.js
│   └── utils/
│       ├── database.js
│       └── helpers.js
├── database/
│   ├── schema.sql
│   └── seed_data.sql
├── package.json
├── .env.example
├── README.md
└── .gitignore
```

## Current State Analysis
Based on research, the repository contains only basic Node.js setup files:
- Standard .gitignore for Node.js projects
- Empty README.md with just "CyberQuest" header
- Git repository initialized with one commit
- No source code, dependencies, or implementation present

## Desired End State
A fully functional, responsive web application where users can:
- Register and authenticate securely
- Play cybersecurity-themed mini-games
- Take educational quizzes
- Use educational cyber tools
- Earn badges and track progress
- Navigate through a cohesive dark-themed interface

---

## Technical Architecture

### Backend: Node.js with Express
**File:** `backend/server.js`
**Purpose:** Main server entry point
**Dependencies:** express, cors, helmet, express-rate-limit, bcryptjs, jsonwebtoken, dotenv, express-session, pg (PostgreSQL), multer

**Configuration:**
- Port: 3000 (or PORT environment variable)
- Environment variables: DATABASE_URL, JWT_SECRET, SESSION_SECRET
- Middleware: CORS enabled, helmet for security, rate limiting
- Static files: Serve frontend from `/public` directory
- Session management: JWT tokens with httpOnly cookies

**File:** `backend/utils/database.js`
**Purpose:** PostgreSQL database connection and configuration
**Implementation:**
- Use Pool from pg module
- Connection string from DATABASE_URL environment variable
- Error handling for connection failures
- Query helper functions for common operations

### Database: PostgreSQL
**File:** `database/schema.sql`
**Purpose:** Complete database schema definition

**Tables structure:**
1. **users** (id, username, email, password_hash, level, xp, created_at, updated_at)
2. **games** (id, name, description, difficulty, max_score, game_type)
3. **user_game_progress** (id, user_id, game_id, score, completed, completion_date)
4. **quizzes** (id, title, description, total_questions)
5. **quiz_questions** (id, quiz_id, question_text, correct_answer, options)
6. **quiz_attempts** (id, user_id, quiz_id, score, total_questions, completion_date)
7. **badges** (id, name, description, icon_name, requirement_type, requirement_value)
8. **user_badges** (id, user_id, badge_id, earned_date)
9. **user_progress** (id, user_id, quizzes_completed, games_completed, total_score)

**File:** `database/seed_data.sql`
**Purpose:** Initial data for quizzes, games, and badges
**Implementation:**
- Insert 5-10 cybersecurity quizzes with questions
- Insert 3-5 mini-games metadata
- Insert 10+ badges with different achievement types
- Insert educational content for tools page

### Authentication System
**File:** `backend/middleware/auth.js`
**Purpose:** Authentication middleware for protected routes
**Implementation:**
- JWT token verification from cookies/headers
- User lookup and attachment to request object
- Error handling for invalid/expired tokens
- Rate limiting for auth endpoints

**File:** `backend/routes/auth.js`
**Purpose:** Authentication routes (login, register, logout, password reset)
**Routes:**
- POST /api/auth/register - User registration
- POST /api/auth/login - User login
- POST /api/auth/logout - User logout
- POST /api/auth/reset-password - Password reset request
- POST /api/auth/confirm-reset - Password reset confirmation

**Security Implementation:**
- Password hashing with bcryptjs (10-12 salt rounds)
- Input validation and sanitization
- Rate limiting on auth endpoints
- Session management with JWT tokens
- Password reset tokens with expiry (24 hours)

---

## Frontend Implementation

### 1. Landing Page (Home)
**File:** `frontend/public/index.html`
**Purpose:** Main landing page with hero section and feature highlights

**Structure:**
```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CyberQuest - Level Up Your Cybersecurity Skills</title>
    <link rel="stylesheet" href="/css/main.css">
    <link rel="stylesheet" href="/css/responsive.css">
</head>
<body>
    <!-- Navigation Bar -->
    <nav class="navbar">
        <div class="nav-brand">CyberQuest</div>
        <div class="nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="/login.html">Login</a>
            <a href="/login.html#signup" class="btn-primary">Sign Up</a>
        </div>
    </nav>

    <!-- Hero Section -->
    <section class="hero">
        <h1 class="hero-title">Level up your cybersecurity skills through games, quests, and challenges</h1>
        <div class="hero-buttons">
            <a href="/login.html#signup" class="btn-primary">Sign Up</a>
            <a href="/login.html" class="btn-secondary">Login</a>
        </div>
    </section>

    <!-- Features Section -->
    <section id="features" class="features">
        <div class="feature-card">
            <div class="feature-icon">🎮</div>
            <h3>Mini Games</h3>
            <p>Interactive cybersecurity games that make learning fun</p>
        </div>
        <div class="feature-card">
            <div class="feature-icon">📝</div>
            <h3>Quizzes</h3>
            <p>Test your knowledge with cybersecurity-themed questions</p>
        </div>
        <div class="feature-card">
            <div class="feature-icon">🛡️</div>
            <h3>Cyber Tools</h3>
            <p>Educational tools to understand cybersecurity concepts</p>
        </div>
        <div class="feature-card">
            <div class="feature-icon">🏆</div>
            <h3>Progress Badges</h3>
            <p>Earn badges and track your learning journey</p>
        </div>
    </section>

    <!-- How It Works Section -->
    <section id="how-it-works" class="how-it-works">
        <h2>How It Works</h2>
        <div class="steps">
            <div class="step">
                <div class="step-number">1</div>
                <h3>Sign Up</h3>
                <p>Create your free account to start your cybersecurity journey</p>
            </div>
            <div class="step">
                <div class="step-number">2</div>
                <h3>Play & Learn</h3>
                <p>Engage with games, quizzes, and educational tools</p>
            </div>
            <div class="step">
                <div class="step-number">3</div>
                <h3>Earn Badges</h3>
                <p>Complete challenges and earn achievements as you progress</p>
            </div>
            <div class="step">
                <div class="step-number">4</div>
                <h3>Level Up</h3>
                <p>Advance through levels and become a cybersecurity expert</p>
            </div>
        </div>
    </section>
</body>
</html>
```

**File:** `frontend/css/main.css`
**Purpose:** Main stylesheet with dark cyberpunk theme
**Color Scheme:**
- Background: #0a0a0a (dark black)
- Primary: #00ff88 (neon green)
- Secondary: #00aaff (neon blue)
- Accent: #ff00aa (neon pink/purple)
- Text: #ffffff (white), #cccccc (light gray)
- Cards: #1a1a1a (dark gray)

**Typography:**
- Font families: 'Orbitron' (headers), 'Roboto Mono' (body), monospace for code elements
- Sizes: Mobile-first responsive typography

**Interactive Elements:**
- Neon glow effects on buttons and links
- Hover animations with color transitions
- Subtle animations for engagement
- Loading states with animated spinners

### 2. Authentication Pages
**File:** `frontend/public/login.html`
**Purpose:** Combined login and registration page

**Structure:**
```html
<div class="auth-container">
    <div class="auth-form-container">
        <h1 id="form-title">Login to CyberQuest</h1>

        <!-- Login Form -->
        <form id="login-form" class="auth-form">
            <div class="form-group">
                <label for="login-email">Email</label>
                <input type="email" id="login-email" required>
                <span class="error-message" id="login-email-error"></span>
            </div>
            <div class="form-group">
                <label for="login-password">Password</label>
                <input type="password" id="login-password" required>
                <span class="error-message" id="login-password-error"></span>
            </div>
            <button type="submit" class="btn-primary">Login</button>
        </form>

        <!-- Registration Form -->
        <form id="register-form" class="auth-form hidden">
            <div class="form-group">
                <label for="register-username">Username</label>
                <input type="text" id="register-username" required>
                <span class="error-message" id="register-username-error"></span>
            </div>
            <div class="form-group">
                <label for="register-email">Email</label>
                <input type="email" id="register-email" required>
                <span class="error-message" id="register-email-error"></span>
            </div>
            <div class="form-group">
                <label for="register-password">Password</label>
                <input type="password" id="register-password" required>
                <span class="error-message" id="register-password-error"></span>
            </div>
            <div class="form-group">
                <label for="register-confirm-password">Confirm Password</label>
                <input type="password" id="register-confirm-password" required>
                <span class="error-message" id="register-confirm-password-error"></span>
            </div>
            <button type="submit" class="btn-primary">Sign Up</button>
        </form>

        <!-- Form Toggle -->
        <div class="form-toggle">
            <span id="toggle-text">Don't have an account? <a href="#" id="toggle-link">Sign Up</a></span>
        </div>

        <!-- Password Reset -->
        <div class="password-reset">
            <a href="#" id="forgot-password">Forgot Password?</a>
        </div>
    </div>
</div>
```

**File:** `frontend/js/auth.js`
**Purpose:** Authentication form handling and API calls
**Functions:**
- `validateLoginForm()` - Login form validation
- `validateRegisterForm()` - Registration form validation
- `handleLogin()` - Login API call
- `handleRegistration()` - Registration API call
- `handlePasswordReset()` - Password reset flow
- `toggleForms()` - Switch between login/register
- `showError()` - Display error messages
- `showSuccess()` - Display success messages

**Validation Rules:**
- Email: Valid format, required
- Username: 3-20 characters, alphanumeric + underscores
- Password: 8+ characters, at least one uppercase, lowercase, number, special character
- Confirm Password: Must match password

**Error Handling:**
- Inline validation errors below each field
- General error messages above forms
- Success messages with redirect to dashboard
- Loading states during form submission

### 3. User Dashboard
**File:** `frontend/public/dashboard.html`
**Purpose:** Main user dashboard with progress overview

**Structure:**
```html
<div class="dashboard-container">
    <header class="dashboard-header">
        <h1>Welcome back, <span id="username">User</span> to CyberQuest!</h1>
        <div class="user-level">Level <span id="user-level">1</span></div>
    </header>

    <!-- Progress Overview -->
    <section class="progress-overview">
        <div class="stat-card">
            <div class="stat-value" id="total-xp">0</div>
            <div class="stat-label">Total XP</div>
        </div>
        <div class="stat-card">
            <div class="stat-value" id="quizzes-completed">0</div>
            <div class="stat-label">Quizzes Completed</div>
        </div>
        <div class="stat-card">
            <div class="stat-value" id="games-completed">0</div>
            <div class="stat-label">Games Completed</div>
        </div>
        <div class="stat-card">
            <div class="stat-value" id="badges-earned">0</div>
            <div class="stat-label">Badges Earned</div>
        </div>
    </section>

    <!-- Progress Bar -->
    <section class="level-progress">
        <h3>Level Progress</h3>
        <div class="progress-bar-container">
            <div class="progress-bar" id="level-progress-bar"></div>
            <span class="progress-text"><span id="current-xp">0</span> / <span id="next-level-xp">100</span> XP</span>
        </div>
    </section>

    <!-- Quick Actions -->
    <section class="quick-actions">
        <div class="action-card" onclick="window.location.href='/games.html'">
            <div class="action-icon">🎮</div>
            <h3>Play Mini Games</h3>
            <p>Test your skills with interactive cybersecurity games</p>
        </div>
        <div class="action-card" onclick="window.location.href='/quizzes.html'">
            <div class="action-icon">📝</div>
            <h3>Take Quizzes</h3>
            <p>Challenge yourself with cybersecurity questions</p>
        </div>
        <div class="action-card" onclick="window.location.href='/tools.html'">
            <div class="action-icon">🛡️</div>
            <h3>Explore Cyber Tools</h3>
            <p>Learn with educational cybersecurity tools</p>
        </div>
    </section>

    <!-- Recent Badges -->
    <section class="recent-badges">
        <h3>Recent Badges</h3>
        <div class="badges-grid" id="recent-badges">
            <!-- Badges will be populated dynamically -->
        </div>
    </section>

    <!-- Profile Section -->
    <section class="profile-section">
        <h3>My Profile</h3>
        <div class="profile-info">
            <div class="profile-field">
                <label>Username:</label>
                <span id="profile-username">User</span>
                <button class="btn-edit" onclick="editProfile('username')">Edit</button>
            </div>
            <div class="profile-field">
                <label>Email:</label>
                <span id="profile-email">user@example.com</span>
                <button class="btn-edit" onclick="editProfile('email')">Edit</button>
            </div>
            <div class="profile-field">
                <label>Avatar:</label>
                <div class="avatar-container">
                    <img id="profile-avatar" src="/assets/images/default-avatar.png" alt="Avatar">
                    <button class="btn-edit" onclick="changeAvatar()">Change</button>
                </div>
            </div>
        </div>
    </section>
</div>
```

**File:** `frontend/js/dashboard.js`
**Purpose:** Dashboard functionality and API calls
**Functions:**
- `loadUserData()` - Fetch user data from API
- `updateProgressStats()` - Update dashboard statistics
- `calculateLevelProgress()` - Calculate level progress bar
- `loadRecentBadges()` - Display recent earned badges
- `editProfile()` - Handle profile editing
- `changeAvatar()` - Handle avatar upload/change
- `logout()` - Handle user logout

### 4. Mini Games System
**File:** `frontend/public/games.html`
**Purpose:** Mini games listing and game interface

**Structure:**
```html
<div class="games-container">
    <header class="games-header">
        <h1>Cybersecurity Mini Games</h1>
        <p>Test your skills with interactive cybersecurity challenges</p>
    </header>

    <!-- Games Grid -->
    <section class="games-grid">
        <div class="game-card" data-game-id="1">
            <div class="game-difficulty easy">Easy</div>
            <h3>Password Strength Challenge</h3>
            <p>Create strong passwords to score points and learn password security</p>
            <div class="game-stats">
                <span>🏆 High Score: <span class="high-score">0</span></span>
                <span>🎮 Plays: <span class="play-count">0</span></span>
            </div>
            <button class="btn-play" onclick="startGame(1)">Play Now</button>
        </div>

        <div class="game-card" data-game-id="2">
            <div class="game-difficulty medium">Medium</div>
            <h3>Phishing Email Detective</h3>
            <p>Identify phishing emails from legitimate ones in this detective game</p>
            <div class="game-stats">
                <span>🏆 High Score: <span class="high-score">0</span></span>
                <span>🎮 Plays: <span class="play-count">0</span></span>
            </div>
            <button class="btn-play" onclick="startGame(2)">Play Now</button>
        </div>

        <div class="game-card" data-game-id="3">
            <div class="game-difficulty hard">Hard</div>
            <h3>Network Defense Puzzle</h3>
            <p>Defend your network from incoming cyber attacks in this puzzle game</p>
            <div class="game-stats">
                <span>🏆 High Score: <span class="high-score">0</span></span>
                <span>🎮 Plays: <span class="play-count">0</span></span>
            </div>
            <button class="btn-play" onclick="startGame(3)">Play Now</button>
        </div>
    </section>

    <!-- Game Modal -->
    <div id="game-modal" class="modal">
        <div class="modal-content">
            <span class="close" onclick="closeGameModal()">&times;</span>
            <div id="game-container">
                <!-- Game content will be loaded here -->
            </div>
        </div>
    </div>
</div>
```

**File:** `frontend/js/games.js`
**Purpose:** Mini games functionality and game logic
**Games Implementation:**

1. **Password Strength Challenge Game:**
```javascript
class PasswordStrengthGame {
    constructor() {
        this.score = 0;
        this.round = 1;
        this.maxRounds = 5;
        this.startTime = Date.now();
    }

    generateChallenge() {
        const challenges = [
            { requirement: "8+ characters", hint: "Make it longer" },
            { requirement: "Include uppercase", hint: "Add capital letters" },
            { requirement: "Include numbers", hint: "Add digits" },
            { requirement: "Include special chars", hint: "Add !@#$%^&*" },
            { requirement: "No common words", hint: "Avoid dictionary words" }
        ];
        return challenges[Math.floor(Math.random() * challenges.length)];
    }

    checkPasswordStrength(password) {
        let strength = 0;
        const checks = {
            length: password.length >= 8,
            uppercase: /[A-Z]/.test(password),
            lowercase: /[a-z]/.test(password),
            numbers: /\d/.test(password),
            special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
            noCommon: !this.isCommonPassword(password)
        };

        strength = Object.values(checks).filter(Boolean).length;
        return { strength, checks };
    }

    calculateScore(password, timeTaken) {
        const strength = this.checkPasswordStrength(password).strength;
        const timeBonus = Math.max(0, 30 - timeTaken);
        return (strength * 20) + timeBonus;
    }
}
```

2. **Phishing Email Detective Game:**
```javascript
class PhishingGame {
    constructor() {
        this.score = 0;
        this.currentRound = 0;
        this.emails = this.generateEmails();
    }

    generateEmails() {
        return [
            {
                id: 1,
                subject: "Urgent: Account Verification Required",
                sender: "security@appIe.com", // Note the 'I' instead of 'l'
                content: "Click here immediately to verify your account",
                isPhishing: true,
                indicators: ["Suspicious sender domain", "Urgent language", "Generic greeting"]
            },
            {
                id: 2,
                subject: "Your Monthly Statement",
                sender: "notifications@bankofamerica.com",
                content: "Your monthly statement is ready for viewing",
                isPhishing: false,
                indicators: []
            }
            // More email examples...
        ];
    }

    checkAnswer(emailId, isPhishing) {
        const email = this.emails.find(e => e.id === emailId);
        const correct = email.isPhishing === isPhishing;

        if (correct) {
            this.score += 100;
            return { correct, message: "Correct! Well spotted!" };
        } else {
            return { correct, message: "Incorrect. Study the indicators carefully." };
        }
    }
}
```

**Backend API Routes (`backend/routes/games.js`):**
- GET /api/games - List all available games
- POST /api/games/:id/start - Start a game session
- POST /api/games/:id/submit - Submit game score
- GET /api/games/:id/leaderboard - Get game leaderboard
- GET /api/games/user-progress - Get user's game progress

### 5. Quiz System
**File:** `frontend/public/quizzes.html`
**Purpose:** Quiz interface with question display and scoring

**Structure:**
```html
<div class="quizzes-container">
    <header class="quizzes-header">
        <h1>Cybersecurity Quizzes</h1>
        <p>Test your knowledge with comprehensive cybersecurity questions</p>
    </header>

    <!-- Quiz Selection -->
    <section id="quiz-selection" class="quiz-selection">
        <div class="quiz-card" data-quiz-id="1">
            <h3>Phishing Awareness</h3>
            <p>Test your ability to identify phishing attempts</p>
            <div class="quiz-info">
                <span>10 Questions</span>
                <span>Difficulty: Easy</span>
                <span>⏱️ 5 mins</span>
            </div>
            <button class="btn-start" onclick="startQuiz(1)">Start Quiz</button>
        </div>

        <div class="quiz-card" data-quiz-id="2">
            <h3>Password Security</h3>
            <p>Everything you need to know about creating strong passwords</p>
            <div class="quiz-info">
                <span>15 Questions</span>
                <span>Difficulty: Medium</span>
                <span>⏱️ 8 mins</span>
            </div>
            <button class="btn-start" onclick="startQuiz(2)">Start Quiz</button>
        </div>
    </section>

    <!-- Quiz Interface -->
    <section id="quiz-interface" class="quiz-interface hidden">
        <div class="quiz-progress">
            <div class="progress-bar">
                <div class="progress-fill" id="quiz-progress"></div>
            </div>
            <span>Question <span id="current-question">1</span> of <span id="total-questions">10</span></span>
        </div>

        <div class="question-container">
            <h2 id="question-text">Question text here</h2>
            <div class="answer-options" id="answer-options">
                <!-- Options will be populated dynamically -->
            </div>
        </div>

        <div class="quiz-controls">
            <button class="btn-secondary" onclick="previousQuestion()" id="prev-btn">Previous</button>
            <button class="btn-primary" onclick="nextQuestion()" id="next-btn">Next</button>
            <button class="btn-success" onclick="submitQuiz()" id="submit-btn" class="hidden">Submit Quiz</button>
        </div>
    </section>

    <!-- Quiz Results -->
    <section id="quiz-results" class="quiz-results hidden">
        <h2>Quiz Complete!</h2>
        <div class="results-summary">
            <div class="score-display">
                <span class="score-value" id="final-score">0</span>
                <span class="score-total">/ <span id="max-score">0</span></span>
            </div>
            <div class="performance-message" id="performance-message">Great job!</div>
        </div>

        <div class="results-details">
            <h3>Question Review</h3>
            <div id="question-review">
                <!-- Question review will be populated dynamically -->
            </div>
        </div>

        <div class="results-actions">
            <button class="btn-primary" onclick="retakeQuiz()">Retake Quiz</button>
            <button class="btn-secondary" onclick="backToQuizzes()">Back to Quizzes</button>
        </div>
    </section>
</div>
```

**File:** `frontend/js/quizzes.js`
**Purpose:** Quiz functionality and question handling
**Functions:**
- `loadQuizzes()` - Fetch available quizzes
- `startQuiz(quizId)` - Initialize quiz session
- `displayQuestion(questionIndex)` - Show current question
- `selectAnswer(optionIndex)` - Handle answer selection
- `nextQuestion()` - Move to next question
- `previousQuestion()` - Move to previous question
- `submitQuiz()` - Submit quiz for scoring
- `calculateScore()` - Calculate final score
- `displayResults()` - Show quiz results

**Quiz Flow:**
1. User selects quiz from list
2. Quiz starts with first question
3. User selects answer, progresses through questions
4. Quiz submission calculates score
5. Results displayed with correct/incorrect answers
6. Score saved to user profile and XP awarded

**Backend API Routes (`backend/routes/quizzes.js`):**
- GET /api/quizzes - List all available quizzes
- GET /api/quizzes/:id - Get quiz details and questions
- POST /api/quizzes/:id/start - Start quiz attempt
- POST /api/quizzes/:id/submit - Submit quiz answers
- GET /api/quizzes/user-attempts - Get user's quiz history
- GET /api/quizzes/leaderboard - Get quiz leaderboard

### 6. Cyber Tools Educational Features
**File:** `frontend/public/tools.html`
**Purpose:** Educational cyber tools interface

**Structure:**
```html
<div class="tools-container">
    <header class="tools-header">
        <h1>Educational Cyber Tools</h1>
        <p>Learn cybersecurity concepts with these interactive educational tools</p>
        <div class="disclaimer">
            <strong>⚠️ Educational Purpose Only:</strong> These tools are designed for learning and are not intended for malicious use.
        </div>
    </header>

    <!-- Password Generator Tool -->
    <section class="tool-section">
        <div class="tool-card">
            <h3>🔐 Strong Password Generator</h3>
            <p>Generate cryptographically secure passwords for your accounts</p>

            <div class="tool-controls">
                <div class="control-group">
                    <label for="password-length">Password Length:</label>
                    <input type="range" id="password-length" min="8" max="32" value="16">
                    <span id="length-display">16</span>
                </div>

                <div class="control-group">
                    <label>
                        <input type="checkbox" id="include-uppercase" checked>
                        Include Uppercase Letters (A-Z)
                    </label>
                </div>

                <div class="control-group">
                    <label>
                        <input type="checkbox" id="include-lowercase" checked>
                        Include Lowercase Letters (a-z)
                    </label>
                </div>

                <div class="control-group">
                    <label>
                        <input type="checkbox" id="include-numbers" checked>
                        Include Numbers (0-9)
                    </label>
                </div>

                <div class="control-group">
                    <label>
                        <input type="checkbox" id="include-symbols" checked>
                        Include Symbols (!@#$%^&*)
                    </label>
                </div>

                <button class="btn-primary" onclick="generatePassword()">Generate Password</button>
            </div>

            <div class="tool-output">
                <div class="generated-password" id="generated-password">
                    Click "Generate Password" to create a secure password
                </div>
                <button class="btn-secondary" onclick="copyPassword()">Copy to Clipboard</button>
            </div>

            <div class="tool-info">
                <h4>Password Strength Tips:</h4>
                <ul>
                    <li>Use at least 12-16 characters for important accounts</li>
                    <li>Include a mix of uppercase, lowercase, numbers, and symbols</li>
                    <li>Avoid personal information or common words</li>
                    <li>Use unique passwords for each account</li>
                </ul>
            </div>
        </div>
    </section>

    <!-- Hash Demo Tool -->
    <section class="tool-section">
        <div class="tool-card">
            <h3>#️⃣ Cryptographic Hash Demo</h3>
            <p>See how text is converted into secure hash values</p>

            <div class="tool-controls">
                <div class="control-group">
                    <label for="hash-input">Enter text to hash:</label>
                    <input type="text" id="hash-input" placeholder="Enter any text...">
                </div>

                <div class="control-group">
                    <label for="hash-algorithm">Hash Algorithm:</label>
                    <select id="hash-algorithm">
                        <option value="sha256">SHA-256</option>
                        <option value="sha512">SHA-512</option>
                        <option value="md5">MD5 (Not Secure - Demo Only)</option>
                    </select>
                </div>

                <button class="btn-primary" onclick="generateHash()">Generate Hash</button>
            </div>

            <div class="tool-output">
                <div class="hash-result" id="hash-result">
                    Enter text above to see the hash result
                </div>
                <button class="btn-secondary" onclick="copyHash()">Copy Hash</button>
            </div>

            <div class="tool-info">
                <h4>Understanding Hash Functions:</h4>
                <ul>
                    <li>Hash functions are one-way - you can't reverse them</li>
                    <li>Same input always produces the same output</li>
                    <li>Even tiny changes create completely different hashes</li>
                    <li>Used for password storage and data integrity verification</li>
                </ul>
            </div>
        </div>
    </section>

    <!-- Security Checklist Tool -->
    <section class="tool-section">
        <div class="tool-card">
            <h3>✅ Security Checklist</h3>
            <p>Interactive checklist for evaluating your online security</p>

            <div class="checklist-categories">
                <div class="checklist-section">
                    <h4>Password Security</h4>
                    <div class="checklist-item">
                        <input type="checkbox" id="unique-passwords">
                        <label for="unique-passwords">I use unique passwords for each account</label>
                    </div>
                    <div class="checklist-item">
                        <input type="checkbox" id="password-manager">
                        <label for="password-manager">I use a password manager</label>
                    </div>
                    <div class="checklist-item">
                        <input type="checkbox" id="2fa-enabled">
                        <label for="2fa-enabled">I have 2FA enabled on important accounts</label>
                    </div>
                </div>

                <div class="checklist-section">
                    <h4>Browser Security</h4>
                    <div class="checklist-item">
                        <input type="checkbox" id="browser-updated">
                        <label for="browser-updated">My browser is always updated</label>
                    </div>
                    <div class="checklist-item">
                        <input type="checkbox" id="extensions-reviewed">
                        <label for="extensions-reviewed">I review browser extensions regularly</label>
                    </div>
                    <div class="checklist-item">
                        <input type="checkbox" id="https-only">
                        <label for="https-only">I prefer HTTPS websites</label>
                    </div>
                </div>
            </div>

            <div class="tool-output">
                <button class="btn-primary" onclick="calculateSecurityScore()">Calculate Security Score</button>
                <div class="security-score" id="security-score">
                    Your security score will appear here
                </div>
            </div>
        </div>
    </section>
</div>
```

**File:** `frontend/js/tools.js`
**Purpose:** Educational tools functionality
**Functions:**
- `generatePassword()` - Generate secure password with customizable options
- `copyPassword()` - Copy generated password to clipboard
- `generateHash()` - Generate hash of input text
- `copyHash()` - Copy hash to clipboard
- `calculateSecurityScore()` - Calculate and display security score
- `updatePasswordDisplay()` - Update password length display
- `validateHashInput()` - Validate hash input for demo purposes

**Tool Security Considerations:**
- Password generation uses Web Crypto API for secure randomness
- Hash generation performed client-side using built-in browser APIs
- No sensitive data sent to servers
- Clear educational disclaimers for each tool

### 7. Badge and Progress System

**Database Schema (`database/schema.sql` additions):**
```sql
-- Badges table
CREATE TABLE badges (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    icon_name VARCHAR(50) NOT NULL,
    requirement_type VARCHAR(50) NOT NULL, -- 'first_quiz', 'quizzes_count', 'games_count', 'score_threshold', etc.
    requirement_value INTEGER NOT NULL,
    xp_reward INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User badges table
CREATE TABLE user_badges (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    badge_id INTEGER REFERENCES badges(id) ON DELETE CASCADE,
    earned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, badge_id)
);

-- User progress table
CREATE TABLE user_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    quizzes_completed INTEGER DEFAULT 0,
    games_completed INTEGER DEFAULT 0,
    total_score INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1,
    xp INTEGER DEFAULT 0,
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Backend Logic (`backend/models/Badge.js`):**
```javascript
class BadgeSystem {
    static async checkAndAwardBadges(userId, action, value) {
        const badges = await this.getBadgeRequirements();
        const userProgress = await this.getUserProgress(userId);
        const newBadges = [];

        for (const badge of badges) {
            if (await this.userHasBadge(userId, badge.id)) continue;

            if (this.meetsRequirement(badge, action, value, userProgress)) {
                await this.awardBadge(userId, badge.id);
                newBadges.push(badge);
            }
        }

        return newBadges;
    }

    static meetsRequirement(badge, action, value, userProgress) {
        switch (badge.requirement_type) {
            case 'first_quiz':
                return action === 'quiz_complete' && value >= 1;
            case 'first_game':
                return action === 'game_complete' && value >= 1;
            case 'quizzes_count':
                return userProgress.quizzes_completed >= badge.requirement_value;
            case 'games_count':
                return userProgress.games_completed >= badge.requirement_value;
            case 'score_threshold':
                return action === 'quiz_complete' && value >= badge.requirement_value;
            case 'perfect_score':
                return action === 'quiz_complete' && value === 100;
            default:
                return false;
        }
    }
}
```

**Badge Categories:**
1. **Beginner Badges:**
   - "Cyber Rookie" - Complete first quiz
   - "First Steps" - Complete first mini game
   - "Account Secured" - Set up 2FA (if implemented)

2. **Achievement Badges:**
   - "Quiz Master" - Complete 10 quizzes with 80%+ average
   - "Game Champion" - Complete 5 mini games
   - "Perfect Score" - Get 100% on any quiz
   - "Speed Demon" - Complete quiz in under 2 minutes

3. **Milestone Badges:**
   - "Level 5" - Reach level 5
   - "Level 10" - Reach level 10
   - "XP Collector" - Earn 1000 total XP
   - "Dedicated Learner" - Log in 7 days in a row

4. **Expert Badges:**
   - "Cyber Expert" - Complete all available quizzes
   - "Game Master" - Get high scores on all games
   - "Security Pro" - Score 90%+ on security checklist

---

## Technical Implementation Details

### Security Implementation
**File:** `backend/middleware/security.js`
**Purpose:** Security middleware and configurations
**Implementation:**
- Rate limiting using express-rate-limit (100 requests per 15 minutes per IP)
- CORS configuration for frontend domain
- Helmet for security headers (XSS protection, content security policy)
- Input validation and sanitization using express-validator
- SQL injection prevention using parameterized queries
- XSS protection with proper output encoding

**Password Security:**
- Bcrypt with 12 salt rounds for password hashing
- Minimum password requirements: 8 characters, uppercase, lowercase, number, special character
- Password strength validation
- Secure password reset with time-limited tokens
- Session management with httpOnly cookies

### Responsive Design Implementation
**File:** `frontend/css/responsive.css`
**Purpose:** Mobile-first responsive design
**Breakpoints:**
- Mobile: 320px - 768px
- Tablet: 768px - 1024px
- Desktop: 1024px+

**Mobile Optimizations:**
- Touch-friendly button sizes (minimum 44px)
- Simplified navigation with hamburger menu
- Stack cards vertically on mobile
- Optimize game interfaces for touch
- Reduce animations on mobile for performance

**Design System:**
- CSS custom properties for consistent theming
- Component-based CSS organization
- Flexible grid layouts using CSS Grid
- Responsive typography with clamp()
- Smooth animations and transitions

### Navigation System
**Structure:** Consistent navigation across all pages
**Elements:**
- Logo: "CyberQuest" with cyber font
- Navigation links: Home, Games, Quizzes, Tools, Dashboard, Logout
- User info display (username, level, avatar)
- Mobile hamburger menu
- Active page highlighting

**Authentication State:**
- JWT tokens in httpOnly cookies
- Protected routes middleware
- Automatic token refresh
- Login/logout functionality

### Error Handling
**Frontend Error Handling:**
- Network error handling with retry logic
- User-friendly error messages
- Form validation with inline error display
- Loading states and spinners
- Graceful degradation for JavaScript failures

**Backend Error Handling:**
- Centralized error handling middleware
- Proper HTTP status codes
- Detailed error logging
- Database connection error handling
- API rate limiting and blocking

---

## Optional Features Implementation

### 1. Leaderboard System
**File:** `frontend/public/leaderboard.html`
**Purpose:** Global and friends leaderboard display

**Structure:**
```html
<div class="leaderboard-container">
    <h1>CyberQuest Leaderboard</h1>

    <div class="leaderboard-tabs">
        <button class="tab active" onclick="showLeaderboard('global')">Global</button>
        <button class="tab" onclick="showLeaderboard('weekly')">Weekly</button>
        <button class="tab" onclick="showLeaderboard('friends')">Friends</button>
    </div>

    <div class="leaderboard-table">
        <div class="table-header">
            <span>Rank</span>
            <span>Username</span>
            <span>Level</span>
            <span>Total XP</span>
            <span>Badges</span>
        </div>
        <div id="leaderboard-rows">
            <!-- Leaderboard rows will be populated dynamically -->
        </div>
    </div>
</div>
```

**Backend API (`backend/routes/leaderboard.js`):**
- GET /api/leaderboard/global - Get global leaderboard
- GET /api/leaderboard/weekly - Get weekly leaderboard
- GET /api/leaderboard/friends - Get friends leaderboard
- Cache leaderboard data for performance

### 2. Admin Panel
**File:** `frontend/public/admin.html`
**Purpose:** Basic admin functionality for content management

**Features:**
- Add/edit quiz questions
- Add new mini games
- Manage badge configurations
- View user statistics
- Simple admin authentication (admin role in users table)

### 3. Advanced Animations
**CSS Animations:**
- Neon glow effects using CSS animations
- Smooth transitions between pages
- Loading spinners and progress indicators
- Hover effects with transform and opacity
- Particle background effects using CSS

**JavaScript Animations:**
- Confetti celebration for achievements
- Progress bar animations
- Card flip animations for quiz results
- Typing effect for hero text

---

## Database Schema Complete

**File:** `database/schema.sql`
```sql
-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    level INTEGER DEFAULT 1,
    xp INTEGER DEFAULT 0,
    avatar_url VARCHAR(500),
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User progress table
CREATE TABLE user_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    quizzes_completed INTEGER DEFAULT 0,
    games_completed INTEGER DEFAULT 0,
    total_score INTEGER DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Games table
CREATE TABLE games (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    difficulty VARCHAR(20) CHECK (difficulty IN ('easy', 'medium', 'hard')),
    max_score INTEGER DEFAULT 100,
    game_type VARCHAR(50) NOT NULL, -- 'password', 'phishing', 'network'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User game progress table
CREATE TABLE user_game_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
    score INTEGER DEFAULT 0,
    high_score INTEGER DEFAULT 0,
    times_played INTEGER DEFAULT 0,
    best_completion_time INTEGER, -- in seconds
    last_played TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, game_id)
);

-- Quizzes table
CREATE TABLE quizzes (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    total_questions INTEGER DEFAULT 0,
    difficulty VARCHAR(20) CHECK (difficulty IN ('easy', 'medium', 'hard')),
    estimated_time INTEGER, -- in minutes
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Quiz questions table
CREATE TABLE quiz_questions (
    id SERIAL PRIMARY KEY,
    quiz_id INTEGER REFERENCES quizzes(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_answer CHAR(1) CHECK (correct_answer IN ('a', 'b', 'c', 'd')),
    explanation TEXT,
    question_order INTEGER DEFAULT 0
);

-- Quiz attempts table
CREATE TABLE quiz_attempts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    quiz_id INTEGER REFERENCES quizzes(id) ON DELETE CASCADE,
    score INTEGER DEFAULT 0,
    total_questions INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    completion_time INTEGER, -- in seconds
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Badges table
CREATE TABLE badges (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    icon_name VARCHAR(50) NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'beginner', 'achievement', 'milestone', 'expert'
    requirement_type VARCHAR(50) NOT NULL,
    requirement_value INTEGER NOT NULL,
    xp_reward INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User badges table
CREATE TABLE user_badges (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    badge_id INTEGER REFERENCES badges(id) ON DELETE CASCADE,
    earned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, badge_id)
);

-- User sessions table (for tracking daily streaks)
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    login_date DATE NOT NULL,
    login_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, login_date)
);

-- Create indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_user_progress_user_id ON user_progress(user_id);
CREATE INDEX idx_quiz_attempts_user_id ON quiz_attempts(user_id);
CREATE INDEX idx_quiz_attempts_quiz_id ON quiz_attempts(quiz_id);
CREATE INDEX idx_user_badges_user_id ON user_badges(user_id);
CREATE INDEX idx_user_game_progress_user_id ON user_game_progress(user_id);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
```

---

## API Endpoints Specification

### Authentication Routes (`/api/auth/`)
- POST `/register` - User registration
  - Body: { username, email, password }
  - Response: { user, token }
  - Errors: 400 (validation), 409 (email/username exists)

- POST `/login` - User login
  - Body: { email, password }
  - Response: { user, token }
  - Errors: 401 (invalid credentials), 400 (validation)

- POST `/logout` - User logout
  - Headers: Authorization
  - Response: { message }
  - Errors: 401 (unauthorized)

- POST `/reset-password-request` - Request password reset
  - Body: { email }
  - Response: { message }
  - Errors: 404 (email not found)

- POST `/reset-password-confirm` - Confirm password reset
  - Body: { token, newPassword }
  - Response: { message }
  - Errors: 400 (invalid token), 400 (validation)

### User Routes (`/api/users/`)
- GET `/profile` - Get user profile
  - Headers: Authorization
  - Response: { user, progress, badges }
  - Errors: 401 (unauthorized)

- PUT `/profile` - Update user profile
  - Headers: Authorization
  - Body: { username, email }
  - Response: { updatedUser }
  - Errors: 400 (validation), 409 (email/username exists), 401 (unauthorized)

- POST `/avatar` - Upload avatar image
  - Headers: Authorization, Content-Type: multipart/form-data
  - Body: { avatar (file) }
  - Response: { avatarUrl }
  - Errors: 400 (invalid file), 401 (unauthorized)

### Games Routes (`/api/games/`)
- GET `/` - List all games
  - Response: [{ game, userProgress }]
  - No authentication required

- POST `/:gameId/start` - Start a game session
  - Headers: Authorization
  - Response: { sessionId, gameConfig }
  - Errors: 401 (unauthorized), 404 (game not found)

- POST `/:gameId/complete` - Complete game with score
  - Headers: Authorization
  - Body: { score, completionTime, sessionData }
  - Response: { newScore, badgesEarned, xpGained }
  - Errors: 401 (unauthorized), 400 (invalid data)

- GET `/:gameId/leaderboard` - Get game leaderboard
  - Query: limit (default 10), offset (default 0)
  - Response: { leaderboard: [{ rank, user, score }] }
  - No authentication required

### Quizzes Routes (`/api/quizzes/`)
- GET `/` - List all quizzes
  - Response: [{ quiz, userAttempts }]
  - No authentication required

- GET `/:quizId` - Get quiz details with questions
  - Headers: Authorization
  - Response: { quiz, questions }
  - Errors: 401 (unauthorized), 404 (quiz not found)

- POST `/:quizId/start` - Start quiz attempt
  - Headers: Authorization
  - Response: { attemptId, timeLimit }
  - Errors: 401 (unauthorized), 404 (quiz not found)

- POST `/:quizId/submit` - Submit quiz answers
  - Headers: Authorization
  - Body: { attemptId, answers, completionTime }
  - Response: { score, correctAnswers, badgesEarned, xpGained }
  - Errors: 401 (unauthorized), 400 (invalid data)

- GET `/history` - Get user's quiz history
  - Headers: Authorization
  - Query: limit (default 10), offset (default 0)
  - Response: { attempts: [{ quiz, score, completedAt }] }
  - Errors: 401 (unauthorized)

### Tools Routes (`/api/tools/`)
- POST `/generate-password` - Generate secure password
  - Body: { length, includeUppercase, includeLowercase, includeNumbers, includeSymbols }
  - Response: { password, strength }
  - No authentication required

- POST `/generate-hash` - Generate hash of text
  - Body: { text, algorithm }
  - Response: { hash }
  - No authentication required

### Badges Routes (`/api/badges/`)
- GET `/` - List all badges
  - Headers: Authorization
  - Response: [{ badge, earned, earnedDate }]
  - Errors: 401 (unauthorized)

- GET `/user` - Get user's earned badges
  - Headers: Authorization
  - Response: [{ badge, earnedDate }]
  - Errors: 401 (unauthorized)

### Leaderboard Routes (`/api/leaderboard/`)
- GET `/global` - Get global leaderboard
  - Query: limit (default 10), offset (default 0)
  - Response: { leaderboard: [{ rank, user, level, xp, badgesCount }] }
  - No authentication required

- GET `/weekly` - Get weekly leaderboard
  - Query: limit (default 10)
  - Response: { leaderboard: [{ rank, user, weeklyXp }] }
  - No authentication required

---

## Security Considerations

### Frontend Security
- Content Security Policy to prevent XSS
- HTTPS enforcement for all API calls
- Input sanitization before sending to backend
- Secure storage of tokens (httpOnly cookies preferred over localStorage)
- CSRF protection implementation

### Backend Security
- Rate limiting on all endpoints (100 requests per 15 minutes per IP)
- SQL injection prevention using parameterized queries
- Password security with bcrypt (12 salt rounds minimum)
- JWT token security with short expiration and refresh tokens
- CORS configuration for allowed origins only
- Request validation and sanitization using express-validator

### Database Security
- Database connection using environment variables
- Regular database backups
- User input validation and parameterized queries
- Sensitive data encryption in database (if needed)
- Database user with limited permissions

### Authentication Security
- Password requirements: minimum 8 characters, complexity requirements
- Account lockout after failed login attempts (5 attempts, 15 minute lockout)
- Password reset tokens with expiration (24 hours)
- Session management with secure cookies
- Two-factor authentication option (future enhancement)

---

## Performance Optimizations

### Frontend Performance
- CSS and JavaScript minification for production
- Image optimization and lazy loading
- Browser caching strategies
- Code splitting for large applications
- Progressive web app features (service worker for offline functionality)

### Backend Performance
- Database query optimization with proper indexes
- Caching frequently accessed data (leaderboards, user progress)
- Connection pooling for database connections
- API response compression using gzip
- Rate limiting to prevent abuse

### Database Performance
- Proper indexing on frequently queried columns
- Query optimization and EXPLAIN analysis
- Regular database maintenance and cleanup
- Read replicas for scaling (future enhancement)

---

## Testing Strategy

### Frontend Testing
- Manual testing of all user flows
- Cross-browser compatibility testing (Chrome, Firefox, Safari, Edge)
- Mobile responsiveness testing on various devices
- Accessibility testing for keyboard navigation and screen readers

### Backend Testing
- Unit tests for utility functions
- Integration tests for API endpoints
- Security testing for common vulnerabilities
- Load testing for performance under traffic

### End-to-End Testing
- Complete user journey testing
- Authentication flow testing
- Game and quiz functionality testing
- Error handling and edge case testing

---

## Deployment Considerations

### Environment Variables Required

```bash
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://username:password@host:port/database
JWT_SECRET=your-secret-key-here
SESSION_SECRET=your-session-secret-here
FRONTEND_URL=http://localhost:3000
MAX_FILE_SIZE=5242880
UPLOAD_PATH=./uploads
```

### Production Deployment
- Environment-specific configurations
- SSL/TLS certificate setup
- Database backup strategy
- Logging and monitoring setup
- Error tracking implementation
- Health check endpoints

### Scaling Considerations

- Load balancing for multiple server instances
- Database connection pooling
- Caching strategies for frequently accessed data
- CDN for static assets
- Horizontal scaling capabilities

---

## Documentation Requirements

### README.md Content

```markdown
# CyberQuest - Gamified Cybersecurity Learning Platform

## Overview
CyberQuest is an interactive cybersecurity learning platform that gamifies the learning experience through mini-games, quizzes, and educational tools.

## Features
- 🎮 Interactive cybersecurity mini-games
- 📝 Comprehensive quiz system
- 🛡️ Educational cyber tools
- 🏆 Badge and progress tracking system
- 📊 User dashboards and leaderboards
- 📱 Fully responsive design

## Installation

### Prerequisites
- Node.js 16+
- PostgreSQL 12+
- npm or yarn

### Setup
1. Clone the repository
2. Install dependencies: `npm install`
3. Set up database: `psql -f database/schema.sql`
4. Seed initial data: `psql -f database/seed_data.sql`
5. Configure environment variables: `cp .env.example .env`
6. Start development server: `npm run dev`

### Environment Variables
Create a `.env` file with:
```
DATABASE_URL=postgresql://username:password@localhost:5432/cyberquest
JWT_SECRET=your-secret-key
SESSION_SECRET=your-session-secret
PORT=3000
```

## Project Structure
- `frontend/` - Client-side HTML, CSS, JavaScript
- `backend/` - Server-side Node.js/Express application
- `database/` - Database schema and seed data
- `uploads/` - User uploaded files (avatars, etc.)

## Running the Application

### Development
```bash
npm run dev
```
Server runs on http://localhost:3000

### Production
```bash
npm start
```

## API Documentation
API endpoints are documented in the planning.md file under "API Endpoints Specification".

## Security Features
- Secure password hashing with bcrypt
- JWT token authentication
- Rate limiting protection
- Input validation and sanitization
- SQL injection prevention

## Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License
MIT License
```

## Manual Testing Instructions

### Authentication Testing
1. **Registration Flow:**
   - Navigate to `/login.html#signup`
   - Fill in username, email, password, confirm password
   - Test validation with invalid inputs
   - Verify successful registration redirects to dashboard

2. **Login Flow:**
   - Use created credentials to login
   - Test invalid password handling
   - Verify successful login redirects to dashboard
   - Test logout functionality

3. **Password Reset:**
   - Request password reset with email
   - Check email for reset token (development: check logs)
   - Use token to reset password
   - Verify new password works for login

### Dashboard Testing
1. **User Profile Display:**
   - Verify correct user information shown
   - Test level and XP display
   - Verify progress bar updates correctly

2. **Profile Editing:**
   - Test username and email editing
   - Test avatar upload functionality
   - Verify changes persist after refresh

### Games Testing
1. **Game Selection:**
   - Navigate to games page
   - Verify all games display correctly
   - Test game starting functionality

2. **Password Strength Game:**
   - Complete full game session
   - Verify score calculation
   - Test badge awarding
   - Verify progress updates in dashboard

3. **Game Persistence:**
   - Verify high scores are saved
   - Test game progress tracking
   - Verify play count increases

### Quizzes Testing
1. **Quiz Selection:**
   - Navigate to quizzes page
   - Test quiz starting functionality
   - Verify question display

2. **Quiz Completion:**
   - Complete full quiz with various answers
   - Test question navigation
   - Verify score calculation
   - Test results display
   - Verify quiz history updates

### Tools Testing
1. **Password Generator:**
   - Test various password length settings
   - Test character type combinations
   - Verify copy to clipboard functionality
   - Test password strength indicators

2. **Hash Demo:**
   - Test different hash algorithms
   - Verify consistent outputs for same inputs
   - Test with various text inputs

3. **Security Checklist:**
   - Complete all checklist items
   - Verify score calculation
   - Test partial completion scenarios

### Cross-Device Testing
1. **Desktop (1920x1080+):**
   - Test full functionality on large screens
   - Verify navigation works correctly
   - Test game and quiz interfaces

2. **Tablet (768px-1024px):**
   - Test responsive layout changes
   - Verify touch interactions work
   - Test navigation menu behavior

3. **Mobile (320px-768px):**
   - Test hamburger menu functionality
   - Verify all pages are usable on small screens
   - Test game interfaces with touch controls

### Error Handling Testing
1. **Network Errors:**
   - Test behavior with offline connection
   - Test API failure scenarios
   - Verify error messages display correctly

2. **Input Validation:**
   - Test form validation with invalid data
   - Test SQL injection prevention
   - Test XSS protection

3. **Edge Cases:**
   - Test with extremely long usernames/passwords
   - Test concurrent user sessions
   - Test database connection failures

---

## Final Implementation Checklist

### Backend Implementation Checklist
- [ ] Express server setup with security middleware
- [ ] PostgreSQL database connection and models
- [ ] User authentication with bcrypt password hashing
- [ ] JWT token management and validation
- [ ] API routes for all features with proper validation
- [ ] Badge system with automatic awarding logic
- [ ] Progress tracking and level calculation
- [ ] File upload handling for avatars
- [ ] Rate limiting and security headers
- [ ] Error handling and logging

### Frontend Implementation Checklist
- [ ] HTML structure for all pages with semantic markup
- [ ] CSS styling with dark cyberpunk theme and responsive design
- [ ] JavaScript functionality for all interactive features
- [ ] Authentication flow with proper form validation
- [ ] Dashboard with real-time data updates
- [ ] Mini game implementations with scoring
- [ ] Quiz system with question display and scoring
- [ ] Educational tools with client-side functionality
- [ ] Navigation system with authentication state
- [ ] Error handling and user feedback

### Database Implementation Checklist
- [ ] Complete schema creation with all tables
- [ ] Proper indexing for performance
- [ ] Seed data for initial content
- [ ] Foreign key constraints and data integrity
- [ ] User progress tracking setup
- [ ] Badge and achievement system setup

### Testing Checklist
- [ ] All user flows tested manually
- [ ] Cross-browser compatibility verified
- [ ] Mobile responsiveness tested
- [ ] Security measures verified
- [ ] Performance optimization applied
- [ ] Error handling tested
- [ ] Documentation completed

### Security Checklist
- [ ] Password hashing implemented with bcrypt
- [ ] JWT tokens secure with proper expiration
- [ ] Rate limiting on all endpoints
- [ ] Input validation and sanitization
- [ ] SQL injection prevention
- [ ] XSS protection
- [ ] CORS configuration
- [ ] File upload security
- [ ] Environment variable usage
- [ ] HTTPS enforcement in production

This comprehensive plan provides a complete specification for implementing the CyberQuest platform with all requested features, security measures, and technical considerations.

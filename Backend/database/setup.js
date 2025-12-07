#!/usr/bin/env node

const { connect, disconnect } = require('../utils/database');
require('dotenv').config();

// Import all models to ensure they're registered with Mongoose
const User = require('../model/User');
const UserProgress = require('../model/UserProgress');
const Game = require('../model/Game');
const Quiz = require('../model/Quiz');
const Badge = require('../model/Badge'); // Corrected casing
const UserBadge = require('../model/UserBadge');
const QuizAttempt = require('../model/QuizAttempt');
const UserGameProgress = require('../model/UserGameProgress');
const UserSession = require('../model/UserSession');
const ToolUsage = require('../model/ToolUsage');

const seedData = {
    games: [
        {
            name: 'Password Strength Challenge',
            description: 'Create strong passwords to score points and learn password security best practices',
            difficulty: 'easy',
            maxScore: 100,
            gameType: 'password',
            instructions: 'Create passwords that meet various security requirements. Stronger passwords earn more points!',
            learningObjectives: [
                'Understand password complexity requirements',
                'Learn to create strong, memorable passwords',
                'Practice good password security habits'
            ],
            tags: ['password', 'security', 'authentication'],
            gameConfig: {
                timeLimit: 180, // 3 minutes
                rounds: 5,
                scorePerRound: 20,
                timeBonus: 1,
                hintsAvailable: 3
            }
        },
        {
            name: 'Phishing Email Detective',
            description: 'Identify phishing emails from legitimate ones in this detective game',
            difficulty: 'medium',
            maxScore: 100,
            gameType: 'phishing',
            instructions: 'Analyze emails and determine if they are legitimate phishing attempts or genuine communications.',
            learningObjectives: [
                'Identify phishing email characteristics',
                'Learn to spot social engineering tactics',
                'Practice email security awareness'
            ],
            tags: ['phishing', 'email', 'social-engineering'],
            gameConfig: {
                timeLimit: 600, // 10 minutes
                rounds: 10,
                scorePerRound: 10,
                hintsAvailable: 3,
                lives: 3
            }
        },
        {
            name: 'Network Defense Puzzle',
            description: 'Defend your network from incoming cyber attacks in this puzzle game',
            difficulty: 'hard',
            maxScore: 100,
            gameType: 'network',
            instructions: 'Protect your network by implementing security measures and defending against cyber attacks.',
            learningObjectives: [
                'Understand network security concepts',
                'Learn about firewalls and intrusion detection',
                'Practice network defense strategies'
            ],
            tags: ['network', 'firewall', 'defense'],
            gameConfig: {
                timeLimit: 300, // 5 minutes
                rounds: 8,
                scorePerRound: 15,
                lives: 3,
                hintsAvailable: 2
            }
        },
        {
            name: 'Malware Identification',
            description: 'Learn to identify different types of malware and security threats',
            difficulty: 'medium',
            maxScore: 100,
            gameType: 'malware',
            instructions: 'Identify various types of malware and understand how they affect systems.',
            learningObjectives: [
                'Recognize different malware types',
                'Understand malware behavior and impact',
                'Learn malware prevention techniques'
            ],
            tags: ['malware', 'virus', 'threats'],
            gameConfig: {
                timeLimit: 300, // 5 minutes
                rounds: 7,
                scorePerRound: 14,
                hintsAvailable: 3
            }
        },
        {
            name: 'Encryption Challenge',
            description: 'Understand encryption concepts through interactive challenges',
            difficulty: 'hard',
            maxScore: 100,
            gameType: 'encryption',
            instructions: 'Solve encryption-related challenges and understand how cryptography protects data.',
            learningObjectives: [
                'Learn basic encryption concepts',
                'Understand hash functions and their uses',
                'Practice cryptographic principles'
            ],
            tags: ['encryption', 'cryptography', 'security'],
            gameConfig: {
                timeLimit: 420, // 7 minutes
                rounds: 6,
                scorePerRound: 17,
                hintsAvailable: 2
            }
        }
    ],

    badges: [
        // Beginner Category
        {
            name: 'Cyber Rookie',
            description: 'Complete your first quiz and begin your cybersecurity journey',
            iconName: '🎯',
            category: 'beginner',
            requirementType: 'first_quiz',
            requirementValue: 1,
            xpReward: 10,
            rarity: 'common',
            tags: ['first', 'quiz', 'beginner']
        },
        {
            name: 'First Steps',
            description: 'Complete your first mini game and learn through gameplay',
            iconName: '👟',
            category: 'beginner',
            requirementType: 'first_game',
            requirementValue: 1,
            xpReward: 10,
            rarity: 'common',
            tags: ['first', 'game', 'beginner']
        },
        {
            name: 'Account Secured',
            description: 'Set up your profile and customize your avatar',
            iconName: '🔒',
            category: 'beginner',
            requirementType: 'profile_setup',
            requirementValue: 1,
            xpReward: 5,
            rarity: 'common',
            tags: ['profile', 'setup', 'beginner']
        },
        {
            name: 'Day One',
            description: 'Log in to CyberQuest for the first time',
            iconName: '🌅',
            category: 'beginner',
            requirementType: 'first_login',
            requirementValue: 1,
            xpReward: 5,
            rarity: 'common',
            tags: ['first', 'login', 'beginner']
        },

        // Achievement Category
        {
            name: 'Quiz Master',
            description: 'Complete 10 quizzes with 80% or higher average score',
            iconName: '🏆',
            category: 'achievement',
            requirementType: 'quiz_high_score',
            requirementValue: 800,
            xpReward: 50,
            rarity: 'rare',
            tags: ['quiz', 'achievement', 'expert']
        },
        {
            name: 'Game Champion',
            description: 'Complete 5 mini games with scores above 80',
            iconName: '🎮',
            category: 'achievement',
            requirementType: 'games_count',
            requirementValue: 5,
            xpReward: 30,
            rarity: 'uncommon',
            tags: ['game', 'achievement', 'champion']
        },
        {
            name: 'Perfect Score',
            description: 'Get 100% on any quiz',
            iconName: '💯',
            category: 'achievement',
            requirementType: 'quiz_perfect',
            requirementValue: 100,
            xpReward: 25,
            rarity: 'uncommon',
            tags: ['quiz', 'perfect', 'achievement']
        },
        {
            name: 'Speed Demon',
            description: 'Complete any quiz in under 2 minutes',
            iconName: '⚡',
            category: 'achievement',
            requirementType: 'quiz_speed',
            requirementValue: 120,
            xpReward: 20,
            rarity: 'common',
            tags: ['quiz', 'speed', 'achievement']
        },
        {
            name: 'Consistent Learner',
            description: 'Complete quizzes on 7 different days',
            iconName: '📚',
            category: 'achievement',
            requirementType: 'weekly_streak',
            requirementValue: 7,
            xpReward: 40,
            rarity: 'uncommon',
            tags: ['streak', 'consistency', 'achievement']
        },

        // Milestone Category
        {
            name: 'Level 5',
            description: 'Reach level 5 and prove your dedication to cybersecurity',
            iconName: '⭐',
            category: 'milestone',
            requirementType: 'level',
            requirementValue: 5,
            xpReward: 100,
            rarity: 'uncommon',
            tags: ['level', 'milestone', 'dedication']
        },
        {
            name: 'Level 10',
            description: 'Reach level 10 and become an intermediate cybersecurity learner',
            iconName: '🌟',
            category: 'milestone',
            requirementType: 'level',
            requirementValue: 10,
            xpReward: 200,
            rarity: 'rare',
            tags: ['level', 'milestone', 'intermediate']
        },
        {
            name: 'Level 25',
            description: 'Reach level 25 and establish yourself as an expert',
            iconName: '🎖️',
            category: 'milestone',
            requirementType: 'level',
            requirementValue: 25,
            xpReward: 500,
            rarity: 'epic',
            tags: ['level', 'milestone', 'expert']
        },
        {
            name: 'XP Collector',
            description: 'Earn 1000 total XP through your learning activities',
            iconName: '💎',
            category: 'milestone',
            requirementType: 'xp_total',
            requirementValue: 1000,
            xpReward: 100,
            rarity: 'rare',
            tags: ['xp', 'milestone', 'collector']
        },
        {
            name: 'Dedicated Learner',
            description: 'Maintain a 7-day learning streak',
            iconName: '🔥',
            category: 'milestone',
            requirementType: 'streak_longest',
            requirementValue: 7,
            xpReward: 75,
            rarity: 'uncommon',
            tags: ['streak', 'dedication', 'milestone']
        },
        {
            name: 'Quiz Veteran',
            description: 'Complete 25 quizzes of any difficulty',
            iconName: '📝',
            category: 'milestone',
            requirementType: 'quizzes_count',
            requirementValue: 25,
            xpReward: 150,
            rarity: 'epic',
            tags: ['quiz', 'milestone', 'veteran']
        },
        {
            name: 'Game Expert',
            description: 'Complete 20 mini games across all difficulty levels',
            iconName: '🕹️',
            category: 'milestone',
            requirementType: 'games_count',
            requirementValue: 20,
            xpReward: 125,
            rarity: 'epic',
            tags: ['game', 'milestone', 'expert']
        },

        // Expert Category
        {
            name: 'Cyber Expert',
            description: 'Complete all available quizzes and master the curriculum',
            iconName: '👨‍💻',
            category: 'expert',
            requirementType: 'quiz_difficulty_complete',
            requirementValue: 100,
            xpReward: 300,
            rarity: 'legendary',
            tags: ['expert', 'mastery', 'curriculum']
        },
        {
            name: 'Game Master',
            description: 'Achieve high scores (90+) on all mini games',
            iconName: '🎯',
            category: 'expert',
            requirementType: 'game_difficulty_complete',
            requirementValue: 90,
            xpReward: 250,
            rarity: 'legendary',
            tags: ['expert', 'mastery', 'games']
        },
        {
            name: 'Security Pro',
            description: 'Score 90% or higher on the security checklist',
            iconName: '🛡️',
            category: 'expert',
            requirementType: 'security_score',
            requirementValue: 90,
            xpReward: 200,
            rarity: 'epic',
            tags: ['expert', 'security', 'professional']
        },
        {
            name: 'Knowledge Seeker',
            description: 'Earn 5000 total XP through continuous learning',
            iconName: '🧠',
            category: 'expert',
            requirementType: 'xp_total',
            requirementValue: 5000,
            xpReward: 400,
            rarity: 'legendary',
            tags: ['expert', 'knowledge', 'continuous']
        },
        {
            name: 'Mentor Material',
            description: 'Help other users by reaching level 30',
            iconName: '👨‍🏫',
            category: 'expert',
            requirementType: 'level',
            requirementValue: 30,
            xpReward: 600,
            rarity: 'legendary',
            tags: ['expert', 'mentor', 'leadership']
        }
    ],

    quizzes: [
        {
            title: 'Phishing Awareness Fundamentals',
            description: 'Test your ability to identify phishing emails, suspicious links, and social engineering tactics',
            difficulty: 'easy',
            estimatedTime: 5,
            category: 'Security Fundamentals',
            tags: ['phishing', 'email', 'social-engineering'],
            learningObjectives: [
                'Identify phishing email characteristics',
                'Recognize social engineering tactics',
                'Learn email security best practices'
            ],
            questions: [
                {
                    questionText: 'What is a common sign that an email might be phishing?',
                    optionA: 'Urgent language requesting immediate action',
                    optionB: 'Personal greeting with your name',
                    optionC: 'Professional email signature',
                    optionD: 'Detailed company information',
                    correctAnswer: 'a',
                    explanation: 'Phishing emails often create false urgency to pressure victims into acting quickly without thinking',
                    difficulty: 'easy'
                },
                {
                    questionText: 'Which of the following is NOT a reliable way to verify an email\'s authenticity?',
                    optionA: 'Checking the sender\'s email address',
                    optionB: 'Looking for spelling and grammar errors',
                    optionC: 'Hovering over links to see the actual URL',
                    optionD: 'Trusting the email\'s content at face value',
                    correctAnswer: 'd',
                    explanation: 'Always verify email legitimacy through independent means, not just by examining the email content',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What should you do if you receive a suspicious email claiming to be from your bank?',
                    optionA: 'Click the link to verify your account',
                    optionB: 'Reply to the email asking for confirmation',
                    optionC: 'Delete the email and contact your bank directly',
                    optionD: 'Forward it to all your contacts',
                    correctAnswer: 'c',
                    explanation: 'Never click links in suspicious emails. Always contact organizations through their official websites or phone numbers',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What is "spear phishing"?',
                    optionA: 'A random attack sent to many people',
                    optionB: 'A targeted attack aimed at specific individuals or organizations',
                    optionC: 'A fishing-related scam',
                    optionD: 'A type of computer virus',
                    correctAnswer: 'b',
                    explanation: 'Spear phishing is highly targeted and uses personal information to appear more convincing',
                    difficulty: 'medium'
                },
                {
                    questionText: 'Which of these email subject lines is most likely to be suspicious?',
                    optionA: 'Monthly Account Statement - ACME Bank',
                    optionB: 'Password Reset Request - Click Immediately',
                    optionC: 'Your Order #12345 Has Shipped',
                    optionD: 'Meeting Reminder: Tomorrow at 2 PM',
                    correctAnswer: 'b',
                    explanation: 'Urgent action requests combined with password/account themes are classic phishing indicators',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What HTTPS security indicator should you look for?',
                    optionA: 'A green padlock icon in the address bar',
                    optionB: 'The word "Secure" in the page title',
                    optionC: 'A company logo in the corner',
                    optionD: 'Random pop-up windows',
                    correctAnswer: 'a',
                    explanation: 'The padlock icon (and often green color) indicates a secure HTTPS connection',
                    difficulty: 'medium'
                },
                {
                    questionText: 'What should you do before clicking on a shortened link (like bit.ly)?',
                    optionA: 'Nothing, shortened links are always safe',
                    optionB: 'Click immediately to see where it goes',
                    optionC: 'Use a URL expansion service to preview the destination',
                    optionD: 'Forward it to friends first',
                    correctAnswer: 'c',
                    explanation: 'Always expand shortened URLs to verify they go to legitimate websites',
                    difficulty: 'medium'
                },
                {
                    questionText: 'Which personal information should you NEVER provide in an email?',
                    optionA: 'Your first name',
                    optionB: 'Your email address',
                    optionC: 'Your social security number',
                    optionD: 'Your city of residence',
                    correctAnswer: 'c',
                    explanation: 'Never share sensitive personal identifiers like SSN via email',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What is "vishing"?',
                    optionA: 'Video phishing',
                    optionB: 'Voice phishing (phone scams)',
                    optionC: 'Virtual phishing in games',
                    optionD: 'Very serious phishing',
                    correctAnswer: 'b',
                    explanation: 'Vishing uses phone calls or voice messages to trick victims',
                    difficulty: 'easy'
                },
                {
                    questionText: 'If you accidentally clicked on a phishing link, what\'s your first step?',
                    optionA: 'Ignore it and hope nothing happens',
                    optionB: 'Immediately change passwords for potentially affected accounts',
                    optionC: 'Delete the email and move on',
                    optionD: 'Send an angry reply to the sender',
                    correctAnswer: 'b',
                    explanation: 'Quick password changes can prevent attackers from accessing your accounts',
                    difficulty: 'medium'
                }
            ]
        },
        {
            title: 'Password Security Best Practices',
            description: 'Learn about creating strong passwords, password management, and protecting your credentials',
            difficulty: 'medium',
            estimatedTime: 8,
            category: 'Authentication & Credentials',
            tags: ['password', 'security', 'authentication'],
            learningObjectives: [
                'Create strong, secure passwords',
                'Understand password management best practices',
                'Learn about multi-factor authentication'
            ],
            questions: [
                {
                    questionText: 'What is the minimum recommended length for a strong password?',
                    optionA: '8 characters',
                    optionB: '12 characters',
                    optionC: '16 characters',
                    optionD: '20 characters',
                    correctAnswer: 'b',
                    explanation: 'While 12+ is recommended, most security experts suggest 12-16 characters as a good balance',
                    difficulty: 'easy'
                },
                {
                    questionText: 'Which of the following makes a password STRONGER?',
                    optionA: 'Using only lowercase letters',
                    optionB: 'Including personal information',
                    optionC: 'Using a mix of character types (letters, numbers, symbols)',
                    optionD: 'Using dictionary words',
                    correctAnswer: 'c',
                    explanation: 'Character variety and complexity make passwords much harder to crack',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What is password "salting"?',
                    optionA: 'Adding spice to make passwords tastier',
                    optionB: 'Adding random data before hashing passwords',
                    optionC: 'Removing characters from passwords',
                    optionD: 'Changing passwords regularly',
                    correctAnswer: 'b',
                    explanation: 'Salting adds random data to passwords before hashing, making rainbow table attacks ineffective',
                    difficulty: 'medium'
                },
                {
                    questionText: 'Why is it dangerous to reuse passwords across multiple sites?',
                    optionA: 'It makes passwords harder to remember',
                    optionB: 'It\'s against most websites\' terms of service',
                    optionC: 'If one site is breached, all your accounts are compromised',
                    optionD: 'It slows down login times',
                    correctAnswer: 'c',
                    explanation: 'Password reuse creates a single point of failure across your entire digital life',
                    difficulty: 'medium'
                },
                {
                    questionText: 'What is two-factor authentication (2FA)?',
                    optionA: 'Two separate passwords',
                    optionB: 'A backup email address',
                    optionC: 'A second layer of security beyond just a password',
                    optionD: 'Password complexity requirements',
                    correctAnswer: 'c',
                    explanation: '2FA requires something you know (password) plus something you have (phone, app)',
                    difficulty: 'easy'
                },
                {
                    questionText: 'Which of these is a good password practice?',
                    optionA: 'Writing passwords on sticky notes',
                    optionB: 'Sharing passwords with trusted friends',
                    optionC: 'Using a password manager',
                    optionD: 'Using the same password everywhere',
                    correctAnswer: 'c',
                    explanation: 'Password managers securely store unique passwords for all your accounts',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What makes a password vulnerable to "brute force" attacks?',
                    optionA: 'Being too long',
                    optionB: 'Being too complex',
                    optionC: 'Being too short or simple',
                    optionD: 'Having special characters',
                    correctAnswer: 'c',
                    explanation: 'Short, simple passwords can be guessed quickly by trying all possible combinations',
                    difficulty: 'medium'
                },
                {
                    questionText: 'What is "password spraying"?',
                    optionA: 'Changing passwords frequently',
                    optionB: 'Trying common passwords against many accounts',
                    optionC: 'Cleaning passwords with special software',
                    optionD: 'Sharing passwords via spray bottles',
                    correctAnswer: 'b',
                    explanation: 'Password spraying uses common passwords against many usernames rather than many passwords against one username',
                    difficulty: 'hard'
                },
                {
                    questionText: 'How often should you typically change important passwords?',
                    optionA: 'Daily',
                    optionB: 'Weekly',
                    optionC: 'Monthly',
                    optionD: 'Only when compromised or suspicious',
                    correctAnswer: 'd',
                    explanation: 'Frequent unnecessary changes can lead to weaker password choices',
                    difficulty: 'medium'
                },
                {
                    questionText: 'What information should you NEVER include in a password?',
                    optionA: 'Numbers and symbols',
                    optionB: 'Your birthdate or anniversary',
                    optionC: 'Random keyboard patterns',
                    optionD: 'Mixed uppercase and lowercase',
                    correctAnswer: 'b',
                    explanation: 'Personal information makes passwords vulnerable to social engineering',
                    difficulty: 'easy'
                },
                {
                    questionText: 'What is a "passphrase" and why is it recommended?',
                    optionA: 'A phrase that rhymes',
                    optionB: 'A secret handshake',
                    optionC: 'A sequence of random words that forms a strong password',
                    optionD: 'A password that expires after one use',
                    correctAnswer: 'c',
                    explanation: 'Passphrases are long yet memorable, and very hard to crack',
                    difficulty: 'medium'
                },
                {
                    questionText: 'Which of these password storage methods is MOST secure?',
                    optionA: 'Browser password manager',
                    optionB: 'Writing passwords in a notebook',
                    optionC: 'Encrypted password manager application',
                    optionD: 'Storing passwords in a phone note',
                    correctAnswer: 'c',
                    explanation: 'Dedicated encrypted password managers offer the best security and features',
                    difficulty: 'medium'
                }
            ]
        }
    ]
};

async function setupDatabase() {
    try {
        console.log('🔄 Setting up CyberQuest MongoDB database...');

        // Connect to MongoDB
        await connect();
        console.log('✅ Connected to MongoDB successfully');

        // Clear existing data (in development)
        if (process.env.NODE_ENV !== 'production') {
            console.log('🧹 Clearing existing data...');
            await Promise.all([
                User.deleteMany({}),
                UserProgress.deleteMany({}),
                Game.deleteMany({}),
                Quiz.deleteMany({}),
                Badge.deleteMany({}),
                UserBadge.deleteMany({}),
                QuizAttempt.deleteMany({}),
                UserGameProgress.deleteMany({}),
                UserSession.deleteMany({}),
                ToolUsage.deleteMany({})
            ]);
            console.log('✅ Cleared existing data');
        }

        // Insert seed data
        console.log('📦 Inserting seed data...');

        // Insert games
        console.log('🎮 Inserting games...');
        const games = await Game.insertMany(seedData.games);
        console.log(`✅ Inserted ${games.length} games`);

        // Insert badges
        console.log('🏆 Inserting badges...');
        const badges = await Badge.insertMany(seedData.badges);
        console.log(`✅ Inserted ${badges.length} badges`);

        // Insert quizzes
        console.log('📝 Inserting quizzes...');
        const quizzes = await Quiz.insertMany(seedData.quizzes);
        console.log(`✅ Inserted ${quizzes.length} quizzes`);


        // Create indexes for better performance
        console.log('📊 Creating indexes...');

        // Drop existing indexes to avoid conflicts, then recreate
        try {
            await User.collection.dropIndexes();
            await Game.collection.dropIndexes();
            await Quiz.collection.dropIndexes();
            await Badge.collection.dropIndexes();
        } catch (err) {
            // Ignore errors if indexes don't exist
            console.log('⚠️ Some indexes did not exist, continuing...');
        }

        // User indexes
        await User.collection.createIndex({ email: 1 }, { unique: true });
        await User.collection.createIndex({ username: 1 }, { unique: true });
        await User.collection.createIndex({ level: -1 });
        await User.collection.createIndex({ xp: -1 });

        // Game indexes
        await Game.collection.createIndex({ gameType: 1 });
        await Game.collection.createIndex({ difficulty: 1 });
        await Game.collection.createIndex({ isActive: 1 });

        // Quiz indexes
        await Quiz.collection.createIndex({ difficulty: 1 });
        await Quiz.collection.createIndex({ category: 1 });

        // Badge indexes
        await Badge.collection.createIndex({ category: 1 });
        await Badge.collection.createIndex({ requirementType: 1 });

        console.log('✅ Created database indexes');


        // Create demo user (only in development)
        if (process.env.NODE_ENV !== 'production') {
            console.log('👤 Creating demo user...');
            const bcrypt = require('bcryptjs');
            const hashedPassword = await bcrypt.hash('demo123', 12);

            const demoUser = await User.create({
                username: 'demo',
                email: 'demo@cyberquest.com',
                passwordHash: hashedPassword,
                level: 5,
                xp: 500,
                isAdmin: true
            });

            // Create user progress for demo user
            await UserProgress.create({
                userId: demoUser._id,
                quizzesCompleted: 3,
                gamesCompleted: 2,
                totalScore: 350,
                currentStreak: 2,
                longestStreak: 3
            });

            console.log('✅ Created demo user (username: demo, password: demo123)');
        }

        console.log('🎉 Database setup completed successfully!');
        console.log('');
        console.log('📊 Database Summary:');
        console.log(`   • Games: ${games.length}`);
        console.log(`   • Badges: ${badges.length}`);
        console.log(`   • Quizzes: ${quizzes.length}`);

        if (process.env.NODE_ENV !== 'production') {
            console.log('   • Demo User: demo@cyberquest.com');
            console.log('   • Password: demo123');
        }

        console.log('');
        console.log('🚀 You can now start the CyberQuest application!');

    } catch (error) {
        console.error('❌ Database setup failed:', error.message);
        console.error(error.stack);
        process.exit(1);
    } finally {
        await disconnect();
    }
}

// Only run setup if this file is executed directly
if (require.main === module) {
    setupDatabase();
}

module.exports = { setupDatabase, seedData };
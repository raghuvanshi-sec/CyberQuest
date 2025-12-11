const fs = require('fs');

// Read the original quiz file
const originalData = JSON.parse(fs.readFileSync('Backend/data/quizzes.json', 'utf8'));

// Extract questions from different sections
const originalQuizzes = originalData.quizzes || [];
const basicQuestions = originalData.quiz?.basic?.questions || [];
const intermediateQuestions = originalData.quiz?.intermediate?.questions || [];
const advancedQuestions = originalData.quiz?.advanced?.questions || [];

console.log(`Found ${originalQuizzes.length} original quizzes`);
console.log(`Found ${basicQuestions.length} basic questions`);
console.log(`Found ${intermediateQuestions.length} intermediate questions`);
console.log(`Found ${advancedQuestions.length} advanced questions`);

// Convert basic/intermediate/advanced questions to standard format
const convertQuestion = (q, index) => ({
  id: `q${index + 1}`,
  question: q.question,
  options: q.options,
  correctAnswer: q.options.findIndex(opt => opt === q.answer),
  explanation: q.explanation
});

const allBasic = basicQuestions.map((q, i) => convertQuestion(q, i));
const allIntermediate = intermediateQuestions.map((q, i) => convertQuestion(q, i));
const allAdvanced = advancedQuestions.map((q, i) => convertQuestion(q, i));

// Extract questions from original quizzes
const allOriginalQuestions = [];
originalQuizzes.forEach(quiz => {
  quiz.questions.forEach(q => {
    allOriginalQuestions.push({...q, category: quiz.category, difficulty: quiz.difficulty});
  });
});

console.log(`Total questions collected: ${allBasic.length + allIntermediate.length + allAdvanced.length + allOriginalQuestions.length}`);

// Define the new structure
const newStructure = {
  metadata: {
    version: "2.0",
    totalQuizzes: 30,
    totalCategories: 5,
    totalLevels: 6,
    created: new Date().toISOString().split('T')[0]
  },
  categories: [
    {
      id: "fundamentals",
      name: "Cybersecurity Fundamentals",
      description: "Master the basics of cybersecurity from ground up",
      icon: "🔰",
      color: "#00ff88"
    },
    {
      id: "network-security",
      name: "Network Security",
      description: "Protect networks and communications",
      icon: "🌐",
      color: "#00aaff"
    },
    {
      id: "web-security",
      name: "Web Application Security",
      description: "Secure web applications and APIs",
      icon: "🔒",
      color: "#ff00aa"
    },
    {
      id: "cryptography",
      name: "Cryptography & Encryption",
      description: "Master encryption and secure communications",
      icon: "🔐",
      color: "#ffaa00"
    },
    {
      id: "incident-response",
      name: "Incident Response & Forensics",
      description: "Handle security incidents like a pro",
      icon: "🚨",
      color: "#aa00ff"
    }
  ],
  levels: [
    { id: "rookie", name: "Rookie", description: "Just starting your cybersecurity journey", icon: "🌱", xpMultiplier: 1.0, passingScore: 60, order: 1 },
    { id: "veteran", name: "Veteran", description: "You know the fundamentals well", icon: "⚔️", xpMultiplier: 1.5, passingScore: 65, order: 2 },
    { id: "elite", name: "Elite", description: "Advanced knowledge and skills", icon: "🎯", xpMultiplier: 2.0, passingScore: 70, order: 3 },
    { id: "pro", name: "Pro", description: "Professional-level expertise", icon: "💎", xpMultiplier: 2.5, passingScore: 75, order: 4 },
    { id: "master", name: "Master", description: "True mastery of cybersecurity", icon: "👑", xpMultiplier: 3.0, passingScore: 80, order: 5 },
    { id: "legendary", name: "Legendary", description: "Elite of the elite - legendary skills", icon: "🏆", xpMultiplier: 5.0, passingScore: 85, order: 6 }
  ],
  quizzes: [],
  badges: [
    { id: "first-quiz", name: "First Steps", description: "Complete your first quiz", icon: "🌟", requirement: "Complete 1 quiz" },
    { id: "rookie-master", name: "Rookie Champion", description: "Complete all Rookie level quizzes", icon: "🌱", requirement: "Complete all Rookie quizzes" },
    { id: "veteran-master", name: "Veteran Warrior", description: "Complete all Veteran level quizzes", icon: "⚔️", requirement: "Complete all Veteran quizzes" },
    { id: "elite-master", name: "Elite Champion", description: "Complete all Elite level quizzes", icon: "🎯", requirement: "Complete all Elite quizzes" },
    { id: "pro-master", name: "Professional Expert", description: "Complete all Pro level quizzes", icon: "💎", requirement: "Complete all Pro quizzes" },
    { id: "master-master", name: "True Master", description: "Complete all Master level quizzes", icon: "👑", requirement: "Complete all Master quizzes" },
    { id: "legendary-master", name: "Legendary Hero", description: "Complete all Legendary level quizzes", icon: "🏆", requirement: "Complete all Legendary quizzes" },
    { id: "category-fundamentals", name: "Fundamentals Expert", description: "Master all Fundamentals quizzes", icon: "🔰", requirement: "Complete all Fundamentals category quizzes" },
    { id: "perfect-score", name: "Perfectionist", description: "Get 100% on any quiz", icon: "💯", requirement: "Score 100% on a quiz" },
    { id: "all-quizzes", name: "Ultimate Champion", description: "Complete ALL quizzes", icon: "🏅", requirement: "Complete every quiz in the system" }
  ]
};

// Distribute questions across quizzes
const categories = ["fundamentals", "network-security", "web-security", "cryptography", "incident-response"];
const levels = ["rookie", "veteran", "elite", "pro", "master", "legendary"];

// Group questions by difficulty
const rookieQuestions = allBasic.slice(0, 40);
const veteranQuestions = allBasic.slice(40, 80);
const eliteQuestions = allBasic.slice(80, 100).concat(allIntermediate.slice(0, 20));
const proQuestions = allIntermediate.slice(20, 60);
const masterQuestions = allIntermediate.slice(60, 100);
const legendaryQuestions = allAdvanced.length > 0 ? allAdvanced.slice(0, 40) : allOriginalQuestions;

// Add original quiz questions
originalQuizzes.forEach(quiz => {
  if (quiz.questions && quiz.questions.length > 0) {
    const level = quiz.difficulty === 'beginner' ? 'rookie' : quiz.difficulty === 'intermediate' ? 'veteran' : 'elite';
    const categoryMap = {
      'Fundamentals': 'fundamentals',
      'Network Security': 'network-security',
      'Web Security': 'web-security',
      'Cryptography': 'cryptography',
      'Incident Response': 'incident-response'
    };
    const catId = categoryMap[quiz.category] || 'fundamentals';
    
    newStructure.quizzes.push({
      id: quiz.id,
      categoryId: catId,
      level: level,
      title: quiz.title,
      description: quiz.description,
      timeLimit: quiz.timeLimit || 300,
      passingScore: quiz.passingScore || 70,
      xpReward: quiz.xpReward || 50,
      questions: quiz.questions
    });
  }
});

// Create quizzes for each category-level combination using distributed questions
let questionSets = {
  rookie: rookieQuestions,
  veteran: veteranQuestions,
  elite: eliteQuestions,
  pro: proQuestions,
  master: masterQuestions,
  legendary: legendaryQuestions
};

const questionsPerQuiz = 8;

categories.forEach((category, catIndex) => {
  levels.forEach((level, levelIndex) => {
    const levelInfo = newStructure.levels.find(l => l.id === level);
    const catInfo = newStructure.categories.find(c => c.id === category);
    
    // Check if we already have this quiz from original data
    const existingQuiz = newStructure.quizzes.find(q => q.categoryId === category && q.level === level);
    if (existingQuiz) {
      console.log(`Skipping ${category}-${level}, already exists`);
      return;
    }
    
    // Get questions for this level
    const questionsForLevel = questionSets[level] || [];
    if (questionsForLevel.length === 0) {
      console.log(`No questions available for ${level} level`);
      return;
    }
    
    // Take questions for this quiz
    const startIndex = catIndex * questionsPerQuiz;
    const quizQuestions = questionsForLevel.slice(startIndex, startIndex + questionsPerQuiz);
    
    if (quizQuestions.length < 5) {
      console.log(`Not enough questions for ${category}-${level}`);
      return;
    }
    
    const timeLimit = 300 + (levelIndex * 120); // 5min + 2min per level
    const xpReward = Math.round(50 * levelInfo.xpMultiplier);
    
    newStructure.quizzes.push({
      id: `${category}-${level}`,
      categoryId: category,
      level: level,
      title: `${catInfo.name} - ${levelInfo.name}`,
      description: `${levelInfo.description} - ${catInfo.description}`,
      timeLimit: timeLimit,
      passingScore: levelInfo.passingScore,
      xpReward: xpReward,
      questions: quizQuestions
    });
  });
});

// Update metadata
newStructure.metadata.totalQuizzes = newStructure.quizzes.length;

// Save the new structure
fs.writeFileSync('Backend/data/quizzes.json', JSON.stringify(newStructure, null, 2));

console.log(`\n✅ Successfully created comprehensive quiz system!`);
console.log(`Total quizzes: ${newStructure.quizzes.length}`);
console.log(`Total categories: ${newStructure.categories.length}`);
console.log(`Total levels: ${newStructure.levels.length}`);
console.log(`Total badges: ${newStructure.badges.length}`);

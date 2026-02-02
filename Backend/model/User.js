const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required'],
        unique: true,
        trim: true,
        minlength: [3, 'Username must be at least 3 characters long'],
        maxlength: [50, 'Username cannot exceed 50 characters'],
        match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        trim: true,
        lowercase: true,
        match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    },
    passwordHash: {
        type: String,
        required: [true, 'Password hash is required'],
        minlength: [60, 'Password hash is too short']
    },
    level: {
        type: Number,
        default: 1,
        min: [1, 'Level cannot be less than 1'],
        max: [5000, 'Level cannot exceed 5000']
    },
    xp: {
        type: Number,
        default: 0,
        min: [0, 'XP cannot be negative']
    },
    avatarUrl: {
        type: String,
        default: null,
        validate: {
            validator: function(v) {
                return !v || /^https?:\/\/.+/.test(v) || /^\/.+/.test(v);
            },
            message: 'Avatar URL must be a valid HTTP/HTTPS URL or local path'
        }
    },
    provider: {
        type: String,
        enum: ['local', 'google', 'microsoft'],
        default: 'local'
    },
    googleId: {
        type: String,
        sparse: true,
        unique: true
    },
    microsoftId: {
        type: String,
        sparse: true,
        unique: true
    },
    isAdmin: {
        type: Boolean,
        default: false
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    emailVerificationToken: {
        type: String,
        default: null
    },
    passwordResetToken: {
        type: String,
        default: null
    },
    passwordResetExpires: {
        type: Date,
        default: null
    },
    lastLoginAt: {
        type: Date,
        default: null
    },
    loginCount: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    streak: {
        current: {
            type: Number,
            default: 0
        },
        longest: {
            type: Number,
            default: 0
        },
        lastDate: {
            type: Date,
            default: null
        }
    },
    preferences: {
        theme: {
            type: String,
            enum: ['dark', 'light'],
            default: 'dark'
        },
        notifications: {
            email: {
                type: Boolean,
                default: true
            },
            push: {
                type: Boolean,
                default: true
            }
        },
        language: {
            type: String,
            default: 'en'
        }
    }
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform: function(doc, ret) {
            delete ret.passwordHash;
            delete ret.emailVerificationToken;
            delete ret.passwordResetToken;
            delete ret.passwordResetExpires;
            return ret;
        }
    },
    toObject: {
        virtuals: true,
        transform: function(doc, ret) {
            delete ret.passwordHash;
            delete ret.emailVerificationToken;
            delete ret.passwordResetToken;
            delete ret.passwordResetExpires;
            return ret;
        }
    }
});

userSchema.virtual('rank').get(function() {
    const level = this.level || 1;
    let tier = '';
    let division = 0;
    let tierStart = 1;
    let levelsPerDiv = 1;

    // Tiers Configuration
    const tiers = [
        { name: 'Rookie', start: 1, levelsPerDiv: 5 },       // 1-25 (5 divs * 5)
        { name: 'Elite', start: 26, levelsPerDiv: 7 },       // 26-60 (5 divs * 7 = 35)
        { name: 'Pro', start: 61, levelsPerDiv: 9 },         // 61-105 (5 divs * 9 = 45)
        { name: 'Veteran', start: 106, levelsPerDiv: 11 },   // 106-160 (5 divs * 11 = 55)
        { name: 'Master', start: 161, levelsPerDiv: 15 },    // 161-235 (5 divs * 15 = 75)
        { name: 'Grand Master', start: 236, levelsPerDiv: 25 }, // 236-360 (5 divs * 25 = 125)
        { name: 'Legendary', start: 361, levelsPerDiv: Infinity }
    ];

    // Determine Tier
    let currentTier = tiers[0];
    for (let i = 0; i < tiers.length; i++) {
        if (level >= tiers[i].start) {
            currentTier = tiers[i];
        } else {
            break;
        }
    }

    tier = currentTier.name;
    tierStart = currentTier.start;
    levelsPerDiv = currentTier.levelsPerDiv;

    let title = tier;
    let icon = '🔰'; // Default
    let nextRankLevel = 0;
    let progress = 0;

    if (tier === 'Legendary') {
        // Legendary I, II, III... based on every 10 levels? Or just 'Legendary'
        const legLevel = Math.floor((level - tierStart) / 10) + 1;
        title = `Legendary ${legLevel}`;
        icon = '👑';
        nextRankLevel = tierStart + (legLevel * 10);
        progress = ((level - (tierStart + (legLevel - 1) * 10)) / 10) * 100;
        division = legLevel;
    } else {
        // Divisions I to V
        const tierOffset = level - tierStart;
        const divIndex = Math.floor(tierOffset / levelsPerDiv) + 1; // 1 to 5
        division = divIndex;
        
        // Roman Numerals
        const roman = ["", "I", "II", "III", "IV", "V"];
        title = `${tier} ${roman[divIndex] || 'V'}`;

        // Next Rank
        const nextDivStart = tierStart + (divIndex * levelsPerDiv);
        nextRankLevel = nextDivStart;

        // Progress
        const currentDivStart = tierStart + ((divIndex - 1) * levelsPerDiv);
        const xpInDiv = level - currentDivStart; // Not exact XP, but Level progress?
        // Wait, 'progress' in dashboard is % to NEXT RANK.
        // User.xp is total XP.
        // Usually progress is (CurrentXP - PrevLevelXP) / (NextLevelXP - PrevLevelXP).
        // But here we might just map Level progress within the division?
        // Or leave it to Frontend to calculate XP progress?
        // Dashboard uses `rank.progress` for the BAR.
        // Let's us calculate % of levels completed in this division?
        // (level - currentDivStart) / levelsPerDiv * 100?
        progress = Math.round(((level - currentDivStart) / levelsPerDiv) * 100);
        
        // Icons
        if (tier === 'Rookie') icon = '🛡️';
        if (tier === 'Elite') icon = '⚔️';
        if (tier === 'Pro') icon = '🔮';
        if (tier === 'Veteran') icon = '🐉';
        if (tier === 'Master') icon = '💠';
        if (tier === 'Grand Master') icon = '🦁';
    }

    return {
        title,
        tier,
        division,
        icon,
        progress,
        nextRankLevel
    };
});

// Indexes for performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ level: -1 });
userSchema.index({ xp: -1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ lastLoginAt: -1 });

// Virtual fields
userSchema.virtual('fullProfile').get(function() {
    return {
        id: this._id,
        username: this.username,
        email: this.email,
        level: this.level,
        xp: this.xp,
        avatarUrl: this.avatarUrl,
        isAdmin: this.isAdmin,
        preferences: this.preferences,
        createdAt: this.createdAt
    };
});

// Instance methods
userSchema.methods.toJSON = function() {
    const user = this.toObject();
    delete user.passwordHash;
    delete user.emailVerificationToken;
    delete user.passwordResetToken;
    delete user.passwordResetExpires;
    return user;
};

userSchema.methods.updateLogin = async function() {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    
    if (this.streak.lastDate) {
        const last = new Date(this.streak.lastDate);
        const lastDate = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate()));
        
        const diffTime = Math.abs(today - lastDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        
        if (diffDays === 0) {
            // Already logged in today, do nothing
        } else if (diffDays === 1) {
            // Consecutive day
            this.streak.current += 1;
            if (this.streak.current > this.streak.longest) {
                this.streak.longest = this.streak.current;
            }
            this.streak.lastDate = now;
        } else {
            // Streak broken
            this.streak.current = 1;
            this.streak.lastDate = now;
        }
    } else {
        // First login ever or since streak added
        this.streak.current = 1;
        this.streak.longest = 1;
        this.streak.lastDate = now;
    }

    this.lastLoginAt = now;
    this.loginCount += 1;
    
    // Sync to UserProgress
    try {
        const UserProgress = mongoose.model('UserProgress');
        // Use updateOne to avoid fetching full doc if not needed, or findOneAndUpdate
        await UserProgress.updateOne(
            { userId: this._id },
            { 
                $set: { 
                    currentStreak: this.streak.current,
                    longestStreak: this.streak.longest,
                    lastActive: now
                }
            }
        );
    } catch (err) {
        console.error('Error syncing streak to UserProgress:', err);
    }

    return this.save();
};

userSchema.methods.addXP = async function(amount) {
    this.xp += amount;

    // Calculate level based on XP
    // Level formula: 100 XP * level * 1.1^(level-1)
    let newLevel = 1;
    let xpForNextLevel = 100;

    // More efficient level calculation or just robust limit check
    while (this.xp >= xpForNextLevel && newLevel < 5000) {
        newLevel++;
        xpForNextLevel = Math.floor(100 * newLevel * Math.pow(1.1, newLevel - 1));
    }

    let result = { levelUp: false };

    if (newLevel > this.level) {
        const previousLevel = this.level;
        this.level = newLevel;
        result = { levelUp: true, newLevel, previousLevel };
    }

    await this.save();
    return result;
};

// Static methods
userSchema.statics.findByEmail = function(email) {
    return this.findOne({ email: email.toLowerCase() });
};

userSchema.statics.findByUsername = function(username) {
    return this.findOne({ username: username });
};

userSchema.statics.findActive = function() {
    return this.find({ isActive: true });
};

userSchema.statics.getLeaderboard = function(limit = 10, skip = 0) {
    return this.find({ isActive: true })
        .sort({ xp: -1, level: -1, createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .select('username level xp avatarUrl createdAt');
};

userSchema.statics.findByLevelRange = function(minLevel, maxLevel) {
    return this.find({
        level: { $gte: minLevel, $lte: maxLevel },
        isActive: true
    }).sort({ level: -1, xp: -1 });
};

userSchema.methods.getRankInfo = function(globalRank = null) {
    const level = this.level;
    const xp = this.xp;
    
    // Level XP required for current level
    const getRequiredXP = (lvl) => Math.floor(100 * lvl * Math.pow(1.1, lvl - 1));
    const requiredXP = getRequiredXP(level);
    const xpProgress = Math.min((xp / requiredXP), 1); // 0 to 1 fraction of current level

    let rankData = {
        title: 'Rookie I',
        tier: 'Rookie',
        division: 1, 
        divisionName: 'I',
        icon: '🔰',
        nextRankLevel: 2,
        progress: 0
    };

    // Helper for Roman numerals
    const getRoman = (num) => {
        const romans = ['I', 'II', 'III', 'IV', 'V'];
        return romans[num - 1] || 'I';
    };

    // Rank Configuration (Custom Levels per Division)
    // Structure: Tier Name -> Levels per Division
    // Rookie: 5 levels/div (Total 25)
    // Elite: 7 levels/div (Total 35)
    // Pro: 9 levels/div (Total 45)
    // Veteran: 11 levels/div (Total 55)
    // Master: 15 levels/div (Total 75)
    // Grand Master: 25 levels/div (Total 125)
    
    const tiers = [
        { name: 'Rookie', icon: '🥉', perDiv: 5, start: 1 },           // 1 - 25
        { name: 'Elite', icon: '🥈', perDiv: 7, start: 26 },          // 26 - 60
        { name: 'Pro', icon: '⚔️', perDiv: 9, start: 61 },           // 61 - 105
        { name: 'Veteran', icon: '🎖️', perDiv: 11, start: 106 },       // 106 - 160
        { name: 'Master', icon: '🥇', perDiv: 15, start: 161 },        // 161 - 235
        { name: 'Grand Master', icon: '💎', perDiv: 25, start: 236 }   // 236 - 360
    ];

    // Find current tier
    let currentTier = null;
    let nextTierStart = 361; // Default to Legendary start

    for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const nextStart = (i < tiers.length - 1) ? tiers[i+1].start : 361;
        
        if (level >= t.start && level < nextStart) {
            currentTier = t;
            nextTierStart = nextStart;
            break;
        }
    }

    if (currentTier) {
        rankData.tier = currentTier.name;
        rankData.icon = currentTier.icon;
        
        // Calculate Division
        // relativeLevel is 0-based index within the tier
        const relativeLevel = level - currentTier.start;
        const divIndex = Math.floor(relativeLevel / currentTier.perDiv); 
        
        // Ensure divIndex is 0-4 (I-V)
        rankData.division = divIndex + 1;
        rankData.divisionName = getRoman(rankData.division);
        rankData.title = `${currentTier.name} ${rankData.divisionName}`;
        
        // Calculate the starting level of the current division
        const divStartLevel = currentTier.start + (divIndex * currentTier.perDiv);
        
        // Calculate next milestone (start of next division OR start of next Rank)
        // If currently in Div I, next is Div II. If in Div V, next is next Tier.
        // Actually nextRankLevel usually means "Level at which you RANK UP"
        // Here, you rank up (change division) when you pass the current division block.
        const divEndLevel = divStartLevel + currentTier.perDiv; 
        rankData.nextRankLevel = divEndLevel;

        // Progress Calculation
        // Progress depends on (Levels Completed within Div) + (XP Progress within current Level)
        // normalized over Total Levels in Division.
        const levelsCompletedInDiv = level - divStartLevel; // e.g., if div size 5, and we are at 3rd level of div, this is 2
        
        // Aggregate progress relative to the entire Division block
        rankData.progress = Math.floor( ((levelsCompletedInDiv + xpProgress) / currentTier.perDiv) * 100 );

    } else {
        // Legendary (361+)
        rankData.tier = 'Legendary';
        rankData.icon = '👑';
        rankData.division = 1;
        rankData.divisionName = '';
        rankData.title = 'Legendary';
        rankData.nextRankLevel = null; 
        rankData.progress = 100;

        if (globalRank) {
            if (globalRank <= 1000) {
                rankData.title = 'Legendary (Top 1000)';
                rankData.icon = '🔱';
            } else if (globalRank <= 5000) {
                rankData.title = 'Legendary (Top 5000)';
                rankData.icon = '⚜️';
            }
        }
    }

    return rankData;
};

// Middleware
userSchema.pre('save', function(next) {
    if (this.isModified('email')) {
        this.email = this.email.toLowerCase();
    }
    next();
});

userSchema.pre('remove', async function(next) {
    // Clean up related documents when user is removed
    try {
        await mongoose.model('UserProgress').deleteOne({ userId: this._id });
        await mongoose.model('UserSession').deleteMany({ userId: this._id });
        await mongoose.model('UserBadge').deleteMany({ userId: this._id });
        await mongoose.model('QuizAttempt').deleteMany({ userId: this._id });
        await mongoose.model('UserGameProgress').deleteMany({ userId: this._id });
    } catch (error) {
        console.error('Error cleaning up user data:', error);
    }
    next();
});

module.exports = mongoose.model('User', userSchema);
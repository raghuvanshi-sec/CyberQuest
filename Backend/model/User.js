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
        max: [100, 'Level cannot exceed 100']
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
                return !v || /^https?:\/\/.+/.test(v);
            },
            message: 'Avatar URL must be a valid HTTP or HTTPS URL'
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
        transform: function(doc, ret) {
            delete ret.passwordHash;
            delete ret.emailVerificationToken;
            delete ret.passwordResetToken;
            delete ret.passwordResetExpires;
            return ret;
        }
    },
    toObject: {
        transform: function(doc, ret) {
            delete ret.passwordHash;
            delete ret.emailVerificationToken;
            delete ret.passwordResetToken;
            delete ret.passwordResetExpires;
            return ret;
        }
    }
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

userSchema.methods.updateLogin = function() {
    this.lastLoginAt = new Date();
    this.loginCount += 1;
    return this.save();
};

userSchema.methods.addXP = async function(amount) {
    this.xp += amount;

    // Calculate level based on XP
    // Level formula: 100 XP * level * 1.1^(level-1)
    let newLevel = 1;
    let xpForNextLevel = 100;

    // More efficient level calculation or just robust limit check
    while (this.xp >= xpForNextLevel && newLevel < 100) {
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
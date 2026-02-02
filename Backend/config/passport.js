const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const User = require('../model/User');
require('dotenv').config();

// Serialize user for session (optional if we prioritize JWT, but good for scalability)
passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findById(id);
        done(null, user);
    } catch (err) {
        done(err, null);
    }
});

// Google Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "/api/auth/google/callback",
        scope: ['profile', 'email']
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            // Check if user exists
            let user = await User.findOne({ email: profile.emails[0].value });

            if (user) {
                return done(null, user);
            }

            // Create new user if not exists
            // Note: For OAuth users, we might set a random password or flag them
            user = new User({
                username: profile.displayName,
                email: profile.emails[0].value,
                password: 'OAUTH_USER_' + Date.now() + Math.random().toString(36).substring(7), // Random secure placeholder
                isVerified: true, // Google/Microsoft emails are Verified
                avatar: profile.photos ? profile.photos[0].value : ''
            });

            await user.save();
            done(null, user);
        } catch (err) {
            console.error('Google Auth Error:', err);
            done(err, null);
        }
    }));
}

// Microsoft Strategy
if (process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET) {
    passport.use(new MicrosoftStrategy({
        clientID: process.env.MICROSOFT_CLIENT_ID,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
        callbackURL: "/api/auth/microsoft/callback",
        scope: ['user.read']
    }, async (accessToken, refreshToken, profile, done) => {
        try {
            const email = profile.emails && profile.emails.length > 0 ? profile.emails[0].value : profile._json.mail || profile._json.userPrincipalName;
            
            let user = await User.findOne({ email: email });

            if (user) {
                return done(null, user);
            }

            user = new User({
                username: profile.displayName || 'Microsoft User',
                email: email,
                password: 'OAUTH_USER_' + Date.now() + Math.random().toString(36).substring(7),
                isVerified: true
            });

            await user.save();
            done(null, user);

        } catch (err) {
            console.error('Microsoft Auth Error:', err);
            done(err, null);
        }
    }));
}

module.exports = passport;

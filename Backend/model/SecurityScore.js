const mongoose = require('mongoose');

const securityScoreSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    score: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    checklistData: {
        type: Object, // Stores the JSON checklist
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Calculate stats static method
securityScoreSchema.statics.getUserStats = async function(userId) {
    const stats = await this.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(userId) } },
        { 
            $group: {
                _id: null,
                total_assessments: { $sum: 1 },
                average_score: { $avg: '$score' },
                best_score: { $max: '$score' },
                worst_score: { $min: '$score' },
                last_assessment: { $max: '$createdAt' }
            }
        }
    ]);
    return stats[0] || {};
};

module.exports = mongoose.model('SecurityScore', securityScoreSchema);

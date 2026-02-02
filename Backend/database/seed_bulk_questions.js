const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Quiz = require('../model/Quiz');
const dotenv = require('dotenv');

// Load env vars
dotenv.config({ path: path.join(__dirname, '../../.env') });

const importData = async () => {
    try {
        await mongoose.connect(process.env.DATABASE_URL);
        console.log('✅ Connected to MongoDB');

        const dataPath = path.join(__dirname, '../data/bulk_quizzes.json');
        
        if (!fs.existsSync(dataPath)) {
             console.error('❌ Data file not found:', dataPath);
             process.exit(1);
        }

        const quizzes = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

        console.log(`📦 Found ${quizzes.length} quizzes to import.`);

        let inserted = 0;
        let updated = 0;

        for (const quizData of quizzes) {
            // Upsert: Update if exists, Insert if new
            const result = await Quiz.findOneAndUpdate(
                { title: quizData.title }, // Find by title
                quizData,                  // Update data
                { upsert: true, new: true } // Create if not found
            );

            if (result.createdAt.getTime() === result.updatedAt.getTime()) {
                inserted++;
                // process.stdout.write('+'); 
            } else {
                updated++;
                // process.stdout.write('^');
            }
            process.stdout.write('.'); 
        }

        console.log(`\n🎉 Import completed!`);
        console.log(`✅ Processed: ${quizzes.length}`);
        console.log(`🆕 Inserted: ${inserted}`);
        console.log(`🔄 Updated: ${updated}`);
        
        process.exit();
    } catch (error) {
        console.error('❌ Error importing data:', error);
        process.exit(1);
    }
};

importData();

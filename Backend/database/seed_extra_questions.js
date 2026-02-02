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

        const dataPath = path.join(__dirname, '../data/generated_quizzes.json');
        const quizzes = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

        console.log(`📦 Found ${quizzes.length} quizzes to import.`);

        for (const quizData of quizzes) {
            // Check if quiz already exists
            const exists = await Quiz.findOne({ title: quizData.title });
            if (exists) {
                console.log(`⚠️  Quiz "${quizData.title}" already exists. Skipping.`);
                continue;
            }

            // Create new quiz
            await Quiz.create(quizData);
            console.log(`✅ Imported: "${quizData.title}" (${quizData.questions.length} questions)`);
        }

        console.log('🎉 Import completed successfully!');
        process.exit();
    } catch (error) {
        console.error('❌ Error importing data:', error);
        process.exit(1);
    }
};

importData();


require('dotenv').config();
const mongoose = require('mongoose');

async function createReviewIndex() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB connected');

        await mongoose.connection.collection('reviews').createIndex(
            { gig: 1, reviewer: 1 },
            {
                unique: true,
                partialFilterExpression: {
                    gig: { $type: 'objectId' },
                },
                name: 'gig_1_reviewer_1',
            }
        );

        console.log('Unique partial review index created successfully');
    } catch (error) {
        console.error('Index creation failed:', error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createReviewIndex();

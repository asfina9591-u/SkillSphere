
require('dotenv').config();
const mongoose = require('mongoose');
const Review = require('./models/Review');

async function inspectReviews() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const reviewerIds = [
            '6a5603a7038e69fdebd8fb5d',
            '6a5bca3f132a6462fc94e878',
        ];

        const reviews = await Review.find({
            reviewer: { $in: reviewerIds },
        })
            .select('_id gig reviewer reviewee rating comment createdAt')
            .lean();

        console.log(JSON.stringify(reviews, null, 2));
    } catch (error) {
        console.error(error.message);
    } finally {
        await mongoose.disconnect();
    }
}

inspectReviews();

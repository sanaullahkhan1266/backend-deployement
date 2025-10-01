const mongoose = require('mongoose');

const mongo_url = process.env.MONGODB_URI;
const local_mongo_url = 'mongodb://localhost:27017/enpaying';

console.log('Attempting to connect to MongoDB...');

// Try MongoDB Atlas first
mongoose.connect(mongo_url, {
    serverSelectionTimeoutMS: 5000,
})
.then(() => {
    console.log('✓ MongoDB Atlas Connected Successfully!');
})
.catch(async (err) => {
    console.error('✗ MongoDB Atlas Connection Failed:', err.message);
    
    if (err.message.includes('whitelist') || err.message.includes('Could not connect')) {
        console.log('→ Your IP might not be whitelisted in MongoDB Atlas');
        console.log('→ Trying local MongoDB as fallback...');
        
        // Try local MongoDB as fallback
        try {
            await mongoose.connect(local_mongo_url, {
                serverSelectionTimeoutMS: 5000,
            });
            console.log('✓ Connected to local MongoDB successfully!');
            console.log('→ Using local database at: mongodb://localhost:27017/enpaying');
        } catch (localErr) {
            console.error('✗ Local MongoDB also failed:', localErr.message);
            console.error('→ Please either:');
            console.error('  1. Add your IP to MongoDB Atlas whitelist at: https://cloud.mongodb.com');
            console.error('  2. Install and run MongoDB locally');
            console.error('→ The server will continue running but database operations will fail.');
            // Don't exit, let the server run
        }
    } else {
        console.error('→ Unexpected database error:', err.message);
        // Don't exit, let the server run
    }
});

// Export the connection for use in other files
module.exports = mongoose.connection;

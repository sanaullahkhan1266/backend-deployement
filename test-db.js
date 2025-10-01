const mongoose = require('mongoose');
require('dotenv').config();

const mongo_url = process.env.MONGODB_URI;

console.log('Testing MongoDB connection...');
console.log('MongoDB URI:', mongo_url);

mongoose.connect(mongo_url, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 5000
})
.then(() => {
    console.log('✓ MongoDB Connected Successfully!');
    process.exit(0);
})
.catch((err) => {
    console.error('✗ MongoDB Connection Failed!');
    console.error('Error:', err.message);
    
    if (err.message.includes('ENOTFOUND')) {
        console.error('→ DNS resolution failed. Check your internet connection.');
    } else if (err.message.includes('ETIMEDOUT')) {
        console.error('→ Connection timed out. MongoDB Atlas might be unreachable.');
    } else if (err.message.includes('authentication failed')) {
        console.error('→ Invalid credentials. Check username/password in connection string.');
    } else if (err.message.includes('whitelist')) {
        console.error('→ IP not whitelisted in MongoDB Atlas. Add your IP to the whitelist.');
    }
    
    process.exit(1);
});

// Timeout after 10 seconds
setTimeout(() => {
    console.error('✗ Connection attempt timed out after 10 seconds');
    process.exit(1);
}, 10000);
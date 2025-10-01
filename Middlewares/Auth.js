const jwt = require('jsonwebtoken');

const ensureAuthenticated = (req, res, next) => {
    const auth = req.headers['authorization'];
    if (!auth) {
        return res.status(403)
            .json({ message: 'Unauthorized, JWT token is required' });
    }
    try {
        const decoded = jwt.verify(auth, process.env.JWT_SECRET);
        req.user = decoded;
        req.userId = decoded._id || decoded.userId; // Set userId for controller access
        next();
    } catch (err) {
        return res.status(403)
            .json({ message: 'Unauthorized, Invalid JWT token or expired' });
    }
}

module.exports = ensureAuthenticated;
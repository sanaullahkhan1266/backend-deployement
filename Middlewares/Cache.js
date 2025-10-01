const cache = require('memory-cache');

// Cache middleware factory
const cacheMiddleware = (duration = 60) => {
    return (req, res, next) => {
        // Only cache GET requests
        if (req.method !== 'GET') {
            return next();
        }

        // Create cache key based on URL and query parameters
        const key = '__express__' + req.originalUrl || req.url;
        const cachedData = cache.get(key);

        if (cachedData) {
            // Return cached response
            res.setHeader('X-Cache', 'HIT');
            res.setHeader('X-Cache-TTL', duration);
            return res.json(cachedData);
        } else {
            // Store original send method
            res.sendResponse = res.json;
            
            // Override json method to cache the response
            res.json = (body) => {
                // Only cache successful responses
                if (res.statusCode === 200 && body.success) {
                    cache.put(key, body, duration * 1000);
                }
                res.setHeader('X-Cache', 'MISS');
                res.sendResponse(body);
            };
            
            next();
        }
    };
};

// Clear cache for specific pattern
const clearCache = (pattern) => {
    const keys = cache.keys();
    keys.forEach(key => {
        if (!pattern || key.includes(pattern)) {
            cache.del(key);
        }
    });
};

// Clear all cache
const clearAllCache = () => {
    cache.clear();
};

// Get cache stats
const getCacheStats = () => {
    const keys = cache.keys();
    const size = cache.size();
    const memsize = cache.memsize();
    
    return {
        keys: keys.length,
        size: size,
        memorySize: memsize,
        entries: keys.map(key => ({
            key: key,
            ttl: cache.getTtl(key)
        }))
    };
};

module.exports = {
    cacheMiddleware,
    clearCache,
    clearAllCache,
    getCacheStats
};
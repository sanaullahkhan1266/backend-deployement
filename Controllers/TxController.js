// Transaction history proxy/controller
// Aggregates token transfer history from testnet scanners for provided addresses

const buildUrl = (base, addr, apikey) => (
    `${base}?module=account&action=tokentx&address=${encodeURIComponent(addr)}` +
    `&startblock=0&endblock=99999999&page=1&offset=100&sort=desc&apikey=${apikey || ''}`
);

const fetchJson = async (url) => {
    try {
        const res = await fetch(url);
        return await res.json();
    } catch (e) {
        return { result: [] };
    }
};

// GET /tx/history?eth=0x...&bnb=0x...&arb=0x...&poly=0x...
const history = async (req, res) => {
    try {
        const { eth, bnb, arb, poly } = req.query;

        const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY || '';
        const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY || '';
        const ARBISCAN_API_KEY = process.env.ARBISCAN_API_KEY || '';
        const POLYGONSCAN_API_KEY = process.env.POLYGONSCAN_API_KEY || '';

        const requests = [];
        if (eth) {
            requests.push(
                fetchJson(buildUrl('https://api-sepolia.etherscan.io/api', eth, ETHERSCAN_API_KEY))
                    .then(r => ({ net: 'ETH', addr: eth, data: r }))
            );
        }
        if (bnb) {
            requests.push(
                fetchJson(buildUrl('https://api-testnet.bscscan.com/api', bnb, BSCSCAN_API_KEY))
                    .then(r => ({ net: 'BNB', addr: bnb, data: r }))
            );
        }
        if (arb) {
            requests.push(
                fetchJson(buildUrl('https://api-sepolia.arbiscan.io/api', arb, ARBISCAN_API_KEY))
                    .then(r => ({ net: 'ARB', addr: arb, data: r }))
            );
        }
        if (poly) {
            requests.push(
                fetchJson(buildUrl('https://api-amoy.polygonscan.com/api', poly, POLYGONSCAN_API_KEY))
                    .then(r => ({ net: 'POLY', addr: poly, data: r }))
            );
        }

        const responses = await Promise.all(requests.map(p => p.catch(() => null)));
        const items = [];
        for (const resItem of responses) {
            if (!resItem || !resItem.data || !Array.isArray(resItem.data.result)) continue;
            const ownAddr = String(resItem.addr || '').toLowerCase();
            for (const tx of resItem.data.result) {
                const tokenSymbol = tx.tokenSymbol || '';
                const tokenDecimal = tx.tokenDecimal || '6';
                const direction = (tx.from || '').toLowerCase() === ownAddr ? 'Send' : 'Receive';
                items.push({
                    net: resItem.net,
                    token: tokenSymbol,
                    tokenDecimal,
                    value: tx.value,
                    timeStamp: tx.timeStamp,
                    hash: tx.hash,
                    from: tx.from,
                    to: tx.to,
                    direction
                });
            }
        }

        // sort desc by time
        items.sort((a, b) => parseInt(b.timeStamp || '0', 10) - parseInt(a.timeStamp || '0', 10));
        res.json({ success: true, items });
    } catch (e) {
        res.status(500).json({ success: false, message: 'Failed to load transactions' });
    }
};

module.exports = { history };



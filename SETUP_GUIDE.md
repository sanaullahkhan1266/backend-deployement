# EnPaying Backend Setup Guide

## Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas account)
- npm or yarn package manager

## Quick Start

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` and update the following required variables:

#### Essential Configuration
- `MONGODB_URI`: Your MongoDB connection string
- `JWT_SECRET`: A secure random string for JWT tokens

#### Payment Gateway Setup

**For Virtual Cards (Choose one):**

**Option A: Marqeta (Recommended)**
1. Sign up for Marqeta sandbox: https://www.marqeta.com/contact/developer-sandbox
2. Once approved, login to sandbox dashboard
3. Get your credentials from the dashboard
4. Update in `.env`:
   - `MARQETA_APP_TOKEN`: Your application token
   - `MARQETA_ACCESS_TOKEN`: Your master access token

**Option B: Galileo**
1. Apply for Galileo sandbox access: https://www.galileo-ft.com/platform/
2. After approval, get your API credentials
3. Uncomment and update Galileo variables in `.env`

**For Crypto Payments:**
1. Sign up at Coinbase Commerce: https://commerce.coinbase.com/
2. Navigate to Settings > API keys
3. Create new API key and webhook secret
4. Update in `.env`:
   - `COINBASE_COMMERCE_API_KEY`: Your API key
   - `COINBASE_WEBHOOK_SECRET`: Your webhook secret

### 3. Start the Server

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## API Endpoints

### Authentication
- `POST /auth/signup` - User registration
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout

### Virtual Cards
- `POST /card/create` - Create new virtual card
- `GET /card/list` - Get user's cards
- `GET /card/:cardId` - Get specific card details
- `POST /card/:cardId/freeze` - Freeze/unfreeze card
- `POST /card/:cardId/fund` - Add funds to card
- `DELETE /card/:cardId` - Terminate card

### Payments
- `POST /payment/charge` - Create payment charge
- `GET /payment/charges` - List charges
- `POST /payment/checkout` - Create checkout session

### Transactions
- `GET /tx/history` - Get transaction history

### Price Data
- `GET /price/crypto` - Get cryptocurrency prices

## Testing APIs

### Using Postman
1. Import the Postman collection (if available)
2. Set environment variable for `token` after login
3. Test endpoints with proper authentication

### Using cURL

Login example:
```bash
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

Create card example:
```bash
curl -X POST http://localhost:8080/card/create \
  -H "Content-Type: application/json" \
  -H "authorization: YOUR_JWT_TOKEN" \
  -d '{"nickname":"Shopping Card","color":"#3B82F6","fundingAmount":100}'
```

## Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running (if local)
- Check MongoDB URI format: `mongodb+srv://username:password@cluster.mongodb.net/dbname`
- Whitelist your IP in MongoDB Atlas if using cloud

### Payment Gateway Issues
- Verify API keys are correct
- Check if you're using sandbox/test endpoints
- Ensure webhook URLs are properly configured

### CORS Issues
- Update `FRONTEND_URL` in `.env` to match your frontend URL
- Check CORS middleware configuration in `index.js`

## Security Notes

1. **Never commit `.env` file** - It's already in `.gitignore`
2. **Use strong JWT secret** - Generate with: `openssl rand -base64 32`
3. **Enable HTTPS in production** - Configure SSL certificates
4. **Implement rate limiting** - Uncomment rate limit configuration in production
5. **Add 2FA** - Implement two-factor authentication for production

## Next Steps

1. **Set up payment gateways** with real sandbox credentials
2. **Implement 2FA** for enhanced security
3. **Add monitoring** (e.g., New Relic, DataDog)
4. **Set up CI/CD** pipeline
5. **Configure production deployment** (e.g., AWS, Heroku, Vercel)

## Support

For issues or questions:
- Check existing issues in the repository
- Contact the development team
- Review API documentation
# CyberQuest

> A modern, interactive cybersecurity learning platform with gamification

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7+-green.svg)](https://www.mongodb.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## � About

CyberQuest is a comprehensive, gamified cybersecurity learning platform designed to make digital security education engaging and effective. It combines interactive quizzes, real-world scenario-based games, and practical security tools into a cohesive experience. Users can track their progress through a dashboard, earn badges for achievements, and compete on leaderboards, making the journey of mastering cybersecurity skills fun and rewarding.

## �🚀 Features

- **User Authentication**: Secure login with MongoDB and JWT
- **Email Registration**: Sign up with email verification
- **OAuth Support**: Login with Google/Microsoft (configurable)
- **Interactive Quizzes**: Test your cybersecurity knowledge
- **Gamification**: Earn badges and XP as you learn
- **Leaderboard**: Compete with other learners
- **Security Tools**: Password checker, hash generator, and more
- **Responsive Design**: Works on desktop and mobile

## 📸 Screenshots

- Modern cybersecurity-themed UI
- Interactive learning experience
- Real-time progress tracking

## 🛠️ Tech Stack

**Backend:**

- Node.js with Express
- MongoDB with Mongoose
- JWT authentication
- Passport.js (OAuth)
- Nodemailer (email service)

**Frontend:**

- HTML5, CSS3, JavaScript
- Responsive design
- Matrix-style animations

## 📋 Prerequisites

- Node.js v18 or higher
- MongoDB (local or Atlas)
- npm or yarn

git clone <https://github.com/raghuvanshi-sec/cyberquest.git>
cd cyberquest

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env

DATABASE_URL=mongodb://localhost:27017/cyberquest
JWT_SECRET=your-secret-key-here
PORT=3000

CyberQuest/
├── Backend/
│   ├── config/          # Configuration files
│   ├── database/        # Database setup & seeds
│   ├── middleware/      # Auth & validation
│   ├── model/          # Mongoose models
│   ├── routes/         # API endpoints
│   ├── utils/          # Helper functions
│   └── server.js       # Express server
├── frontend/
│   ├── css/            # Stylesheets
│   ├── js/             # JavaScript files
│   └── public/         # HTML pages
├── .env.example        # Environment template
├── package.json
└── README.md
```

## 🔧 Available Scripts

```bash
npm start       # Start production server
npm run dev     # Start development server with nodemon
npm run setup   # Initialize database with seed data
```

## 🌐 Deployment

### Deploy to Render.com (Free)

1. Push to GitHub
2. Go to [render.com](https://render.com)
3. Create new Web Service
4. Connect GitHub repository
5. Deploy

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment guides.

## 🔐 Environment Variables

| Variable | Description | Required |
| -------- | ----------- | -------- |
| `DATABASE_URL` | MongoDB connection string | Yes |
| `JWT_SECRET` | Secret for JWT tokens | Yes |
| `PORT` | Server port (default: 3000) | No |
| `EMAIL_USER` | SMTP email for verification | No |
| `EMAIL_PASSWORD` | SMTP password | No |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | No |
| `MICROSOFT_CLIENT_ID` | Microsoft OAuth client ID | No |

## 📚 API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/verify-email/:token` - Email verification

### Quizzes

- `GET /api/quizzes` - Get all quizzes
- `GET /api/quizzes/:id` - Get quiz by ID
- `POST /api/quizzes/:id/submit` - Submit quiz answers

### Games

- `GET /api/games` - Get all games
- `POST /api/games/:id/score` - Submit game score

### User

- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile

## 🧪 Testing

```bash
# Test database connection
npm run setup

# Check API health
curl http://localhost:3000/api/health

# Test registration
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"test@test.com","password":"Test@123","confirmPassword":"Test@123"}'
```

## 🐛 Troubleshooting

**Server won't start:**

- Check MongoDB is running
-
- Check MongoDB connection string in .env
- Verify .env configuration
- Check port 3000 is available

**Database connection fails:**

- Verify DATABASE_URL in .env
-
- Ensure MongoDB is accessible
- Check firewall settings

**OAuth not working:**

- Add OAuth credentials to .env
- Verify callback URLs match

## 🤝 Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Open pull request

## 📝 License

MIT License - see LICENSE file

## 👨‍💻 Author

Satyam Raghuvanshi

- GitHub: [@raghuvanshi-sec](https://github.com/raghuvanshi-sec)
- LinkedIn: [@satyam-0x](https://www.linkedin.com/in/satyam-0x/)
- Email: <satyamraghuvanshi220ct@gmail.com>

## 🙏 Acknowledgments

- Cybersecurity resources from OWASP
- UI inspiration from modern security platforms
- Icons from various open-source projects

## 📞 Support

For questions or issues:

- Open an issue on GitHub
- Email: <support@cyberquest.com>
- Documentation: [docs.cyberquest.com](https://docs.cyberquest.com)

---

**⭐ Star this repo if you find it helpful!**

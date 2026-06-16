require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const chatRoutes = require('./routes/chat');
const profileRoutes = require('./routes/profile');
const resumeTailorRoutes = require('./routes/resumeTailor');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

// Ensure data directory exists
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize profile.json if it doesn't exist
const profilePath = path.join(dataDir, 'profile.json');
if (!fs.existsSync(profilePath)) {
  const defaultProfile = {
    name: '',
    title: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    github: '',
    portfolio: '',
    summary: '',
    education: [],
    skills: {
      technical: [],
      soft: [],
      languages: [],
      tools: []
    },
    experience: [],
    projects: {
      major: [],
      minor: [],
      github: []
    },
    research: [],
    certifications: [],
    achievements: [],
    coursework: []
  };
  fs.writeFileSync(profilePath, JSON.stringify(defaultProfile, null, 2));
}

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));

// Routes
app.use('/api/chat', chatRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/resume-tailor', resumeTailorRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    groqConfigured: !!process.env.GROQ_API_KEY
  });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`\n🚀 Career AI Backend running on http://localhost:${PORT}`);
  console.log(`📋 API Health: http://localhost:${PORT}/api/health`);
  console.log(`✂️  Resume Tailor: http://localhost:${PORT}/api/resume-tailor`);
  if (!process.env.GROQ_API_KEY) {
    console.warn('\n⚠️  WARNING: GROQ_API_KEY not set in .env file!');
    console.warn('   Get your free key at https://console.groq.com\n');
  } else {
    console.log('✅ Groq API key detected\n');
  }
});

module.exports = app;

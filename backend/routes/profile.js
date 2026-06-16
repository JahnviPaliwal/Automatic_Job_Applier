const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const profilePath = path.join(__dirname, '../data/profile.json');

// GET /api/profile - Get full profile
router.get('/', (req, res) => {
  try {
    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    res.json({ success: true, profile });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to read profile' });
  }
});

// PUT /api/profile - Save full profile
router.put('/', (req, res) => {
  try {
    const profile = req.body;
    if (!profile || typeof profile !== 'object') {
      return res.status(400).json({ success: false, error: 'Invalid profile data' });
    }
    fs.writeFileSync(profilePath, JSON.stringify(profile, null, 2));
    res.json({ success: true, message: 'Profile saved successfully', profile });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to save profile' });
  }
});

// PATCH /api/profile - Update specific section
router.patch('/:section', (req, res) => {
  try {
    const { section } = req.params;
    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    profile[section] = req.body;
    fs.writeFileSync(profilePath, JSON.stringify(profile, null, 2));
    res.json({ success: true, message: `Section '${section}' updated`, profile });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update profile section' });
  }
});

module.exports = router;

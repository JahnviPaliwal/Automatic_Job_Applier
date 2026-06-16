const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const Groq = require('groq-sdk');

const profilePath = path.join(__dirname, '../data/profile.json');

// Reuse the buildProfileContext function from chat.js (duplicated to keep modules self-contained)
function buildProfileContext(profile) {
  const lines = [];
  if (profile.name) lines.push(`Name: ${profile.name}`);
  if (profile.title) lines.push(`Title/Role: ${profile.title}`);
  if (profile.summary) lines.push(`\nSummary: ${profile.summary}`);

  if (profile.education && profile.education.length > 0) {
    lines.push('\nEDUCATION:');
    profile.education.forEach(edu => {
      lines.push(`- ${edu.degree} in ${edu.field} from ${edu.institution} (${edu.year})${edu.gpa ? ` — GPA: ${edu.gpa}` : ''}`);
    });
  }

  if (profile.skills) {
    lines.push('\nSKILLS:');
    if (profile.skills.technical && profile.skills.technical.length > 0)
      lines.push(`Technical: ${profile.skills.technical.join(', ')}`);
    if (profile.skills.languages && profile.skills.languages.length > 0)
      lines.push(`Programming Languages: ${profile.skills.languages.join(', ')}`);
    if (profile.skills.tools && profile.skills.tools.length > 0)
      lines.push(`Tools & Frameworks: ${profile.skills.tools.join(', ')}`);
    if (profile.skills.soft && profile.skills.soft.length > 0)
      lines.push(`Soft Skills: ${profile.skills.soft.join(', ')}`);
  }

  if (profile.experience && profile.experience.length > 0) {
    lines.push('\nEXPERIENCE:');
    profile.experience.forEach(exp => {
      lines.push(`- ${exp.role} at ${exp.company} (${exp.duration})`);
      if (exp.description) lines.push(`  ${exp.description}`);
      if (exp.achievements && exp.achievements.length > 0)
        exp.achievements.forEach(a => lines.push(`  • ${a}`));
    });
  }

  if (profile.projects) {
    if (profile.projects.major && profile.projects.major.length > 0) {
      lines.push('\nMAJOR PROJECTS:');
      profile.projects.major.forEach(p => {
        lines.push(`- ${p.name}: ${p.description}`);
        if (p.tech) lines.push(`  Tech: ${p.tech}`);
        if (p.impact) lines.push(`  Impact: ${p.impact}`);
      });
    }
    if (profile.projects.minor && profile.projects.minor.length > 0) {
      lines.push('\nMINOR PROJECTS:');
      profile.projects.minor.forEach(p => {
        lines.push(`- ${p.name}: ${p.description}${p.tech ? ` (${p.tech})` : ''}`);
      });
    }
  }

  if (profile.certifications && profile.certifications.length > 0) {
    lines.push('\nCERTIFICATIONS:');
    profile.certifications.forEach(c => {
      lines.push(`- ${c.name} by ${c.issuer} (${c.year})`);
    });
  }

  if (profile.achievements && profile.achievements.length > 0) {
    lines.push('\nACHIEVEMENTS:');
    profile.achievements.forEach(a => lines.push(`- ${a}`));
  }

  return lines.join('\n');
}

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY not configured. Please add it to your backend/.env file.');
  }
  return new Groq({ apiKey: process.env.GROQ_API_KEY });
}

// POST /api/resume-tailor/analyze
// Extracts skills from JD + resume and compares them
router.post('/analyze', async (req, res) => {
  try {
    const { jobDescription } = req.body;

    if (!jobDescription || typeof jobDescription !== 'string' || jobDescription.trim().length < 20) {
      return res.status(400).json({ success: false, error: 'A valid job description is required.' });
    }

    let profile = {};
    try {
      profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    } catch (e) {
      console.warn('Could not read profile:', e.message);
    }

    const profileContext = buildProfileContext(profile);
    const groq = getGroqClient();

    const prompt = `You are an expert ATS resume analyst and recruiter.

=== CANDIDATE PROFILE / RESUME ===
${profileContext || 'No profile data available.'}
=== END PROFILE ===

=== JOB DESCRIPTION ===
${jobDescription}
=== END JOB DESCRIPTION ===

Analyze the job description and the candidate's resume carefully.

Respond ONLY with a valid JSON object in exactly this structure (no extra text, no markdown fences):
{
  "jobTitle": "inferred job title from JD",
  "jobCompany": "company name if mentioned, else null",
  "matchedSkills": ["skill1", "skill2"],
  "missingSkills": ["skill3", "skill4"],
  "optionalSkills": ["skill5", "skill6"],
  "atsKeywords": ["keyword1", "keyword2"],
  "matchScore": 72,
  "summary": "2-3 sentence summary of fit"
}

Rules:
- matchedSkills: skills the JD requires that the candidate clearly has
- missingSkills: skills the JD requires that are NOT in the resume (keep to max 10 most important)
- optionalSkills: nice-to-have / bonus skills mentioned in JD
- atsKeywords: exact phrases/keywords from JD important for ATS passing
- matchScore: integer 0-100 reflecting overall match
- summary: honest assessment of the candidate's fit for the role`;

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 1024,
    });

    const raw = completion.choices[0]?.message?.content || '{}';

    // Safely parse JSON
    let analysis;
    try {
      // Strip potential markdown fences
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysis = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr, '\nRaw:', raw);
      return res.status(500).json({ success: false, error: 'Failed to parse AI analysis. Please try again.' });
    }

    res.json({ success: true, analysis });

  } catch (err) {
    console.error('Resume tailor analyze error:', err);
    if (err.status === 401) return res.status(401).json({ success: false, error: 'Invalid Groq API key.' });
    if (err.status === 429) return res.status(429).json({ success: false, error: 'Rate limit reached. Please wait and try again.' });
    res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
});

// POST /api/resume-tailor/generate
// Generates tailored resume + suggestions based on confirmed skills
router.post('/generate', async (req, res) => {
  try {
    const { jobDescription, confirmedSkills, analysis } = req.body;

    if (!jobDescription || !confirmedSkills || !Array.isArray(confirmedSkills)) {
      return res.status(400).json({ success: false, error: 'jobDescription and confirmedSkills array are required.' });
    }

    let profile = {};
    try {
      profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    } catch (e) {
      console.warn('Could not read profile:', e.message);
    }

    const profileContext = buildProfileContext(profile);
    const groq = getGroqClient();

    const atsKeywords = (analysis && analysis.atsKeywords) ? analysis.atsKeywords.join(', ') : '';

    const prompt = `You are an expert resume writer and ATS optimization specialist.

=== CANDIDATE PROFILE / RESUME ===
${profileContext || 'No profile data available.'}
=== END PROFILE ===

=== JOB DESCRIPTION ===
${jobDescription}
=== END JOB DESCRIPTION ===

=== SKILLS THE CANDIDATE CONFIRMED THEY HAVE ===
${confirmedSkills.length > 0 ? confirmedSkills.join(', ') : 'None additionally confirmed.'}
=== END CONFIRMED SKILLS ===

=== IMPORTANT ATS KEYWORDS TO INCORPORATE ===
${atsKeywords || 'Infer from the job description.'}
=== END ATS KEYWORDS ===

Your task: Generate three resume outputs and improvement suggestions.

CRITICAL RULES:
- DO NOT invent new jobs, companies, or experiences not in the profile
- DO NOT fabricate metrics or achievements not mentioned
- DO rewrite bullet points to highlight relevant skills and use ATS keywords naturally
- DO align language and terminology with the job description
- DO keep the structure: Summary, Experience, Projects, Education, Skills

Respond ONLY with valid JSON (no markdown fences) in exactly this structure:
{
  "atsOptimized": "Full ATS-optimized resume as plain text with clear section headers. Use • for bullets. Incorporate ATS keywords naturally. Focus on matching JD requirements.",
  "humanReadable": "Polished, professional resume formatted for human readers. Well-structured, easy to scan, compelling narrative.",
  "bulletOnly": "Just the experience and project bullet points rewritten for this role, organized by section.",
  "suggestions": [
    "Specific actionable suggestion 1",
    "Specific actionable suggestion 2",
    "Specific actionable suggestion 3",
    "Specific actionable suggestion 4",
    "Specific actionable suggestion 5"
  ]
}`;

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.5,
      max_tokens: 4096,
    });

    const raw = completion.choices[0]?.message?.content || '{}';

    let result;
    try {
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr, '\nRaw:', raw.slice(0, 500));
      return res.status(500).json({ success: false, error: 'Failed to parse AI output. Please try again.' });
    }

    res.json({ success: true, result });

  } catch (err) {
    console.error('Resume tailor generate error:', err);
    if (err.status === 401) return res.status(401).json({ success: false, error: 'Invalid Groq API key.' });
    if (err.status === 429) return res.status(429).json({ success: false, error: 'Rate limit reached. Please wait and try again.' });
    res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
});

module.exports = router;

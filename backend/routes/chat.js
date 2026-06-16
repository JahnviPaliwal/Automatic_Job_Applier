const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const Groq = require('groq-sdk');

const profilePath = path.join(__dirname, '../data/profile.json');

// Build a rich text summary of the profile for injection into prompts
function buildProfileContext(profile) {
  const lines = [];

  if (profile.name) lines.push(`Name: ${profile.name}`);
  if (profile.title) lines.push(`Title/Role: ${profile.title}`);
  if (profile.email) lines.push(`Email: ${profile.email}`);
  if (profile.location) lines.push(`Location: ${profile.location}`);
  if (profile.linkedin) lines.push(`LinkedIn: ${profile.linkedin}`);
  if (profile.github) lines.push(`GitHub: ${profile.github}`);
  if (profile.portfolio) lines.push(`Portfolio: ${profile.portfolio}`);
  if (profile.summary) lines.push(`\nSummary: ${profile.summary}`);

  if (profile.education && profile.education.length > 0) {
    lines.push('\nEDUCATION:');
    profile.education.forEach(edu => {
      lines.push(`- ${edu.degree} in ${edu.field} from ${edu.institution} (${edu.year})${edu.gpa ? ` — GPA: ${edu.gpa}` : ''}${edu.honors ? ` | Honors: ${edu.honors}` : ''}`);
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
        if (p.link) lines.push(`  Link: ${p.link}`);
      });
    }
    if (profile.projects.minor && profile.projects.minor.length > 0) {
      lines.push('\nMINOR PROJECTS:');
      profile.projects.minor.forEach(p => {
        lines.push(`- ${p.name}: ${p.description}${p.tech ? ` (${p.tech})` : ''}`);
      });
    }
    if (profile.projects.github && profile.projects.github.length > 0) {
      lines.push('\nGITHUB REPOS:');
      profile.projects.github.forEach(r => {
        lines.push(`- ${r.name}: ${r.description} — ${r.url}`);
      });
    }
  }

  if (profile.research && profile.research.length > 0) {
    lines.push('\nRESEARCH:');
    profile.research.forEach(r => {
      lines.push(`- ${r.title} (${r.year}) — ${r.description}`);
      if (r.publication) lines.push(`  Published in: ${r.publication}`);
    });
  }

  if (profile.certifications && profile.certifications.length > 0) {
    lines.push('\nCERTIFICATIONS:');
    profile.certifications.forEach(c => {
      lines.push(`- ${c.name} by ${c.issuer} (${c.year})`);
    });
  }

  if (profile.achievements && profile.achievements.length > 0) {
    lines.push('\nACHIEVEMENTS & AWARDS:');
    profile.achievements.forEach(a => lines.push(`- ${a}`));
  }

  if (profile.coursework && profile.coursework.length > 0) {
    lines.push('\nRELEVANT COURSEWORK:');
    lines.push(profile.coursework.join(', '));
  }

  return lines.join('\n');
}

// Build system prompt based on mode
function buildSystemPrompt(mode, profileContext) {
  const base = `You are a highly skilled personal AI career assistant for the following person.
You have FULL ACCESS to their personal profile and career history below.
CRITICAL RULES:
- ALWAYS use the profile data provided. Never make up or hallucinate any personal details.
- If a detail isn't in the profile, say "this information isn't in your profile" rather than guessing.
- Be specific, personalized, and professional. Never give generic advice.
- Reference exact skills, projects, and experiences from the profile in your answers.

=== PERSONAL PROFILE ===
${profileContext || 'No profile data found. Ask the user to fill in their profile first.'}
=== END PROFILE ===`;

  const modes = {
    general: `${base}

You are a friendly, knowledgeable career assistant. Help the user with career questions, advice, and information. Always keep their profile in mind.`,

    job_application: `${base}

You are in JOB APPLICATION HELPER MODE.
Your job: Help the user answer job application questions and craft winning responses.
Instructions:
1. When given a job description or application question, analyze the role requirements carefully.
2. Match requirements to the user's specific skills, projects, and experiences from their profile.
3. Generate highly specific, tailored answers — NO generic filler.
4. If you need more info (company name, role type, specific question), ask ONE clarifying question at a time.
5. Outputs should be ready to paste into job applications.
6. Highlight quantifiable achievements where available in the profile.`,

    cold_email: `${base}

You are in COLD EMAIL GENERATOR MODE.
Your job: Write a professional, personalized cold outreach email.
When given a job description or company info, write an email that includes:
1. A compelling subject line
2. Personalized opening (reference something specific about the company/role)
3. Brief, powerful introduction of who the user is
4. 2-3 specific skills/projects from their profile that match the role
5. Why they're excited about this specific company
6. Clear, polite call-to-action
7. Professional closing

Keep the email concise (under 200 words body), authentic, and specific. Avoid corporate buzzwords.
Format: Output the subject line first, then the email body.`,

    referral: `${base}

You are in REFERRAL MESSAGE GENERATOR MODE.
Your job: Write a professional referral request message.
When given a company name and role, write a message that includes:
1. Warm, personalized opening
2. Brief background (education, current status)
3. 2-3 specific skills that match the role
4. 1-2 most relevant projects or achievements
5. Why this specific company/role excites them
6. A clear, direct referral request
7. Appreciation and easy out for the contact

Write in a natural, human tone — not stiff or overly formal. Should feel like it was written by a real person reaching out to a contact.
Keep it under 150 words.`
  };

  return modes[mode] || modes.general;
}

// POST /api/chat
router.post('/', async (req, res) => {
  try {
    const { message, mode = 'general', history = [] } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'GROQ_API_KEY not configured. Please add it to your backend/.env file. Get a free key at https://console.groq.com'
      });
    }

    // Load profile
    let profile = {};
    try {
      profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    } catch (e) {
      console.warn('Could not read profile:', e.message);
    }

    const profileContext = buildProfileContext(profile);
    const systemPrompt = buildSystemPrompt(mode, profileContext);

    // Build message history
    // For mode-switched conversations, history is already cleared by the frontend
    const messages = [
      ...history.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      { role: 'user', content: message }
    ];

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      temperature: 0.7,
      max_tokens: 2048,
      top_p: 1,
      stream: false
    });

    const reply = completion.choices[0]?.message?.content || 'No response generated.';

    res.json({
      success: true,
      reply,
      mode,
      usage: completion.usage
    });

  } catch (err) {
    console.error('Chat error:', err);

    if (err.status === 401) {
      return res.status(401).json({ success: false, error: 'Invalid Groq API key. Check your backend/.env file.' });
    }
    if (err.status === 429) {
      return res.status(429).json({ success: false, error: 'Rate limit reached. Please wait a moment and try again.' });
    }

    res.status(500).json({ success: false, error: err.message || 'Internal server error' });
  }
});

module.exports = router;

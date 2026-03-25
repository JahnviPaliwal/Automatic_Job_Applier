MATCH_PROMPT = """
Analyze candidate vs job.

Resume:
{resume}

Job Description:
{jd}

Company Info:
{company_info}

Return:
- Match Score
- Strengths
- Gaps
- Suggestions
"""

COLD_EMAIL_PROMPT = """
Write a cold email(of Mid-length).

Resume:
{resume}

Company:
{company}

Role:
{role}

JD:
{jd}
"""

LINKEDIN_PROMPT = """
Write a LinkedIn connection message under 200 characters.

Company:
{company}

Role:
{role}

Resume:
{resume}
"""


APPLICATION_PROMPT = """
Write a formal job application email (of Mid-length).

Resume:
{resume}

Company:
{company}

Role:
{role}

JD:
{jd}
"""
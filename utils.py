from pypdf import PdfReader
import requests
from bs4 import BeautifulSoup

# 📄 Extract resume text
def load_resume(pdf_file):
    reader = PdfReader(pdf_file)
    text = ""
    for page in reader.pages:
        text += page.extract_text() or ""
    return text


# 🌐 Scrape company website
def scrape_website(url):
    try:
        response = requests.get(url, timeout=10)
        soup = BeautifulSoup(response.text, "html.parser")

        # remove scripts
        for tag in soup(["script", "style"]):
            tag.decompose()

        text = soup.get_text(separator=" ")
        return text[:5000]  # limit tokens
    except Exception as e:
        return f"Error scraping: {str(e)}"
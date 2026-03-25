import streamlit as st
from utils import *
from graph import *

st.set_page_config(page_title="AI Job Agent", layout="wide")

st.title("🚀 AI Job Application Assistant")

# 📄 Upload Resume
resume_file = st.file_uploader("Upload Resume (PDF)", type=["pdf"])

# 🌐 Company Info
company_url = st.text_input("Company Website URL")
jd = st.text_area("Paste Job Description")
company = st.text_input("Company Name")
role = st.text_input("Role")

if st.button("Generate 🚀"):

    if not resume_file or not jd:
        st.error("Please upload resume and JD")
        st.stop()

    with st.spinner("Processing..."):

        # 📄 Extract resume
        resume_text = load_resume(resume_file)

        # 🌐 Scrape website
        company_info = scrape_website(company_url) if company_url else ""

        # 🔄 Run graph
        graph = build_graph()

        result = graph.invoke({
            "resume": resume_text,
            "jd": jd,
            "company_info": company_info,
            "company": company,
            "role": role
        })

    st.success("Done ✅")

    # # 📊 Analysis
    # st.subheader("📊 Match Analysis")
    # st.write(result["analysis"])

    # 📧 Cold Email
    st.subheader("📧 Cold Email")
    st.write(result["cold_email"])

    # 🔗 LinkedIn
    st.subheader("🔗 LinkedIn Message")
    st.write(result["linkedin"])

    # 📝 Application Email
    st.subheader("📝 Application Email")
    st.write(result["application_email"])
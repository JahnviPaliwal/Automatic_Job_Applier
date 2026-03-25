from langgraph.graph import StateGraph, START, END
from langchain_groq import ChatGroq
from dotenv import load_dotenv
import os
from prompts import *

load_dotenv()

llm = ChatGroq(
    model="llama-3.1-8b-instant",
    temperature=0
)

class AppState(dict):
    resume:str
    jd: str
    company_info: str
    company : str
    role : str
    cold_email : str
    linkedin: str
    application_email: str


# def match_node(state: AppState) -> AppState:
#     prompt = MATCH_PROMPT.format(**state)
#     state["analysis"] = llm.invoke(prompt).content
#     return state


def email_node(state: AppState) -> AppState:
    prompt = COLD_EMAIL_PROMPT.format(**state)
    state["cold_email"] = llm.invoke(prompt).content
    return state


def linkedin_node(state: AppState) -> AppState:
    prompt = LINKEDIN_PROMPT.format(**state)
    state["linkedin"] = llm.invoke(prompt).content
    return state


def application_node(state:AppState) -> AppState:
    prompt = APPLICATION_PROMPT.format(**state)
    state["application_email"] = llm.invoke(prompt).content
    return state


def build_graph():
    builder = StateGraph(AppState)

    # builder.add_node("match", match_node)
    builder.add_node("email", email_node)
    builder.add_node("linkedin", linkedin_node)
    builder.add_node("application", application_node)

    # builder.set_entry_point("match")

    builder.add_edge(START, "email")
    builder.add_edge("email", "linkedin")
    builder.add_edge("linkedin", "application")
    builder.add_edge("application", END)

    return builder.compile()
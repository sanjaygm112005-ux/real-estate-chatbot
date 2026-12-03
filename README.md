# ReaLiQ AI — Your AI Real Estate Assistant

A full-stack AI-powered chatbot focused exclusively on **Indian real estate**, built with React, Vite, TypeScript, Tailwind CSS, FastAPI, Google Gemini (`google-genai`), and Neon PostgreSQL.

## Features

- **Indian Real Estate Focus**: Answers natural-English questions on RERA, property registration, stamp duty, documentation (EC, Sale Deed, Khata/Patta, OC/CC), carpet vs. built-up area, home loans, and taxation, with multi-turn conversation context.
- **Guardrails & Disclaimers**: Politely declines unrelated topics, avoids fabricating rates or statutes, notes state-level uncertainty, prioritizes official Indian government sources (India Code, MoHUA, State RERA portals, State registration portals, RBI, Income Tax India), and includes legal/financial disclaimers.
- **Persistent Conversation History**: Stores conversations and messages in Neon PostgreSQL via SQLAlchemy, with sidebar history, conversation switching, clear chat, and conversation deletion.
- **Light-Theme UI**: Clean white and blue responsive interface with a collapsible sidebar, welcome screen with suggested questions, typing indicator, auto-scroll, copy-response button, and error banners.
- **RAG-Ready Architecture**: Structured with a `KnowledgeRetriever` extension point in `backend/app/services/knowledge_service.py` so verified government PDFs or vector search can be added without modifying chat routes.

## Tech Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS (`@tailwindcss/vite`), `lucide-react`
- **Backend**: Python, FastAPI, Uvicorn, Pydantic
- **AI**: Google Gemini API (`google-genai` SDK)
- **Database**: Neon PostgreSQL, SQLAlchemy, `psycopg[binary]`

## Project Structure

```text
chatbot/
├── backend/
│   ├── app/
│   │   ├── database/        # SQLAlchemy engine, session, Conversation & Message models
│   │   ├── prompts/         # Indian real estate system prompt & RAG context builder
│   │   ├── routes/          # /api/chat, /api/chat/history, /api/health
│   │   ├── services/        # Gemini SDK client & RAG-ready KnowledgeRetriever
│   │   ├── config.py        # Environment configuration
│   │   └── main.py          # FastAPI app, CORS, startup table init
│   ├── tests/
│   │   └── test_api.py      # FastAPI & Gemini service unit/API tests
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/      # Sidebar, WelcomeScreen, ChatMessage, ChatInput
    │   ├── services/        # REST API client
    │   ├── types/           # TypeScript interfaces
    │   └── App.tsx
    ├── .env.example
    ├── package.json
    └── vite.config.ts
```

## API Endpoints

- `GET /api/health` — Service health, database status, and Gemini configuration status
- `POST /api/chat` — Send a message (with optional `conversation_id`) and receive an AI reply
- `GET /api/chat/history` — List saved conversations
- `GET /api/chat/history/{conversation_id}` — Fetch messages for a conversation
- `DELETE /api/chat/history/{conversation_id}` — Delete a conversation and its messages

## Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

- `GEMINI_API_KEY` — Your Google Gemini API key
- `GEMINI_MODEL` — Gemini model name (defaults to `gemini-3.5-flash-lite`)
- `DATABASE_URL` — Neon PostgreSQL connection string (e.g. `postgresql://user:password@ep-your-host.region.aws.neon.tech/neondb?sslmode=require`)
- `ALLOWED_ORIGINS` — Comma-separated CORS origins (defaults to `http://localhost:5173,http://127.0.0.1:5173`)

### Frontend (`frontend/.env`, optional)

Vite proxies `/api` to `http://127.0.0.1:8000` in development. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` only if hosting frontend and backend on separate origins without the proxy.

## Local Setup

### 1. Backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
# Edit .env with your GEMINI_API_KEY and Neon DATABASE_URL
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Verification Commands

```bash
# Backend tests
cd backend && .venv/bin/pytest tests -v

# Frontend type-check & production build
cd frontend && npm run lint && npm run build
```

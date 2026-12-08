# ChessMind AI — Chess Coach

Beginners can see *which* moves were mistakes but not *why*. ChessMind AI analyses an uploaded
PGN game with Stockfish, finds the critical mistakes, and uses an LLM coach to explain them in
plain language, grounded in the engine's actual analysis (the LLM never invents evaluations).
Explanations can be read aloud in the browser.

University final project (2 students). Release: **`v1.0`** on `main`. Status: [PLAN.md](PLAN.md).

## What the application does

1. Accepts a single PGN game.
2. Displays the position after each selected move.
3. Uses Stockfish to evaluate moves and classify mistakes (inaccuracy / mistake / blunder).
4. Shows the engine's best move and the critical moments.
5. Explains a selected move with an LLM coach (in Russian by default), grounded in engine and
   python-chess facts. If the LLM is unavailable, the server returns a factual template.
6. Reads the explanation aloud (browser speech synthesis).

A separate practice board supports legal moves, undo, board rotation and FEN copying. Its local hints
are demonstrations, not engine analysis. The interface is in Russian; documentation is in English.

## Team

| Member | Primary responsibility |
| --- | --- |
| Sayat | Backend: FastAPI, chess logic, Stockfish integration, AI coach, backend tests |
| Daryn | Frontend: React board UI, PGN workflow, voice, integration, evaluation contributions |

Technology: React, TypeScript, Vite, chess.js, FastAPI, python-chess, Stockfish, an OpenAI-compatible
LLM API (Groq by default). Runs locally; no database or public deployment.

## Backend setup (Windows, PowerShell)

Requirements: Python 3.12, Stockfish, a free LLM API key (Groq recommended).

1. **Stockfish** — download the Windows build from https://stockfishchess.org/download/
   (or the GitHub release `stockfish-windows-x86-64-*.zip`), unzip anywhere, e.g. `C:\tools\stockfish\`.
2. **Python environment**
   ```powershell
   cd backend
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```
3. **Configuration** — copy `backend/.env.example` to `backend/.env` and set:
   - `STOCKFISH_PATH` — full path to the Stockfish `.exe`
   - `LLM_API_KEY` — key from https://console.groq.com (free). To use Gemini or OpenAI instead,
     change `LLM_BASE_URL` and `LLM_MODEL` (examples in `.env.example`).
   - `COACH_LANGUAGE` — `ru` (default) or `en`, the language of coach explanations.

   `.env` is git-ignored. **Never commit API keys.**
4. **Run**
   ```powershell
   .venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
   ```
   Open http://localhost:8000/docs to try the endpoints.

Without an LLM key the app still works: explanations fall back to an engine-facts template.

## Tests

```powershell
cd backend
.venv\Scripts\python -m pytest -q
```
Tests use a fake engine and a fake LLM, so they need no API key. Tests in
`tests/test_engine_real.py` run against real Stockfish and are skipped if `STOCKFISH_PATH` is unset.

Engine speed check on your machine: `.venv\Scripts\python scripts\bench_engine.py`.

## Frontend setup

Run `npm.cmd install` and `npm.cmd run dev` from the repository root. Open http://localhost:5173. Vite proxies /api to localhost:8000. See the detailed frontend instructions below.


## Быстрый запуск обеих частей из корня проекта

Первый терминал:

```powershell
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Второй терминал:

```powershell
npm.cmd run dev
```

Откройте http://localhost:5173. Документация API: http://localhost:8000/docs.
В третьем терминале можно проверить настоящую интеграцию:

```powershell
node --experimental-strip-types scripts/check-integration.mjs
```

Эта проверка загружает короткую партию, запускает настоящий Stockfish, получает объяснения и проверяет ошибку неправильного PGN. Если ключ ИИ не настроен, используется шаблонное объяснение.

## Review controls on the frontend branch

Choose a PGN file or paste the game notation, then click **Загрузить PGN**. To try the
interface before starting the server, click **Открыть демо без сервера**. Select a move
and use **До хода** and **После хода** to compare positions. With keyboard focus on
the board, use the arrow keys to move through the game. After requesting an explanation,
click a move in an engine line to see the resulting position.

In **Спросить о ходе**, type a supported command or dictate it in a browser that provides
speech recognition and grants microphone access. Review the transcription before submitting.
Examples include **ход 2 чёрных**, **следующая ошибка**, and **что если Nc3?**. The last
example checks a legal alternative from before the selected move using the existing
Stockfish-backed review API. **Проверить свою оценку позиции** checks a square for
attacks, defenses, or occupancy using the position before the move.

After analysis, click a bar in **Оценка партии** to jump to that move. When the coach returns
a reply, click its moves under the board. A hypothetical answer has a **Показать вариант на доске**
button. Return to the recorded position with **После хода**. If the backend restarts during
review, **Восстановить партию** resubmits the original PGN and keeps the selected move.

Run the frontend build and command checks from the repository root:

```powershell
npm.cmd ci
npm.cmd run build
node --experimental-strip-types scripts/test-coach-commands.mjs
```

With the frontend and the Stockfish-backed API running, set the browser executable and run
the browser regression check. Set `FRONTEND_URL` if Vite is listening on a different port.

```powershell
$env:CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node scripts/check-browser.mjs
```

The browser check uses the real engine. It simulates a stale game ID and stubs the browser's
speech APIs to verify the controls and state transitions.

## Documentation

| Document | Contents |
| --- | --- |
| [PLAN.md](PLAN.md) | Status at v1.0 and what is not done |
| [DECISIONS.md](DECISIONS.md) | Technical choices and trade-offs (D1–D12) |
| [backend/API.md](backend/API.md) | API contract maintained with the backend |
| [CLAUDE.md](CLAUDE.md) | Instructions for coding agents (also used as AGENTS.md) |
| [agent-logs/](agent-logs/) | Key agent sessions |
| [SETUP.md](SETUP.md) | Windows installation and troubleshooting (Nov 15 snapshot) |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components and data flow (Nov 15 snapshot) |
| [API.md](API.md) | API overview written by the frontend team (Nov 15 snapshot) |
| [TESTING.md](TESTING.md) | Automated checks and verification limits (Nov 15 snapshot) |
| [DEMO.md](DEMO.md) | Repeatable demonstration walkthrough |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Team ownership and branch workflow |
| [REFLECTION.md](REFLECTION.md) | Checkpoint reflection (final team reflection still to be written) |

## Branches

| Branch | Purpose |
| --- | --- |
| `main` | Release (`v1.0`) |
| `integration` | Combined application used for testing; merged into `main` for the release |
| `backend` / `frontend` | Each member's development history |

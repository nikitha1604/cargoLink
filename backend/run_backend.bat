@echo off
echo Starting CargoLink FastAPI Server on http://localhost:8000...
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause

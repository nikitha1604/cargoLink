@echo off
echo Running CargoLink Unit and Integration Test Suite...
set PYTHONPATH=.
venv\Scripts\python -m pytest tests/ -v
pause

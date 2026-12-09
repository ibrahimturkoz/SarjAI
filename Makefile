.PHONY: dev lint test audit

PYTHON ?= $(if $(wildcard .venv/bin/python),.venv/bin/python,python3)

dev:
	@trap 'kill 0' EXIT; \
	$(PYTHON) -m uvicorn app.main:app --app-dir backend --reload --port 8000 & \
	cd frontend && npm run dev

lint:
	$(PYTHON) -m ruff check backend
	$(PYTHON) -m mypy backend/app
	cd frontend && npm run lint

test:
	$(PYTHON) -m pytest backend --maxfail=1
	cd frontend && npm test -- --run && npm run build

audit:
	$(PYTHON) -m pip_audit -r backend/requirements.txt
	cd frontend && npm audit --audit-level=high

COMPOSE = docker compose -f infra/docker-compose.yml

.PHONY: up down logs reset install dev health build lint format

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

reset:
	$(COMPOSE) down -v

install:
	pnpm install

dev:
	pnpm dev:health

health:
	curl -s http://localhost:4000/healthz

build:
	pnpm build

lint:
	pnpm lint

format:
	pnpm format

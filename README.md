# MODERN WARFARE: FRONTLINE — микросервисная версия

```
браузер ──► frontend (nginx: игра + прокси) ──► backend (Node.js / Fastify) ──► PostgreSQL
                         /api, /ws                     └───────────────────────► Redis
```

| Сервис   | Технологии              | Назначение |
|----------|-------------------------|------------|
| frontend | nginx + игра (HTML/JS)  | отдаёт игру, проксирует `/api` и `/ws` |
| backend  | Node 20, Fastify, JWT, WebSocket | аккаунты, облачные сохранения и настройки, рекорды, статистика, мультиплеер |
| db       | PostgreSQL 16           | пользователи, сохранения (JSONB), забеги |
| redis    | Redis 7                 | кэш лидерборда, rate-limit |

## Запуск
```bash
cp .env.example .env      # задайте POSTGRES_PASSWORD и JWT_SECRET (openssl rand -hex 32)
docker compose up -d --build
# открыть http://localhost:8080
```
Остановить: `docker compose down` (данные сохраняются в томах; `-v` — удалить и их).

## Публикация в GitLab
```bash
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin git@gitlab.com:<группа>/<проект>.git
git push -u origin main
```
`.gitlab-ci.yml` проверяет бэкенд и собирает образы в Container Registry проекта.

## API
`POST /api/auth/register|login` · `GET /api/me` · `GET|PUT /api/settings` · `GET|PUT|DELETE /api/save` ·
`POST /api/scores` · `GET /api/leaderboard` · `GET /api/stats` · `GET /api/online` · `WS /ws?token=…&room=main`

## Что изменено в игре
В исходный HTML добавлены только два скрипта: `js/auth.js` (вход, синхронизация `localStorage` ⇄ сервер каждые 4 с, лидерборд)
и `js/online.js` (отправка результатов при гибели, отображение других игроков). Код игры не переписывался.
Очки считает сервер: убийство ×10, эвакуация ×25, спасение ×25, постройка ×5, снабжение ×5.

## Прод
Поставьте перед `frontend` HTTPS (Traefik/Caddy/nginx на хосте) — WebSocket автоматически переключится на `wss://`.

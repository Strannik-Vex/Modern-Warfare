# MODERN WARFARE: FRONTLINE

Микросервисная браузерная игра с пользовательскими аккаунтами, облачными сохранениями, таблицей рекордов и многопользовательским режимом на WebSocket. test

**Играть:** [mw.redmadfox.win](https://mw.redmadfox.win)

**Репозиторий:** [Strannik-Vex/Modern-Warfare](https://github.com/Strannik-Vex/Modern-Warfare)

## Архитектура

```text
Браузер
  │ HTTPS / WSS
  ▼
Reverse proxy + WAF (production)
  │ HTTP
  ▼
frontend (Nginx, HTML/CSS/JavaScript)
  │ /api, /ws
  ▼
backend (Node.js, Fastify)
  ├── PostgreSQL — аккаунты, сохранения, рекорды
  └── Redis      — кэш и ограничение частоты запросов
```

| Сервис | Стек | Назначение |
|---|---|---|
| frontend | Nginx, HTML, CSS, JavaScript | Интерфейс игры и проксирование API/WebSocket |
| backend | Node.js 20, Fastify, JWT, WebSocket | Авторизация, настройки, сохранения, статистика, мультиплеер |
| db | PostgreSQL 16 | Пользователи, сохранения JSONB, результаты |
| redis | Redis 7 | Кэш лидерборда, rate limiting |

## Локальный запуск

### Требования

- Git
- Docker Engine и Docker Compose v2
- OpenSSL (для генерации секретов)

```bash
git clone https://github.com/Strannik-Vex/Modern-Warfare.git
cd Modern-Warfare
cp .env.example .env
chmod 600 .env
```

В файле `.env` замени `POSTGRES_PASSWORD` и `JWT_SECRET` двумя разными случайными значениями. Для каждого секрета выполни:

```bash
openssl rand -hex 32
```

| Переменная | Назначение |
|---|---|
| `POSTGRES_USER` | Пользователь PostgreSQL |
| `POSTGRES_PASSWORD` | Пароль PostgreSQL |
| `POSTGRES_DB` | Имя базы данных |
| `JWT_SECRET` | Секрет подписи JWT |
| `WEB_PORT` | Порт frontend, по умолчанию 8080 |

Файл `.env` содержит секреты и не должен попадать в Git.

```bash
docker compose up -d --build
docker compose ps
curl -fsS http://localhost:8080/api/health
```

Ожидаемый ответ API: `{"ok":true}`. Интерфейс: [http://localhost:8080](http://localhost:8080).

### Если backend запускается, но healthcheck сообщает unhealthy

На некоторых образах Alpine `localhost` разрешается в IPv6, а backend слушает IPv4. Для локального запуска можно переопределить healthcheck:

```bash
override="$(mktemp)"
cat > "$override" <<'YAML'
services:
  backend:
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/api/health"]
YAML
docker compose -f docker-compose.yml -f "$override" up -d --build --wait
```

В production этот healthcheck уже настроен отдельным серверным override.

### Управление контейнерами

```bash
docker compose ps             # состояние
docker compose logs -f        # журналы
docker compose logs -f backend
docker compose stop           # остановить
docker compose up -d --build  # обновить и запустить
docker compose down           # удалить контейнеры, сохранив данные
```

**Важно:** не выполняй `docker compose down -v`, если нужно сохранить базу данных и Redis. Именованные тома `pgdata` и `redisdata` содержат постоянные данные. SQL-файл `db/init.sql` выполняется при первоначальной инициализации PostgreSQL; для последующего изменения схемы нужны миграции.

## Разработка

Проверка синтаксиса backend:

```bash
cd backend
npm ci
npm run check
npm audit --omit=dev
```

Структура проекта:

```text
backend/
  src/server.js         # API и WebSocket
  src/presence.js       # Room membership and synchronized player/squad state
  test/presence.test.js # Presence protocol tests
  package.json
  Dockerfile
frontend/
  public/
    index.html          # игра
    js/auth.js          # вход, настройки, облачные сохранения
    js/online.js        # мультиплеер и результаты
  nginx.conf
  Dockerfile
db/
  init.sql              # первоначальная схема PostgreSQL
docker-compose.yml
.env.example
```

## Production и автоматический деплой

Публичный адрес: **[https://mw.redmadfox.win](https://mw.redmadfox.win)**.

Проект работает в выделенном LXC-контейнере на Docker Compose. Внешний трафик проходит через Nginx и ModSecurity; TLS обслуживается Let's Encrypt с автоматическим продлением. PostgreSQL и Redis не публикуются наружу. Доступ к frontend на внутренней сети ограничен адресом reverse proxy.

### Публикация изменений

```bash
git add .
git commit -m "Describe changes"
git push origin main
```

Серверный `systemd timer` проверяет ветку `main` примерно каждые 30 секунд после завершения предыдущей проверки. При новом коммите:

1. Получает новую ревизию из GitHub.
2. Проверяет конфигурацию и собирает образы.
3. Проверяет синтаксис backend.
4. Обновляет контейнеры и ожидает готовности сервисов.
5. Проверяет frontend и `/api/health`.
6. При ошибке пытается восстановить предыдущую успешно развёрнутую ревизию приложения.

Откат кода не откатывает содержимое PostgreSQL или Redis. При изменении схемы БД заранее проверяй совместимость миграций и резервные копии. Скорость появления изменений зависит от времени сборки; это не мгновенный GitHub Actions webhook.

### Диагностика (на сервере)

```bash
systemctl list-timers modern-warfare-deploy.timer
journalctl -u modern-warfare-deploy.service -n 100 --no-pager
journalctl -u modern-warfare-deploy.service -f
systemctl start modern-warfare-deploy.service
cat /var/lib/modern-warfare/last-deployed
```

Проверка снаружи:

```bash
curl -fsS https://mw.redmadfox.win/api/health
```

Production-секреты и override хранятся отдельно от Git-репозитория. Файл `.gitlab-ci.yml` остался от прежнего сценария GitLab и не отвечает за текущий деплой GitHub.

## API

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/api/health` | Проверка backend, PostgreSQL и Redis |
| POST | `/api/auth/register` | Регистрация |
| POST | `/api/auth/login` | Авторизация |
| GET | `/api/me` | Текущий пользователь |
| GET / PUT | `/api/settings` | Настройки |
| GET / PUT / DELETE | `/api/save` | Облачное сохранение |
| POST | `/api/scores` | Отправка результата |
| GET | `/api/leaderboard` | Таблица лидеров |
| GET | `/api/stats` | Статистика |
| GET | `/api/online` | Число онлайн-игроков |
| WS / WSS | `/ws?room=main` | Мультиплеер |

В production используется `wss://mw.redmadfox.win/ws`. Не публикуй реальные JWT в примерах запросов, логах или скриншотах.

## Игровые возможности

- Пользовательские аккаунты и облачная синхронизация `localStorage` через `auth.js` каждые 4 секунды.
- Отправка результатов и отображение других игроков через `online.js`.
- Серверное начисление очков: убийство ×10, эвакуация ×25, спасение ×25, постройка ×5, снабжение ×5.

## Синхронизация кооператива (v2)

Игроки в одной комнате обмениваются координатами персонажей, отрядов и занятого транспорта каждые 100 мс. Сервер назначает уникальный цвет тени и идентификатор сессии, проверяет пользователя и данные. Игроки в других секторах перечисляются отдельно, не отображаясь по ложным локальным координатам. Новый клиент передаёт JWT в первом сообщении WebSocket, не в URL. Старые клиенты поддерживаются.

Синхронизируется присутствие игроков, а не весь PvE-мир: NPC, предметы, урон и прогресс миссий пока рассчитываются локально. Лимиты: 16 игроков в комнате, до 24 бойцов и 8 занятых транспортных средств на игрока.

Тесты: `node --test backend/test/presence.test.js`, `node frontend/test/coop-client.cjs`.


## Карьера военкора

Класс «Военкор» имеет отдельную редакцию: J — задания, F2 — фотография, I — начать/остановить запись игры, F3 — личный архив. Клавиши переназначаются в настройках. Фотозадания проверяют присутствие союзных бойцов в кадре (включая отряд другого игрока), медицинскую зону и гражданских в посёлке. Видеорепортаж требует 15 секунд активной игры, без пауз и меню. После съёмки материал нужно опубликовать в редакции. Награда и репутация начисляются один раз за каждое задание выпуска; после завершения выпуска доступен следующий. Репутация, деньги и статусы заданий входят в обычное облачное сохранение игры.

Фотографии (JPEG) и видео (WebM или MP4 в зависимости от браузера) сохраняются отдельно для аккаунта в IndexedDB на текущем устройстве, с просмотром, скачиванием и удалением. Архив ограничен 40 файлами и 100 МБ; файл не удаляется автоматически. При недоступном хранилище временный архив работает до закрытия страницы; при переполнении новая запись скачивается без начисления задания. Запись ограничена 3 минутами, записывается только игровой холст, не рабочий стол и не микрофон. Сам видеоматериал на сервер не отправляется.

Тест: `node frontend/test/press-career.cjs`.

## Синхронизация мира

Сервер задаёт общее игровое время (12 реальных минут = игровые сутки) и погоду. Клиент обновляет часы независимо от паузы, периодически уточняет серверное время с компенсацией задержки. Статическая геометрия мира (ландшафт, размеры и расположение зданий, камни, деревья) генерируется одним детерминированным алгоритмом для одинакового сектора. Большая карта перерисовывает позиции союзников и транспорта каждые 100 мс, а игроки в других секторах перечисляются отдельно. В старых сохранениях внешний вид отдельных построек может измениться: предыдущий алгоритм создавал случайные размеры зданий; при загрузке игра ищет свободные координаты для бойца, если он оказался внутри стены.

Урон по зданиям, возведённые игроками постройки, NPC, предметы и прогресс миссий по-прежнему независимы: это ещё не полноценная общая авторитетная симуляция мира.

Дополнительные тесты: `node frontend/test/world-map.cjs`, `node frontend/test/coop-client.cjs`, `node --test backend/test/presence.test.js`.

## Мультиплеер и ночное видение (обновление)

- **Чат:** `Enter` — открыть поле, `Enter` — отправить, `Esc` — отмена. Сообщения очищаются сервером, лимит — 1 сообщение за 0,7 с.
- **Сеть:** в правом нижнем углу показываются пинг и число игроков в комнате; уведомления о входе игроков.
- **Надёжность:** heartbeat на сервере удаляет «мёртвые» соединения, клиент не шлёт неизменные снимки чаще 1 раза в секунду.
- **ПНВ:** работает на земле и в обычной технике (кроме FPV-дрона); затемнение рисуется в половинном разрешении со спрайтами света.
- Тесты: `node --test backend/test/presence.test.js`, `node frontend/test/*.cjs`.

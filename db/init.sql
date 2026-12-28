CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  username   TEXT NOT NULL,
  pass_hash  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));

-- облачные сохранения и настройки (то, что раньше лежало в localStorage)
CREATE TABLE IF NOT EXISTS player_data (
  user_id    INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings   JSONB,
  save       JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- завершённые забеги: таблица лидеров и статистика
CREATE TABLE IF NOT EXISTS runs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  spec       TEXT,
  score      INT NOT NULL,
  kills      INT NOT NULL DEFAULT 0,
  evac       INT NOT NULL DEFAULT 0,
  resc       INT NOT NULL DEFAULT 0,
  build      INT NOT NULL DEFAULT 0,
  sup        INT NOT NULL DEFAULT 0,
  duration   INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS runs_score_idx ON runs (score DESC);
CREATE INDEX IF NOT EXISTS runs_user_idx ON runs (user_id);

-- поддержка и предложения игроков (то же создаётся сервером при старте для уже работающих баз)
CREATE TABLE IF NOT EXISTS feedback (
  id BIGSERIAL PRIMARY KEY, user_id INT REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, contact TEXT,
  status TEXT NOT NULL DEFAULT 'new', reply TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS feedback_votes (
  feedback_id BIGINT NOT NULL REFERENCES feedback(id) ON DELETE CASCADE, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (feedback_id, user_id));
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback (created_at DESC);

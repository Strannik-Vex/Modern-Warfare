# Telegram · @mw_redmadfox_bot

Отдельный процесс Node.js 20+. Запускайте один экземпляр на машине с исходящим HTTPS к api.telegram.org. Бот проверяет имя учётной записи и останавливается при существующем webhook. Не меняет настройки BotFather. Не передавайте токен в аргументах команды или в репозиторий.

PowerShell из корня проекта

```powershell
$env:TELEGRAM_TOKEN_FILE='D:\Codex\Keys\mw_redmadfox_bot.token'
node backend/src/telegram.js
```

Linux с отдельным файлом, доступным только пользователю службы

```sh
TELEGRAM_TOKEN_FILE=/etc/modern-warfare/telegram.token node backend/src/telegram.js
```

Для теста без сети и токена выполните `node backend/test/telegram.test.js`.

Бот отвечает на новые текстовые сообщения в личном чате. Команды /start, /menu, /reset, /cod, /mw, /game, /support. Темы и кнопки находятся в src/dialogue.js. Ответы подготовлены заранее, без внешних моделей. Контекст предыдущей темы действует 15 минут. Процесс хранит в памяти до 2000 идентификаторов чатов с временем и кодом темы. Тексты сообщений не записываются. Сообщения не пересылаются администраторам. Для предложений и багов используется лента «Идеи игроков» в игре.

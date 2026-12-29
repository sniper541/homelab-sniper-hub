# Sniper Hub

### Переход на локальный вход
На /?connect владелец подтверждает старый вход и задаёт отдельный пароль от 14 символов.
Срок подтверждения 5 минут. Профиль сохраняет прежний owner_id. Открытой регистрации нет.
После выхода проверить вход через / и доступ к прежним записям. Резервный вход /?legacy.
Для отката вернуть прежние образы по digest без удаления SQLite и новых таблиц.

Проверка из корня проекта в одноразовой SQLite без сети

    docker build -t sniper-hub-native:check applications/backend
    docker run --rm -i --network none sniper-hub-native:check python - < applications/backend/tests/check_local.py

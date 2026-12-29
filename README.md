# Sniper Hub

### Локальный вход
Владелец проверил вход и доступ к прежним записям. Сохранены owner_id и SQLite.
Регистрация закрыта. Сессии действуют 8 часов.

Проверка из корня проекта в одноразовой SQLite без сети

    docker build -t sniper-hub-native:check applications/backend
    docker run --rm -i --network none sniper-hub-native:check python - < applications/backend/tests/check_local.py

#!/usr/bin/env bash
set -e

PORT="${PORT:-10000}"

# Render exposes linked PostgreSQL databases as DATABASE_URL.
if [ -n "${DATABASE_URL:-}" ]; then
    if [ -z "${DB_CONNECTION:-}" ] || [ "$DB_CONNECTION" = "sqlite" ]; then
        export DB_CONNECTION="pgsql"
    fi
    export DB_URL="${DB_URL:-$DATABASE_URL}"
fi

if [ "${APP_ENV:-production}" = "production" ] && [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    echo "Production SQLite is not durable across Render deploys. Configure a linked PostgreSQL DATABASE_URL." >&2
    exit 1
fi

# Bind Apache to Render's dynamic $PORT
sed -i "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -i "s/:80/:${PORT}/g" /etc/apache2/sites-available/000-default.conf

# Ensure SQLite file and writable directories exist
mkdir -p database storage/framework/{sessions,views,cache} storage/logs bootstrap/cache
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    SQLITE_DATABASE="${DB_DATABASE:-database/database.sqlite}"
    if [ "$SQLITE_DATABASE" != ":memory:" ]; then
        case "$SQLITE_DATABASE" in
            /*) ;;
            *) SQLITE_DATABASE="${PWD}/${SQLITE_DATABASE}" ;;
        esac
        SQLITE_DIRECTORY="$(dirname "$SQLITE_DATABASE")"
        mkdir -p "$SQLITE_DIRECTORY"
        touch "$SQLITE_DATABASE"
        chown www-data:www-data "$SQLITE_DATABASE" "$SQLITE_DIRECTORY"
    fi
fi
chown -R www-data:www-data database storage bootstrap/cache

# Apply schema changes without reseeding user/demo data on each restart.
php artisan migrate --force

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec apache2-foreground

#!/usr/bin/env bash
set -e

PORT="${PORT:-10000}"

# Bind Apache to Render's dynamic $PORT
sed -i "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -i "s/:80/:${PORT}/g" /etc/apache2/sites-available/000-default.conf

# Ensure SQLite file and writable directories exist
mkdir -p database storage/framework/{sessions,views,cache} storage/logs bootstrap/cache
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    touch database/database.sqlite
fi
chown -R www-data:www-data database storage bootstrap/cache

# Run migrations and seed demo data if database is empty
php artisan migrate --force
if [ "$(php artisan tinker --execute='echo \App\Models\User::count();' 2>/dev/null | tr -d '[:space:]')" = "0" ]; then
    php artisan db:seed --force
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec apache2-foreground

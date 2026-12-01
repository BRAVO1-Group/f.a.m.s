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

# Run migrations
php artisan migrate --force

# Seed demo data if users table is empty
USER_COUNT=$(php -r "require 'vendor/autoload.php'; \$app = require 'bootstrap/app.php'; \$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo \App\Models\User::count();")
if [ "$USER_COUNT" = "0" ]; then
    echo "Database empty; running db:seed --force..."
    php artisan db:seed --force
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec apache2-foreground

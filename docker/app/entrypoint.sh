#!/usr/bin/env bash
set -euo pipefail
umask 027
echo "TZ=${TZ:-unset} BUILD_MODE=${BUILD_MODE:-production} NODE_ENV=${NODE_ENV:-production}"
cd /app

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  npx --yes sequelize-cli db:migrate
fi

case "${1:-start}" in
  start)
    if [ "${BUILD_MODE:-production}" = "development" ]; then
      exec npm run start:dev
    else
      npm run start || exec npm run start:prod
    fi
    ;;
  *)
    exec "$@"
    ;;
esac

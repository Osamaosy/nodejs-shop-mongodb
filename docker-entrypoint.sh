#!/bin/sh
# Container start: make sure the database has demo data, then run the app.
# Runs on every boot, including a Render free service waking from sleep, so the
# seed is guarded by --if-empty and does nothing once products exist.
set -e

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "[entrypoint] seeding demo data if the database is empty"
  node util/seed.js --if-empty || echo "[entrypoint] seed skipped (database not reachable yet), starting the app anyway"
fi

exec node app.js

#!/bin/sh
# Container start: make sure the database has the demo data, then run the app.
# Runs on every boot, including a Render free service waking from sleep, so the
# seed is guarded by --if-empty and does nothing once products exist.
set -e

if [ "${RESET_DEMO_ON_BOOT:-false}" = "true" ]; then
  echo "[entrypoint] RESET_DEMO_ON_BOOT=true: restoring the seeded demo data"
  node util/seed.js --reset || echo "[entrypoint] reset failed (database not reachable yet), starting the app anyway"
elif [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "[entrypoint] seeding demo data if the database is empty"
  node util/seed.js --if-empty || echo "[entrypoint] seed skipped (database not reachable yet), starting the app anyway"
fi

exec node app.js

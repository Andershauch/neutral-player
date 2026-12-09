#!/bin/sh
# Applies pending database migrations, then starts the app.
set -e
echo "Opdaterer databasen (prisma migrate deploy)..."
node node_modules/prisma/build/index.js migrate deploy
echo "Starter appen på port ${PORT:-3000}."
exec node server.js

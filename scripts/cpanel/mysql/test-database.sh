#!/usr/bin/env bash
# Starts a throwaway MariaDB and runs the integration tests. Usage: test-database.sh [command...]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); data=$(mktemp -d); port=${DB_PORT:-3339}
server=$(nix build nixpkgs#mariadb --print-out-paths --no-link | grep -v -- '-man$' | tail -1)
"$server/bin/mariadb-install-db" --no-defaults --datadir="$data/db" --auth-root-authentication-method=normal --user=root >/dev/null 2>&1
"$server/bin/mariadbd" --no-defaults --user=root --datadir="$data/db" --port="$port" --bind-address=127.0.0.1 --socket="$data/s" >"$data/log" 2>&1 &
pid=$!; trap 'kill $pid; wait $pid || true; rm -rf "$data"' EXIT
for _ in $(seq 60); do "$server/bin/mariadb" --no-defaults -uroot -S "$data/s" -e 'CREATE DATABASE IF NOT EXISTS rdx_test; CREATE USER IF NOT EXISTS rdx@"%" IDENTIFIED BY "test-only"; GRANT ALL ON rdx_test.* TO rdx@"%"' 2>/dev/null && break; sleep 0.5; done
"$server/bin/mariadb" --no-defaults -uroot -S "$data/s" -e 'DROP USER IF EXISTS ""@"localhost"; DROP USER IF EXISTS ""@"%"'
export DB_HOST=127.0.0.1 DB_PORT=$port DB_NAME=rdx_test DB_USER=rdx DB_PASSWORD=test-only MYSQL_BIN="$server/bin/mariadb" MYSQL_SOCKET="$data/s"
cd "$here"; if [ $# -gt 0 ]; then "$@"; else node --test tests/site.integration.mjs; fi

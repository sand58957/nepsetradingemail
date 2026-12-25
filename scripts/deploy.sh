#!/usr/bin/env bash
#
# Deploy nepalfillings.com. Run ON YOUR MAC, from a checkout whose main is pushed:
#
#   bash scripts/deploy.sh                    # backend + frontend
#   bash scripts/deploy.sh frontend           # one service
#   bash scripts/deploy.sh --build-only       # build and test the images, send nothing
#   bash scripts/deploy.sh --even-if-sending  # restart the backend mid-campaign
#
# Set up once: Docker Desktop, Go, Node with corepack, and a file .env.deploy.local
# next to this repository's docker-compose.yml. Git ignores it: this repository is
# public and the server's address is not.
#
#   DEPLOY_HOST=root@<server address>
#
# Nothing is built on the server. It is shared with other live sites, and building
# this one takes over 2.5 GB of memory, more than it has free. This script builds
# and tests the images here and sends them over. The server then backs up, switches
# to them, and goes back to the previous version if the new one isn't healthy: see
# scripts/deploy/remote.sh.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$PWD

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
ok() { printf '  ok   %s\n' "$*"; }
fail() { printf '\033[31mFAILED: %s\033[0m\n' "$*" >&2; exit 1; }

SERVICES="" BUILD_ONLY=0 SENDING_OK=0
for arg in "$@"; do
  case "$arg" in
    backend | frontend) SERVICES="$SERVICES${SERVICES:+ }$arg" ;;
    --build-only) BUILD_ONLY=1 ;;
    --even-if-sending) SENDING_OK=1 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done
# Backend first: a new page may need something new from it, never the reverse.
case " $SERVICES " in "  " | *" backend "*" frontend "* | *" frontend "*" backend "*) SERVICES="backend frontend" ;; esac
has() { case " $SERVICES " in *" $1 "*) return 0 ;; esac; return 1; }

if [ -f .env.deploy.local ]; then
  # shellcheck disable=SC1091
  . ./.env.deploy.local
fi
DEPLOY_DIR=${DEPLOY_DIR:-/root/nepsetradingemail}
SITE=${SITE:-https://nepalfillings.com}
[ -n "${DEPLOY_HOST:-}" ] || fail "no server address. Put DEPLOY_HOST=root@<server address> in .env.deploy.local"

# Docker Desktop keeps its sign-in helper here, which isn't always on PATH.
[ -d /Applications/Docker.app/Contents/Resources/bin ] && PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"

on_server() { ssh -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=15 "$DEPLOY_HOST" "$@"; }

# Hands remote.sh to the server and runs it there. The arguments hold no quotes.
remote() {
  local args="" arg
  for arg in "$@"; do args="$args '$arg'"; done
  on_server "f=\$(mktemp) && cat > \"\$f\" && bash \"\$f\"$args; rc=\$?; rm -f \"\$f\"; exit \$rc" < "$ROOT/scripts/deploy/remote.sh"
}

say "Checking"
[ "$(docker inspect nepse_nginx --format '{{.State.Running}}' 2> /dev/null)" = true ] \
  && fail "this is the live server. Run this on your Mac: building here can starve the other sites of memory"
docker info > /dev/null 2>&1 || fail "Docker isn't running"
has backend && { command -v go > /dev/null || fail "Go isn't installed"; }
has frontend && { command -v corepack > /dev/null || fail "corepack isn't installed (it comes with Node 20)"; }

COMMIT=$(git rev-parse HEAD)
if [ "$BUILD_ONLY" = 0 ]; then
  git fetch -q origin main
  [ "$COMMIT" = "$(git rev-parse origin/main)" ] || fail "HEAD is not origin/main. Commit, push or pull first: the server runs what is on origin/main"
  [ -z "$(git status --porcelain)" ] || fail "there are uncommitted changes, which would not be deployed. Commit or stash them first"
  remote check "$DEPLOY_DIR" "$SENDING_OK" "$SERVICES"
fi
ok "deploying $SERVICES at $(git rev-parse --short HEAD)"

# Build from what is committed, so nothing that is only on this machine gets in.
WORK=$(mktemp -d)
cleanup() {
  docker rm -f "nf-deploy-test-$$" > /dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT
git archive "$COMMIT" | tar -x -C "$WORK"

# run <log name> <command...>: keeps the output out of the way unless it fails
run() {
  local log="$WORK/$1.log"
  shift
  "$@" > "$log" 2>&1 || { tail -40 "$log" >&2; fail "$*"; }
}

build_backend() {
  say "Building the backend"
  local out="$WORK/image-backend"
  mkdir -p "$out"
  cd "$WORK/backend"
  run go-test go test ./...
  ok "tests"
  run go-build env CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o "$out/server" ./cmd/server
  cp -R internal/database/migrations "$out/migrations"
  run backend-image docker build --platform linux/amd64 -t "nepsetradingemail-backend:$COMMIT" -f "$ROOT/scripts/deploy/backend.Dockerfile" "$out"
  ok "image"
  cd "$ROOT"
}

# Public values: they ship in the browser bundle. The server's .env is where they live.
public_value() { on_server "grep -E '^$1=' '$DEPLOY_DIR/.env' | tail -1" | cut -d= -f2- | sed -E "s/^[\"'](.*)[\"']\$/\1/"; }

# sharp, which resizes pictures, is the one part of the built site that depends on the
# machine. Swap this Mac's copy for the server's, checked against the lock file.
swap_sharp() {
  local img="$1/node_modules/@img" lock="$WORK/frontend/pnpm-lock.yaml" name version want got tgz
  rm -rf "$img"/sharp-*
  for name in sharp-linuxmusl-x64 sharp-libvips-linuxmusl-x64; do
    version=$(sed -nE "s/^  '@img\/$name@([0-9.]+)':\$/\1/p" "$lock" | head -1)
    want=$(grep -A1 "^  '@img/$name@$version':" "$lock" | sed -nE 's/.*integrity: ([^,}]+).*/\1/p' | head -1)
    [ -n "$version" ] && [ -n "$want" ] || fail "$name is not in pnpm-lock.yaml any more; update swap_sharp"
    tgz="$WORK/$name.tgz"
    curl -fsS --retry 2 -o "$tgz" "https://registry.npmjs.org/@img/$name/-/$name-$version.tgz" || fail "could not download $name"
    got="sha512-$(openssl dgst -sha512 -binary "$tgz" | base64 | tr -d '\n')"
    [ "$got" = "$want" ] || fail "$name $version does not match pnpm-lock.yaml"
    mkdir -p "$img/$name"
    tar -xzf "$tgz" -C "$img/$name" --strip-components=1
  done
}

build_frontend() {
  say "Building the website (about 3 minutes)"
  local out="$WORK/image-frontend" google glitchtip other
  google=$(public_value NEXT_PUBLIC_GOOGLE_CLIENT_ID)
  glitchtip=$(public_value NEXT_PUBLIC_GLITCHTIP_DSN)
  [ -n "$google" ] || fail "NEXT_PUBLIC_GOOGLE_CLIENT_ID is empty on the server; Google sign-in would disappear"
  cd "$WORK/frontend"
  export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  local pnpm="pnpm@10.15.0" # the version frontend/Dockerfile uses
  run install corepack "$pnpm" install --frozen-lockfile --ignore-scripts --prefer-offline
  run prisma npx prisma generate --schema=src/prisma/schema.prisma
  run icons npx tsx src/assets/iconify-icons/bundle-icons-css.ts
  # SITEMAP_FRESH: the sitemap is written during this build from the live post list. Without
  # a value of its own the request can be answered with a copy the edge stored before the
  # last blog change (see frontend/src/app/sitemap.ts).
  run build env NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL="$SITE/api" SITEMAP_FRESH="$COMMIT-$(date +%s)" \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID="$google" NEXT_PUBLIC_GLITCHTIP_DSN="$glitchtip" corepack "$pnpm" build
  ok "built"

  mkdir -p "$out"
  cp -R .next/standalone "$out/standalone"
  cp -R .next/static "$out/static"
  cp -R public "$out/public"
  swap_sharp "$out/standalone"
  other=$(find "$out/standalone" \( -name '*.node' -o -name '*.dylib' -o -name '*.so.*' \) -exec file {} + | grep -v 'ELF 64-bit.*x86-64' || true)
  [ -z "$other" ] || fail "the site now has another part built for this Mac, which would not run on the server:
$other"
  run frontend-image docker build --platform linux/amd64 -t "nepsetradingemail-frontend:$COMMIT" -f "$ROOT/scripts/deploy/frontend.Dockerfile" "$out"
  ok "image"
  cd "$ROOT"
}

test_frontend() {
  say "Testing the website image"
  local name="nf-deploy-test-$$" url code picture path
  # The same memory limit as docker-compose.yml. An address that answers nothing
  # stands in for the API, so this can't touch live data.
  docker run -d --name "$name" --platform linux/amd64 -m 1g -p 127.0.0.1::3000 \
    -e INTERNAL_API_URL=http://127.0.0.1:9/api -e API_URL=http://127.0.0.1:9/api/auth \
    -e NEXTAUTH_URL=http://localhost:3000 -e NEXTAUTH_SECRET=deploy-test-only "nepsetradingemail-frontend:$COMMIT" > /dev/null
  url="http://$(docker port "$name" 3000 | head -1)"
  for _ in $(seq 1 60); do curl -s -o /dev/null -m 3 "$url/pricing" && break; sleep 1; done
  picture=$(cd "$WORK/frontend/public" && find images -name '*.png' -size +50k | sort | head -1 | sed 's#/#%2F#g')
  for path in / /pricing /en/login "/_next/image?url=%2F$picture&w=640&q=75"; do
    code=$(curl -s -o /dev/null -m 30 -w '%{http_code}' "$url$path" || true)
    [ "$code" = 200 ] || { docker logs --tail 30 "$name" >&2; fail "$path answered $code"; }
    ok "$path"
  done
  docker rm -f "$name" > /dev/null
}

has backend && build_backend
has frontend && { build_frontend; test_frontend; }

if [ "$BUILD_ONLY" = 1 ]; then
  say "Built and tested, nothing sent"
  for svc in $SERVICES; do echo "  nepsetradingemail-$svc:$COMMIT"; done
  exit 0
fi

say "Sending to the server"
IMAGES=""
for svc in $SERVICES; do IMAGES="$IMAGES nepsetradingemail-$svc:$COMMIT"; done
# shellcheck disable=SC2086 # a list of names
docker save $IMAGES | gzip -1 | on_server 'gunzip | nice -n 10 docker load' | sed 's/^/  /'

remote switch "$DEPLOY_DIR" "$SENDING_OK" "$SERVICES" "$COMMIT" "$(date +%Y%m%d-%H%M%S)" "$SITE"
# shellcheck disable=SC2086
docker rmi $IMAGES > /dev/null 2>&1 || true

say "Deployed $(git rev-parse --short HEAD) successfully"

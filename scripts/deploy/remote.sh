# The half of scripts/deploy.sh that runs on the live server. deploy.sh sends it
# over ssh; don't run it yourself.
#
#   remote.sh check  <dir> <sending-ok> <services>
#   remote.sh switch <dir> <sending-ok> <services> <commit> <stamp> <site>
set -euo pipefail

MODE=$1 DIR=$2 SENDING_OK=$3 SERVICES=$4
KEEP=5 # rollback images and database dumps to keep
BACKUPS=${BACKUPS:-/root/deploy-backups}

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() { printf '\033[31mFAILED: %s\033[0m\n' "$*" >&2; exit 1; }
sql() { docker exec nepse_db sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -v ON_ERROR_STOP=1 -Atc \"$1\""; }

cd "$DIR" || fail "$DIR does not exist on the server"
[ "$(docker inspect nepse_nginx --format '{{.State.Running}}' 2> /dev/null)" = true ] || fail "nepse_nginx is not running on this server -- is it the right one?"

# Restarting the backend stops whatever it is sending. WhatsApp, SMS and Phone SMS
# campaigns carry on afterwards; Telegram and Messenger ones don't.
check_sending() {
  case " $SERVICES " in *" backend "*) ;; *) return 0 ;; esac
  local query="" table busy
  for table in sms wa phone_sms telegram messenger; do
    query="$query${query:+ union all }select '$table: ' || name from ${table}_campaigns where status = 'sending'"
  done
  busy=$(sql "$query") || fail "could not ask the database whether a campaign is being sent"
  [ -z "$busy" ] && return 0
  printf 'Being sent right now:\n%s\n' "$busy" >&2
  [ "$SENDING_OK" = 1 ] || fail "wait until it has finished, or pass --even-if-sending. Nothing was changed"
}

check_checkout() {
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || fail "the server's checkout is not on main"
  [ -z "$(git status --porcelain --untracked-files=no)" ] || fail "files were edited on the server: $(git status --porcelain --untracked-files=no | head -5)"
}

check_sending
check_checkout
[ "$MODE" = check ] && { echo "  ok   nothing is being sent, checkout is clean"; exit 0; }

COMMIT=$5 STAMP=$6 SITE=$7
SWITCHED=""

wait_healthy() {
  local state
  printf '  %s: waiting for healthy' "$1"
  for _ in $(seq 1 60); do
    state=$(docker inspect "nepse_$1" --format '{{.State.Health.Status}}' 2>/dev/null || echo missing)
    [ "$state" = healthy ] && { printf ' ok\n'; return 0; }
    [ "$state" = unhealthy ] && break
    printf '.'; sleep 2
  done
  printf ' %s\n' "$state"
  return 1
}

start() { docker compose up -d --no-build --no-deps "$1" 2>&1 | tail -1; }

roll_back() {
  local svc
  say "Going back to the previous version"
  for svc in $SWITCHED; do
    docker tag "nepsetradingemail-$svc:rollback-$STAMP" "nepsetradingemail-$svc:latest"
    start "$svc" || true
    wait_healthy "$svc" || echo "  $svc: the previous version is not healthy either -- look at it now"
  done
}

# Everything the switch needs has to be here before anything changes.
for svc in $SERVICES; do
  for tag in "$COMMIT" latest; do
    docker image inspect "nepsetradingemail-$svc:$tag" > /dev/null 2>&1 || fail "nepsetradingemail-$svc:$tag is not on the server. Nothing was changed"
  done
done

say "Backing up"
mkdir -p "$BACKUPS/$STAMP"
chmod 700 "$BACKUPS" "$BACKUPS/$STAMP"
git rev-parse HEAD > "$BACKUPS/$STAMP/commit.txt"
(umask 077; docker exec nepse_db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUPS/$STAMP/db.dump")
docker exec -i nepse_db pg_restore -l < "$BACKUPS/$STAMP/db.dump" > /dev/null || fail "the database dump can't be read back. Nothing was changed"
for svc in $SERVICES; do docker tag "nepsetradingemail-$svc:latest" "nepsetradingemail-$svc:rollback-$STAMP"; done
echo "  ok   $BACKUPS/$STAMP"

say "Updating the checkout"
git pull --ff-only -q origin main
[ "$(git rev-parse HEAD)" = "$COMMIT" ] || fail "origin/main moved while building. The site was not changed; run the deploy again"

say "Switching over"
for svc in $SERVICES; do
  docker tag "nepsetradingemail-$svc:$COMMIT" "nepsetradingemail-$svc:latest"
  SWITCHED="$svc $SWITCHED"
  if ! start "$svc" || ! wait_healthy "$svc"; then
    docker logs --tail 30 "nepse_$svc" 2>&1 | cut -c1-200 || true
    roll_back
    fail "$svc did not become healthy, so the previous version is running again"
  fi
done

# nginx finds recreated containers by itself. The reload applies nginx config that
# came with this deploy, and the test before it keeps a bad config from going live.
say "Reloading nginx"
rc=0
if out=$(docker exec nepse_nginx nginx -t 2>&1); then
  docker exec nepse_nginx nginx -s reload 2> /dev/null || rc=1
  if [ "$rc" = 0 ]; then echo "  ok   config test passed"; else echo "  FAIL nginx did not reload"; fi
  sleep 3
else
  printf '%s\n' "$out" | tail -3
  echo "  FAIL the nginx config is broken, so it was not reloaded: nginx keeps running with the old one"
  echo "       Fix it before nginx is next restarted, or every site behind it goes down"
  rc=1
fi

say "Checking the live site"
for path in /api/health / /blog /robots.txt; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 25 "$SITE$path" || true)
  if [ "$code" = 200 ]; then printf '  ok   %s\n' "$path"; else printf '  FAIL %s answered %s\n' "$path" "$code"; rc=1; fi
done
case "$(curl -s --max-time 20 "$SITE/api/health" || true)" in
  *'"status":"ok"'*) echo '  ok   backend reports status ok' ;;
  *) echo '  FAIL backend does not report status ok'; rc=1 ;;
esac

# Only what earlier deploys left: names this script gives, never anything else.
for svc in $SERVICES; do
  docker images "nepsetradingemail-$svc" --format '{{.Tag}}' | grep -E '^rollback-[0-9]{8}-[0-9]{6}$' | sort -r | tail -n +$((KEEP + 1)) \
    | while read -r tag; do docker rmi "nepsetradingemail-$svc:$tag" > /dev/null; done || true
  docker images "nepsetradingemail-$svc" --format '{{.Tag}}' | grep -E '^[0-9a-f]{40}$' \
    | while read -r tag; do docker rmi "nepsetradingemail-$svc:$tag" > /dev/null; done || true
done
find "$BACKUPS" -mindepth 1 -maxdepth 1 -type d -exec basename {} \; | grep -E '^[0-9]{8}-[0-9]{6}$' | sort -r | tail -n +$((KEEP + 1)) \
  | while read -r old; do rm -rf "${BACKUPS:?}/$old"; done || true

echo
echo "To go back to the version before this one, on the server in $DIR:"
for svc in $SERVICES; do echo "  docker tag nepsetradingemail-$svc:rollback-$STAMP nepsetradingemail-$svc:latest"; done
echo "  docker compose up -d --no-build --no-deps $SERVICES"
[ "$rc" = 0 ] || fail "the new version is running, but something above did not pass"

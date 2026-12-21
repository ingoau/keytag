#!/usr/bin/env bash
# Start the test stack in order: proxy → keytag (seeded) → apps wired with keytag's derived client secrets.
set -euo pipefail
cd "$(dirname "$0")"
dc() { docker compose "$@"; }
PORT=18443
ok() { curl -sfk -o /dev/null --resolve "$1:$PORT:127.0.0.1" "https://$1:$PORT$2"; }
wait_for() { # wait_for <what> <cmd…>
	local what=$1 i; shift
	for i in $(seq 1 120); do "$@" && return 0; sleep 1; done
	echo "✗ timed out waiting for $what" >&2
	dc ps >&2; dc logs --tail 50 >&2
	exit 1
}

mkdir -p .state
touch .state/secrets.env

echo "→ proxy, mail, whoami"
dc up -d caddy mailpit whoami
wait_for "Caddy's CA" dc exec -T caddy test -s /data/caddy/pki/authorities/local/root.crt
dc exec -T caddy cat /data/caddy/pki/authorities/local/root.crt > .state/ca.crt.new
mv .state/ca.crt.new .state/ca.crt

echo "→ keytag (production image)"
dc up -d --build keytag
wait_for "keytag" ok id.keytag.localhost /health
dc exec -T keytag node --import tsx /stack/seed.mts

secret() { dc exec -T keytag keytag secret show "$1" | awk '$1 == "client_secret" { print $2 }'; }
GRAFANA=$(secret grafana)
FORGEJO=$(secret forgejo)
BCL=$(secret bcl)
cat > .state/secrets.env <<ENV
GF_AUTH_GENERIC_OAUTH_CLIENT_SECRET=$GRAFANA
BCL_CLIENT_SECRET=$BCL
ENV

echo "→ apps"
dc --profile apps up -d grafana forgejo bcl
dc --profile tools build -q ldap
wait_for "Forgejo" ok git.keytag.localhost /api/healthz
if ! dc exec -T -u git forgejo forgejo admin auth list | grep -qw keytag; then
	dc exec -T -u git forgejo forgejo admin auth add-oauth --name keytag --provider openidConnect \
		--key forgejo --secret "$FORGEJO" --scopes openid --scopes profile --scopes email \
		--auto-discover-url "https://id.keytag.localhost:$PORT/.well-known/openid-configuration"
fi
wait_for "Grafana" ok grafana.keytag.localhost /api/health
wait_for "bcl" ok bcl.keytag.localhost /events
echo "✓ stack is up: https://id.keytag.localhost:$PORT (Chrome resolves *.localhost to this machine)"

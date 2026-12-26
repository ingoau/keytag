# Changelog

All notable changes to keytag are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/) (while at 0.x, a minor release may break things; this file
says so when it does). The release workflow publishes the section for a tag as the GitHub Release notes.
How to upgrade: [Upgrading](https://ingoau.github.io/keytag/getting-started/upgrading/).

## [Unreleased]

### Changed

- **New name: keytag.** The app, CLI, container image, docs site and repository are now called keytag,
  with a new logo: a hand-drawn luggage tag in highlighter yellow. **Breaking for installs from before
  the rename:** the data file, environment variables (`KEYTAG_*`), cookies, request headers, metrics,
  key-derivation labels and client-secret prefix all changed. There is no in-place upgrade: start from
  a fresh data directory, re-enrol authenticator apps and re-issue client secrets.
- **First-run wizard**: creating the first admin's passkey is now its own step, after the account details.

### Added

- **Logo on sign-in and onboarding**: sign-in, consent, enrolment and first-run pages show the keytag logo
  in the header while `branding.name` is unset, and a small "Powered by keytag" line at the bottom once
  it's set. `branding.powered_by: false` hides both. The favicon and the home-screen icon are the new tag.
- **Bookmarks**: `bookmarks:` in config puts a plain link in the launcher, for pages that don't sign in
  through keytag. They take the same `icon`, `category` and `hidden` options as apps; `allowed_groups`
  (default everyone) only decides who sees the tile.
- **Motion**: dialogs fade in while scaling up, menus grow out of what opened them, and moving between
  pages scales in just the page content. Turned off when the system asks for reduced motion.
- **Phone menus are drawers**: the account menu and admin's "More" are now drawers you can swipe down to
  close.

### Fixed

- **Refresh tokens**: apps that ask for `offline_access` without `prompt=consent` now get a refresh token.
  The scope was silently dropped before. People see "Stay connected" on the consent screen once, unless
  the client has `consent: false`.
- **Consent**: agreeing to something new no longer forgets what you agreed to before, so an app that asks
  for different things on different devices doesn't keep asking.
- **Setup checks**: the wizard no longer says "Requests skip the proxy" when you set keytag up through a
  trusted proxy from a different network than the server's.

## [0.1.0] - unreleased

The first release. One container, one SQLite file: clients, groups, permissions, attributes, auth policy
and branding in `config.d/*.yaml`; people, memberships and attribute values in the database, managed in a
passkey-first web UI.

### Added

- **Config as code**: any number of YAML files under `config.d/`, merged, validated with file and line,
  hot-reloaded with a last-good fallback; `keytag plan` shows the diff before it applies; `keytag config migrate`
  for older config versions; optional writable mode with comment-preserving edits from the admin UI.
- **Sign-in**: passkeys (incl. passkeys-only), password + TOTP, email codes, recovery codes, app
  passwords, and upstream sign-in with GitHub or any OIDC provider.
- **Security levels** `basic < mfa < strong` enforced before every login, with step-up, enrolment with a
  grace period, and a sudo window (fresh passkey check) for sensitive admin actions.
- **OpenID Connect provider** (panva's `oidc-provider`): authorization code flow with S256 PKCE, refresh
  tokens, back-channel and RP-initiated logout, derived client secrets (nothing to store). Tested with the
  OpenID Foundation conformance suite (see `docs/conformance.md`).
- **Forward auth** for Caddy, Traefik, nginx and Nginx Proxy Manager (`/verify`), with per-path rules,
  bypass paths and HTTP basic auth with app passwords.
- **LDAP**: a read-only, LLDAP-compatible LDAP(S) server for apps without OIDC.
- **People and groups**: invites, setup links, join requests, delegated group management, attributes,
  webhooks, audit log, live UI over Server-Sent Events.
- **Email**: a persistent outbox; mail is rendered and queued, then sent in the background with retries,
  backoff and a pause when the SMTP server is down. Codes and links waiting in the queue are encrypted and
  never wait longer than a day.
- **Operations**: first-run wizard with proxy/HTTPS/client-IP/hairpin checks, `keytag backup` / `keytag restore`
  (consistent online snapshots), `keytag admin recover`, importers for Authelia, LLDAP and authentik,
  Prometheus metrics, multi-arch image (amd64, arm64) signed with cosign, with SBOM and provenance.

### Changed (from pre-release builds)

- **Breaking: no proxy is trusted by default.** `X-Forwarded-*`, `Forwarded` and `client_ip_header` are
  read only from `server.trusted_proxies`. Pre-release builds trusted loopback and private ranges; add
  `trusted_proxies: [private]` (or your proxy's address) to keep real client IPs and forward auth.
- **Breaking: forward auth fails closed.** `/verify` answers `400` to callers that aren't trusted proxies;
  nginx-style requests read only `X-Original-URL`, others only `X-Forwarded-*`. Update nginx snippets to
  blank `X-Forwarded-Host`/`-Uri` and send `X-Forwarded-Method`.
- keytag's public origin always comes from config (`server.url` and friends), never from request headers.
- Email is sent from the persistent queue; the CLI only queues mail and webhooks, the server sends them.
- `keytag backup` without `--out` writes to `<data dir>/backups/` (it used the working directory, which isn't
  writable in the image). Prefer `keytag backup --out - > file.tar.gz` to get it off the host.
- The data dir is created `0700`, and the database and `master.key` are `0600`; the server and CLI run with
  umask `077`. An unwritable data dir is reported with the `chown` to run.
- The version comes from `package.json`; `KEYTAG_VERSION` overrides it only when set.
- Instances no longer serve `/.well-known/security.txt`; the project's is on the website.
- Webhooks don't follow redirects.
- Changing sign-in methods (passkeys, password, TOTP, recovery codes) needs a sign-in within
  `admin.sudo_window` at the person's usual level.
- Sign out everywhere, sign out other devices, MFA reset and password/passkey resets revoke apps' refresh
  tokens; refresh is refused below the client's level or past its `max_age`.
- Setup links are emailed only to verified (or admin-entered, never-used) addresses; setup and invite
  tokens are redacted from logs and the audit log.

### Fixed

- TOTP and email codes are single-use even under concurrent requests.
- Forward-auth identity headers carry names beyond Latin-1 (as UTF-8) instead of failing.
- LDAP binds are re-checked while open; app-password binds back off per account and address.

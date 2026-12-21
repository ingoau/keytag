---
title: CLI
description: Every keytag command, for scripts and for the moments the UI can't help.
---

The `keytag` command is in the container: `docker exec keytag keytag <command>` (or, from the folder with your
`compose.yaml`, `docker compose exec keytag keytag <command>`). It runs as the image's `node` user and uses the same config and data
directories as the server (`KEYTAG_CONFIG_DIR`, `KEYTAG_DATA_DIR`; `/config/config.d` and `/data` in the image)
and is safe to run while the server is up (except `restore`). Actions that change something are written
to the audit log with the CLI as the actor. `keytag help <command>` prints the options of any command.

## `keytag validate`

Check `config.d` and print problems as `file:line: message (hint)`. Exits `1` when there are errors.

```text
$ keytag validate
/config/config.d/apps.yaml:4: Unknown group "famly" (Did you mean family?)
1 error
$ keytag validate
✓ config is valid · 3 files, 11 clients, 7 groups, 2 forward-auth rules
```

## `keytag plan`

Show what applying the files in `config.d` would change, compared with what is applied, without applying
it. `+` added, `-` removed, `~` changed (with the fields), `>` renamed, `!` a client that would release
new attributes. See [reconcile and plan](/concepts/config-as-code/#reconcile-and-plan).

## `keytag config migrate`

`keytag config migrate [--dry-run]`

Rewrite files written for an older config version, keeping comments. `--dry-run` shows the diff.

## `keytag client add-redirect`

`keytag client add-redirect <id> <uri>`

Allow another redirect URI for a client. It edits the file that defines the client only when
[`config.writable: true`](/concepts/config-as-code/#writable-mode) is set **and** `/config` is mounted
read-write; with the read-only mount from the install guide it prints the exact change to make, and you
edit the YAML yourself.

## `keytag secret show`

`keytag secret show <id>`

Print a client's current secret (audit-logged). For `type: ldap` clients, prints the service account's
bind DN and password instead. Public clients and clients with an external `{ hash: … }` secret have
nothing to show.

## `keytag admin recover`

`keytag admin recover <username> [--ttl <hours>]`

Print a one-time setup link for someone who lost their passkeys, typically an admin locked out of the UI.
Default lifetime 24 hours. Only people with shell access to the container can run it.

## `keytag users list`

`keytag users list [--json]`

List everyone with their status, number of sign-in methods and groups.

## `keytag import`

Import people, emails and group memberships from another identity provider. No passwords or passkeys.
See [Importing people](/guides/importing/).

```text
keytag import authelia <users.yml>
keytag import lldap --url <url> [--user admin] [--password …]     # or LLDAP_PASSWORD
keytag import authentik --url <url> [--token …]                  # or AUTHENTIK_TOKEN
```

Common options: `--dry-run`, `--csv <file>`, `--email`, `--include-disabled`.

## `keytag backup`

`keytag backup [--out <path>]`

A consistent snapshot of the database plus `master.key` (when it lives in the data dir). `--out` takes a
`.tar.gz` / `.tar` file, a directory, or `-` for stdout; without it the archive goes to
`<data dir>/backups/keytag-backup-<date>.tar.gz`, which is inside the volume it backs up. To get it off the
host in one step:

```sh
docker exec keytag keytag backup --out - > keytag-backup.tar.gz
```

See [Back up /data](/getting-started/backups/).

## `keytag restore`

`keytag restore <backup> [--force]`

Put a backup into the data dir. **Stop keytag first.** Refuses a non-empty data dir unless `--force` (a
`backups/` folder alone doesn't count); checks the backup's integrity and schema version before touching
anything. See [Restoring](/getting-started/backups/#restoring).

## `keytag keys rotate`

Start signing tokens with a new key. Old keys stay published in the JWKS for two days so tokens already
issued keep validating. A running keytag picks the new key up on its next restart or config change.

## `keytag version`

Print the version.

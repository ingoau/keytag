---
title: Back up /data
description: What to back up, how to take a consistent snapshot, and how to restore it.
---

Everything keytag knows lives in two places:

- **`config.d/`**: your YAML. Keep it in git or back it up like any other config.
- **`/data`** (`KEYTAG_DATA_DIR`): `keytag.db` (people, groups, passkeys, sessions, audit log, client secret
  generations, OIDC signing keys) and `master.key`.

`master.key` is the root of every secret keytag derives or encrypts: client secrets, TOTP secrets, webhook
secrets, LDAP service passwords, cookies. Restore the database with a *different* key and every client
secret changes and encrypted factors stop working. Back the key up with the database, or keep it outside
`/data` with `KEYTAG_MASTER_KEY_FILE` (e.g. a Docker secret) and back that up separately.

## Taking a backup

Write the archive straight to the host, outside the Docker volume:

```sh
docker exec keytag keytag backup --out - > keytag-backup-$(date +%F).tar.gz
```

(From the folder with your `compose.yaml`: `docker compose exec -T keytag keytag backup --out - > …`. The `-T`
matters: without it Compose allocates a terminal and corrupts the binary output.)

`keytag backup` uses SQLite's online backup API, so it is consistent and safe while keytag is running. The
archive holds `keytag.db`, `master.key` (only when the key lives in the data dir) and a small `backup.json`
manifest. `--out` also takes a `.tar.gz` / `.tar` file or a directory *inside the container*. Without
`--out` it writes to `/data/backups/`, which is handy for a quick snapshot before an upgrade, but it is
**inside the same volume** it backs up, `master.key` included: it doesn't survive losing the volume or the
host, and anyone who can read the volume can read every backup. Copy those off the host
(`docker cp keytag:/data/backups/<file> .`) or use `--out -` as above.

:::caution
The archive can decrypt everything: store it like a password database (encrypted, off the host). Don't
copy `keytag.db` with `cp` while keytag runs; the write-ahead log (`keytag.db-wal`) may hold recent changes.
:::

To schedule it, run the same command from cron or a systemd timer on the host, then hand the file to
whatever already backs up the host (restic, borg, …).

## Restoring

1. Stop keytag. Restoring under a running server is not supported.

   ```sh
   docker compose stop keytag
   ```

2. Restore into the data volume, with a one-off container that mounts the backup file:

   ```sh
   docker compose run --rm --no-deps -v "$PWD/keytag-backup.tar.gz:/restore.tar.gz:ro" \
     keytag keytag restore --force /restore.tar.gz
   ```

   `keytag restore` refuses a data dir that already has files; `--force` replaces the database (and
   `master.key`, if the backup has one). On a new host, run the same command without `--force` before
   the first `docker compose up`; Compose creates the volume. Before touching the data dir, `restore` runs
   SQLite's integrity check on the backup and refuses one from a newer keytag than the one running.
3. If the backup has no `master.key` (you use `KEYTAG_MASTER_KEY` or `KEYTAG_MASTER_KEY_FILE`), make sure that
   variable holds the same key as when the backup was taken.
4. Start keytag. It applies any newer database migrations on start.

   ```sh
   docker compose start keytag
   ```

After a restore, people stay signed in (sessions are in the database), passkeys and TOTP keep working,
and client secrets are identical, so apps don't need reconfiguring. Changes made after the backup are
lost: people who signed up later need inviting again, and factors added later are gone.

## Restore drill

Try it once before you need it. This restores a fresh backup into a scratch volume and reads it back with
the same image and config, without touching the running instance. Run it in the folder with your
`compose.yaml` (so `./config` is your config):

```sh
docker exec keytag keytag backup --out - > drill.tar.gz
docker volume create keytag-drill
docker run --rm -v keytag-drill:/data -v "$PWD/drill.tar.gz:/drill.tar.gz:ro" \
  ghcr.io/ingoau/keytag keytag restore /drill.tar.gz
docker run --rm -v keytag-drill:/data -v "$PWD/config:/config:ro" ghcr.io/ingoau/keytag keytag users list
docker run --rm -v keytag-drill:/data -v "$PWD/config:/config:ro" ghcr.io/ingoau/keytag keytag secret show <client>
docker volume rm keytag-drill && rm drill.tar.gz
```

The people list and the client secret should match `docker exec keytag keytag users list` and
`docker exec keytag keytag secret show <client>` on the live instance. (`secret show` is audit-logged.)

Mount the scratch volume at `/data`, as above: a new volume mounted there starts out owned by the
image's `node` user (uid 1000), so `restore` can write to it. Mounted anywhere else it is owned by root
and `restore` fails with `EACCES`. The same goes for a host folder instead of a volume: create it and
`sudo chown -R 1000:1000` it first. And use your volume's real name if you need it: Compose prefixes
volume names with the project name (`docker volume ls`, e.g. `compose_keytag-data` for the example stack).

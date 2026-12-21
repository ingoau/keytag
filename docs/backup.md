# Backup and restore

Moved to the documentation site:
[Back up /data](https://ingoau.github.io/keytag/getting-started/backups/)
(source: [`site/src/content/docs/getting-started/backups.md`](../site/src/content/docs/getting-started/backups.md)).

In short: `docker exec keytag keytag backup --out - > keytag-backup.tar.gz` writes a consistent snapshot of the
database and `master.key` to a file on the host. Store it like a password database.

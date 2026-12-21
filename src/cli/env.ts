// Set before anything imports the logger: the CLI only wants warnings and errors in its output.
process.env.KEYTAG_LOG_LEVEL ??= 'warn';
// Files the CLI makes (the database, backups) are private to the user keytag runs as.
process.umask(0o077);

// The first-run wizard on its own dev instance: empty config.d and database, then account and
// passkey as separate steps.
import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gotoOk, stopServer, virtualAuthenticator } from './helpers';

const PORT = Number(process.env.KEYTAG_E2E_WIZARD_PORT ?? 5195);
const BASE = `http://localhost:${PORT}`;

let dir: string;
let server: ChildProcess | undefined;

const log = () => fs.readFileSync(path.join(dir, 'server.log'), 'utf8');

function users(): { username: string; name: string; passkeys: number }[] {
	const db = new Database(path.join(dir, 'data', 'keytag.db'), { readonly: true });
	try {
		return db
			.prepare(
				'SELECT username, name, (SELECT count(*) FROM passkeys p WHERE p.user_id = u.id) AS passkeys FROM users u'
			)
			.all() as { username: string; name: string; passkeys: number }[];
	} finally {
		db.close();
	}
}

// A fresh dev instance can reload a page under the test (dependency optimisation); one retry.
test.describe.configure({ retries: 1 });

test.beforeAll(async () => {
	test.setTimeout(120_000);
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keytag-e2e-wizard-'));
	fs.mkdirSync(path.join(dir, 'config.d'));
	const out = fs.openSync(path.join(dir, 'server.log'), 'a');
	server = spawn('npx', ['vite', 'dev', '--bypass-lock', '--port', String(PORT)], {
		env: {
			...process.env,
			KEYTAG_CONFIG_DIR: path.join(dir, 'config.d'),
			KEYTAG_DATA_DIR: path.join(dir, 'data'),
			KEYTAG_DEV_URL: BASE
		},
		stdio: ['ignore', out, out],
		detached: true
	});
	await expect
		.poll(
			async () => {
				await fetch(`${BASE}/health`).catch(() => {});
				return log();
			},
			{ timeout: 100_000 }
		)
		.toContain('/setup?token=');
});

test.afterAll(async () => {
	await stopServer(server);
	if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

test('welcome → account → passkey → checks', async ({ page, context }) => {
	test.setTimeout(180_000);
	await virtualAuthenticator(context, page);
	const title = (name: string | RegExp) => page.getByRole('heading', { level: 1, name });
	// Generous: a fresh dev instance compiles each route on first use.
	const slow = { timeout: 30_000 };

	await gotoOk(page, /(https?:\/\/\S+\/setup\?token=\S+)/.exec(log())![1]);
	await page.waitForLoadState('networkidle');
	await page.fill('#name', 'Wolf Lab');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(title('Now, you')).toBeVisible(slow);

	// No passkey before the account is filled in.
	await gotoOk(page, `${BASE}/setup?step=passkey`);
	await expect(page).toHaveURL(/step=account/);
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('button', { name: 'Create passkey' })).toHaveCount(0);

	// The username is suggested from the name, once the page has hydrated.
	await expect(async () => {
		await page.fill('#fullname', '');
		await page.fill('#fullname', 'Robin Hill');
		await expect(page.locator('#username')).toHaveValue('robin', { timeout: 500 });
	}).toPass(slow);
	await page.fill('#username', 'x');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(page.getByRole('alert')).toBeVisible();
	await page.fill('#username', 'robin');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(title('Make your passkey')).toBeVisible(slow);
	await expect(page.getByText('@robin')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
	// The account is made on this step, not before.
	expect(users()).toEqual([]);

	// The details survive a reload, and can still change.
	await page.reload();
	await page.waitForLoadState('networkidle');
	await page.getByRole('link', { name: 'Back' }).click();
	await expect(page.locator('#fullname')).toHaveValue('Robin Hill');
	// A rejected edit stays here with its error, even though there are details to go on with.
	await page.fill('#username', 'x');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(page.getByRole('alert')).toBeVisible();
	await expect(title('Now, you')).toBeVisible();
	await expect(page.locator('#username')).toHaveValue('x');
	await page.fill('#username', 'rob');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(page.getByText('@rob', { exact: true })).toBeVisible();

	// Opening the wizard again picks up at the passkey.
	await gotoOk(page, `${BASE}/setup`);
	await page.waitForLoadState('networkidle');

	// The passkey is saved but the last request fails: trying again finishes, without a second one.
	await page.route(/\/finishAccount/, (r) => r.abort(), { times: 1 });
	await page.getByRole('button', { name: 'Create passkey' }).click();
	await expect(page.getByRole('alert')).toBeVisible(slow);
	await page.getByRole('button', { name: 'Create passkey' }).click();
	await expect(page.getByText('Passkey saved')).toBeVisible(slow);
	expect(users()).toEqual([{ username: 'rob', name: 'Robin Hill', passkeys: 1 }]);

	await page.getByRole('link', { name: 'Continue' }).click();
	await expect(title('Checking your plumbing')).toBeVisible(slow);
});

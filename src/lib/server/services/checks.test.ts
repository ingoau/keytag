// The wizard's client IP check, end to end: raw layer → locals → GET /setup/checks.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ADMINS } from '../config/test-helpers.ts';
import { handleRaw } from '../http.ts';
import type { Runtime } from '../runtime.ts';
import { locals } from '../web/locals.ts';
import { fakeEvent, testRt } from '../web/test-rt.ts';
import { GET } from '../../../routes/setup/checks/+server.ts';
import type { Check } from './checks.ts';

vi.mock('../web/wizard.ts', () => ({
	wizardAccess: async () => ({ kind: 'wizard', adminDone: true })
}));

const PROXY = '172.18.0.5';
const BROWSER = '198.51.100.7';
const SERVER = '203.0.113.20';

const makeRt = (proxies = '') =>
	testRt({
		'keytag.yaml': `version: 1\nserver:\n  url: http://localhost:5173\n${proxies}`,
		'groups.yaml': ADMINS
	});
const trusting = () => makeRt(`  trusted_proxies: [${PROXY}]\n`);

async function arrive(rt: Runtime, peer: string, headers: Record<string, string>, url: string) {
	const req = {
		url,
		method: 'GET',
		headers: { host: 'localhost:5173', ...headers },
		socket: { remoteAddress: peer }
	} as unknown as IncomingMessage;
	const res = { on() {}, writeHead() {}, end() {}, getHeader() {} } as unknown as ServerResponse;
	await handleRaw(rt, req, res);
	return req.headers as Record<string, string>;
}

/** Runs the wizard's checks; `during` lands while they run, in place of the hairpin fetch. */
async function ipCheck(
	rt: Runtime,
	peer: string,
	headers: Record<string, string> = {},
	during: () => Promise<unknown> = async () => {}
): Promise<Check> {
	const fetched = vi.fn(async () => {
		await during();
		return Response.json({ issuer: 'http://localhost:5173' });
	});
	vi.stubGlobal('fetch', fetched);
	const seen = await arrive(rt, peer, headers, '/setup/checks');
	const event = Object.assign(fakeEvent(rt), {
		request: new Request('http://localhost:5173/setup/checks', { headers: seen })
	});
	await locals(rt, event);
	const res = await GET(event as unknown as Parameters<typeof GET>[0]);
	expect(fetched).toHaveBeenCalledOnce();
	const { checks } = (await res.json()) as { checks: Check[] };
	return checks.find((c) => c.key === 'ip')!;
}

afterEach(() => vi.unstubAllGlobals());

describe('client IP check', () => {
	it('judges the wizard’s request when another one arrives while the checks run', async () => {
		const rt = trusting();
		const check = await ipCheck(rt, PROXY, { 'x-forwarded-for': BROWSER }, () =>
			arrive(rt, PROXY, { 'x-forwarded-for': SERVER }, '/health')
		);
		expect(check).toMatchObject({
			state: 'ok',
			detail: `We see ${BROWSER} · proxy ${PROXY} is trusted`
		});
	});

	it('isn’t put off by someone else’s untrusted headers', async () => {
		const rt = trusting();
		const check = await ipCheck(rt, PROXY, { 'x-forwarded-for': BROWSER }, () =>
			arrive(rt, '172.18.0.9', { 'x-forwarded-for': SERVER }, '/signin')
		);
		expect(check.state).toBe('ok');
	});

	it('warns about an untrusted proxy, naming the one the wizard came through', async () => {
		const rt = makeRt();
		const check = await ipCheck(rt, PROXY, { 'x-forwarded-for': BROWSER }, () =>
			arrive(rt, '172.18.0.9', { 'x-forwarded-for': SERVER }, '/signin')
		);
		expect(check).toMatchObject({ state: 'warn', title: 'Your proxy isn’t trusted yet' });
		expect(check.detail).toContain(PROXY);
		expect(check.code).toContain(`trusted_proxies: [${PROXY}]`);
	});

	it('still mentions an untrusted proxy when the wizard is opened directly', async () => {
		const rt = makeRt();
		const check = await ipCheck(rt, '192.168.1.30', {}, () =>
			arrive(rt, PROXY, { 'x-forwarded-for': SERVER }, '/signin')
		);
		expect(check).toMatchObject({ state: 'warn', title: 'Your proxy isn’t trusted yet' });
		expect(check.code).toContain(PROXY);
	});

	it('says there is no proxy yet on a direct private connection', async () => {
		expect(await ipCheck(makeRt(), '192.168.1.30')).toMatchObject({
			state: 'off',
			title: 'No proxy in front yet'
		});
	});

	it('warns on a direct connection from a public address, whatever it claims', async () => {
		// Made-up internal headers are dropped, so they can't pass for a proxy.
		const claims = { 'x-keytag-via-proxy': '1', 'x-keytag-peer': PROXY };
		expect(await ipCheck(trusting(), BROWSER, claims)).toMatchObject({
			state: 'warn',
			title: 'Requests skip the proxy'
		});
	});
});

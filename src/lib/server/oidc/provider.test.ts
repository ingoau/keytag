import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { decodeJwt } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientSecret, oidc, rebuildProvider } from './provider.ts';
import { testRt } from '../web/test-rt.ts';

const rt = testRt({
	'clients.yaml': `
version: 1
server: { url: https://id.example }
clients:
  app:
    redirect_uris: [https://app.example/cb]
    allowed_groups: ['*']
  limited:
    redirect_uris: [https://app.example/cb]
    allowed_groups: ['*']
    scopes: [openid, profile]
`
});
let server: http.Server;
let base: string;

beforeAll(async () => {
	await rebuildProvider(rt);
	server = http.createServer(oidc(rt)!.callback).listen(0, '127.0.0.1');
	await new Promise((r) => server.once('listening', r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/oidc`;
});
afterAll(() => void server.close());

const params = (client_id: string, extra: Record<string, string> = {}) =>
	new URLSearchParams({
		client_id,
		response_type: 'code',
		redirect_uri: 'https://app.example/cb',
		scope: 'openid profile offline_access',
		...extra
	});

const https = { 'x-forwarded-proto': 'https' };

/** The scope our sign-in and consent pages get to see. */
async function scopeSeen(query: URLSearchParams, method = 'GET') {
	const res = await (method === 'POST'
		? fetch(`${base}/auth`, { method, body: query, headers: https, redirect: 'manual' })
		: fetch(`${base}/auth?${query}`, { headers: https, redirect: 'manual' }));
	const uid = /^\/interaction\/(.+)$/.exec(res.headers.get('location') ?? '')![1];
	return (await oidc(rt)!.provider.Interaction.find(uid))!.params.scope;
}

/** Pushes an authorization request; returns its request_uri. */
async function push(body: URLSearchParams): Promise<string> {
	const secret = await clientSecret(rt, rt.config.clients.get('app')!);
	const res = await fetch(`${base}/par`, {
		method: 'POST',
		headers: { ...https, authorization: `Basic ${btoa(`app:${secret}`)}` },
		body
	});
	return ((await res.json()) as { request_uri: string }).request_uri;
}

describe('offline_access', () => {
	it('is kept with or without prompt=consent', async () => {
		expect(await scopeSeen(params('app'))).toBe('openid profile offline_access');
		expect(await scopeSeen(params('app', { prompt: 'consent' }))).toBe(
			'openid profile offline_access'
		);
		expect(await scopeSeen(params('app'), 'POST')).toBe('openid profile offline_access');
	});

	it('is kept in a pushed authorization request', async () => {
		const request_uri = await push(params('app'));
		expect(await scopeSeen(new URLSearchParams({ client_id: 'app', request_uri }))).toBe(
			'openid profile offline_access'
		);
	});

	it('is not added when the app did not ask or may not have it', async () => {
		expect(await scopeSeen(params('app', { scope: 'openid profile' }))).toBe('openid profile');
		expect(await scopeSeen(params('limited'))).toBe('openid profile');
	});

	it('stays dropped for prompt=none, which cannot ask', async () => {
		const id = (await push(params('app', { prompt: 'none' }))).split(':').pop()!;
		const pushed = await oidc(rt)!.provider.PushedAuthorizationRequest.find(id);
		expect(decodeJwt(pushed!.request).scope).toBe('openid profile');
	});
});

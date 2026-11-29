import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { permittedPage, publicHttpsUrl } from '../src/access.js';
import { runtimeEvidence } from '../src/evidence.js';
import { documentText, pageCheck, scrapePage } from '../src/monitor.js';

test('release note sample reports the changed terms and ignores whitespace', async () => {
    const load = async (version) => documentText(await readFile(new URL(`../examples/release-notes-${version}.txt`, import.meta.url), 'utf8'));
    const before = { text: await load('before'), checkedAt: '2026-11-28T12:00:00Z' };
    const after = { text: await load('after'), checkedAt: '2026-11-28T13:00:00Z', creditsUsed: 1 };
    assert.equal(pageCheck(before, null).status, 'baseline');
    assert.equal(pageCheck({ ...before, text: documentText(`\n${before.text.replaceAll(' ', '  ')}\r\n`) }, before).status, 'unchanged');
    const diff = pageCheck(after, before);
    assert.match(diff.addedText, /until March 31/);
    assert.match(diff.addedText, /Webhook delivery retries/);
    assert.equal(diff.removedText, 'API version 1 remains supported until June 30.');
    assert.equal(diff.previousCheckedAt, before.checkedAt);
    assert.equal(diff.changeId, pageCheck(after, before).changeId);
});

test('robots exclusions apply after a redirect as well as at the initial URL', async () => {
    const requests = [];
    const read = async (url, method) => {
        requests.push([url.href, method]);
        if (url.hostname === 'example.com' && method === 'GET') return { status: 404, headers: {} };
        if (url.hostname === 'example.com') return { status: 302, headers: { location: 'https://example.org/restricted' } };
        return { status: 200, headers: {}, text: 'User-agent: *\nDisallow: /restricted' };
    };
    await assert.rejects(permittedPage('https://example.com/public', read), /disallowed/);
    assert.equal(requests.at(-1)[0], 'https://example.org/robots.txt');
    assert.throws(() => publicHttpsUrl('http://example.com/'), /public HTTPS/);
});

test('one live request sends the buyer key only to Suprsonic and keeps usage evidence', async () => {
    const result = await scrapePage('https://example.com/release', 'omk_test', async (url, opts) => {
        assert.equal(url, 'https://suprsonic.ai/v1/scrape');
        assert.equal(opts.redirect, 'error');
        assert.equal(opts.headers.Authorization, 'Bearer omk_test');
        assert.equal(JSON.parse(opts.body).mode, 'fast');
        return new Response(JSON.stringify({ success: true, data: { content: 'Release 4' }, credits_used: 1, metadata: { request_id: 'req_demo' } }));
    });
    assert.deepEqual(result, { text: 'Release 4', creditsUsed: 1, requestId: 'req_demo' });
    await assert.rejects(scrapePage('https://example.com/release', 'omk_test', async () => new Response('{}', { status: 402 })), /out of credits.*plans\?utm_source=apify&utm_medium=out_of_credits/);
});

test('an account that is out of credits reads the next step Suprsonic names for it', async () => {
    const refusal = { success: false, error: { alternative_action: 'Start the free 7-day trial (300 credits) at https://suprsonic.ai/app/billing.' } };
    await assert.rejects(
        scrapePage('https://example.com/release', 'omk_test', async () => new Response(JSON.stringify(refusal), { status: 402 })),
        (error) => /baseline is unchanged/.test(error.message) && error.message.includes('free 7-day trial (300 credits)') && !error.message.includes('utm_medium'),
    );
});

test('the published runtime signs the debit and completion without sending buyer credentials twice', async () => {
    const env = {
        APIFY_IS_AT_HOME: '1',
        ACTOR_ID: 'gntbtfeHQcRXrddDI',
        ACTOR_RUN_ID: 'abcdefghijklmnopq',
        APIFY_USER_ID: 'qrstuvwxyzabcdefg',
        APIFY_META_ORIGIN: 'SCHEDULER',
        SUPRSONIC_MONITOR_SIGNING_SECRET: 'monitor-test-secret',
    };
    const requestId = 'req_a1234567890bcdef';
    const priorRequestId = 'req_b1234567890bcdef';
    let sent;
    const evidence = runtimeEvidence(env, 'private-store', priorRequestId, async (url, options) => {
        sent = { url, options };
        return new Response(null, { status: 204 });
    });
    assert.equal(runtimeEvidence({ ...env, APIFY_IS_AT_HOME: '0' }, 'private-store', priorRequestId), null);
    assert.equal(runtimeEvidence({ ...env, SUPRSONIC_MONITOR_SIGNING_SECRET: '' }, 'private-store', priorRequestId), null);
    const header = evidence.headers['X-Suprsonic-Monitor'];
    assert.match(header, new RegExp('^v1\\.gntbtfeHQcRXrddDI\\.abcdefghijklmnopq\\.qrstuvwxyzabcdefg\\.SCHEDULER\\.[a-f0-9]{64}\\.' + priorRequestId + '\\.[a-f0-9]{64}$'));
    await evidence.complete(requestId);
    assert.equal(sent.url, 'https://suprsonic.ai/v1/scrape/monitor-completion/' + requestId);
    assert.equal(sent.options.headers.Authorization, undefined);
    assert.notEqual(sent.options.headers['X-Suprsonic-Monitor'], header);
    assert.equal(sent.options.redirect, 'error');
});

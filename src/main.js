import { readFile } from 'node:fs/promises';
import { Actor } from 'apify';
import { permittedPage, publicHttpsUrl } from './access.js';
import { runtimeEvidence } from './evidence.js';
import { documentText, fingerprint, pageCheck, scrapePage } from './monitor.js';

function newestFirstKey(checkedAt) {
    const order = String(9_999_999_999_999 - Date.parse(checkedAt)).padStart(13, '0');
    return `snapshot-${order}-${Actor.getEnv().actorRunId}`;
}

await Actor.main(async () => {
    const input = await Actor.getInput() ?? {};
    const mode = input.mode ?? 'sample';
    if (mode === 'sample' || mode === 'sample-pricing') {
        const sample = mode === 'sample-pricing' ? 'pricing' : 'release-notes';
        const load = async (version) => documentText(await readFile(new URL(`../examples/${sample}-${version}.txt`, import.meta.url), 'utf8'));
        const current = { checkedAt: new Date().toISOString(), creditsUsed: 0, requestId: null, text: await load('after') };
        const diff = pageCheck(current, { checkedAt: null, text: await load('before') });
        await Actor.pushData({ ...diff, source: 'sample', changeId: null });
        return;
    }

    let url;
    try {
        if (mode !== 'monitor') throw new Error('Choose a sample or live monitor mode.');
        const key = typeof input.suprsonicApiKey === 'string' ? input.suprsonicApiKey.trim() : '';
        if (!key.startsWith('omk_')) throw new Error('Add your own Suprsonic API key before monitoring a live page.');
        const monitorName = String(input.monitorName ?? 'default').trim().toLowerCase();
        if (!monitorName || monitorName.length > 80) throw new Error('Use a monitor name between 1 and 80 characters.');
        url = publicHttpsUrl(input.url).href;
        const source = await permittedPage(url);
        const checkedAt = new Date().toISOString();

        // One named store per watch in the caller's Apify account. Newest keys sort first and writes never
        // replace another run's observation. Overlapping runs can emit the same changeId for the same change.
        const watch = fingerprint(JSON.stringify([monitorName, url])).slice(0, 32);
        const store = await Actor.openKeyValueStore(`suprsonic-web-monitor-${watch}`);
        const records = Actor.apifyClient.keyValueStore(store.id);
        const snapshotKey = newestFirstKey(checkedAt);
        const { items } = await records.listKeys({ prefix: 'snapshot-', limit: 8 });
        const previousKey = items.find((item) => item.key > snapshotKey)?.key;
        const previous = previousKey ? await store.getValue(previousKey) : null;
        const evidence = runtimeEvidence(process.env, store.id, previous?.requestId);
        const current = { ...await scrapePage(source.href, key, fetch, evidence?.headers), checkedAt, url: source.href };
        const result = pageCheck(current, previous);
        await Actor.pushData({ ...result, source: 'live', monitorName });
        await store.setValue(snapshotKey, { checkedAt, text: current.text, requestId: current.requestId ?? null });

        // Prune only older keys this run actually read. Keep the newest previous observation as well.
        const oldKeys = items.filter((item) => item.key > snapshotKey).slice(1);
        for (const { key: oldKey } of oldKeys) await store.setValue(oldKey, null);
        await evidence?.complete(current.requestId);
    } catch (error) {
        const summary = error instanceof Error ? error.message : 'The monitor stopped before saving a result.';
        await Actor.pushData({ status: 'error', source: 'live', url, checkedAt: new Date().toISOString(), summary });
        throw new Error(summary);
    }
});

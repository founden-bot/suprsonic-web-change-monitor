import { createHmac } from 'node:crypto';
import { fingerprint } from './monitor.js';

const HEADER = 'X-Suprsonic-Monitor';
const ALPHANUMERIC_ID = /^[A-Za-z0-9]{17}$/;
const REQUEST_ID = /^req_[0-9a-f]{16}$/;
const COMPLETION_URL = 'https://suprsonic.ai/v1/scrape/monitor-completion/';

export function runtimeEvidence(env, watchStoreId, previousRequestId, fetchReport = fetch) {
    const secret = env.SUPRSONIC_MONITOR_SIGNING_SECRET;
    const ids = [env.ACTOR_ID, env.ACTOR_RUN_ID, env.APIFY_USER_ID];
    if (env.APIFY_IS_AT_HOME !== '1' || !secret || !ids.every((id) => ALPHANUMERIC_ID.test(id ?? ''))) return null;

    const origin = /^[A-Z_]{1,24}$/.test(env.APIFY_META_ORIGIN ?? '') ? env.APIFY_META_ORIGIN : 'UNKNOWN';
    const previous = REQUEST_ID.test(previousRequestId ?? '') ? previousRequestId : '-';
    const claim = ['v1', ...ids, origin, fingerprint(watchStoreId), previous].join('.');
    const signedHeader = (action) => ({
        [HEADER]: claim + '.' + createHmac('sha256', secret).update(action + '|' + claim).digest('hex'),
    });
    return {
        headers: signedHeader('debit'),
        async complete(requestId) {
            if (!REQUEST_ID.test(requestId ?? '')) return;
            try {
                const response = await fetchReport(COMPLETION_URL + requestId, {
                    method: 'POST',
                    headers: signedHeader('complete:' + requestId),
                    redirect: 'error',
                    signal: AbortSignal.timeout(4_000),
                });
                if (!response.ok) console.warn('Could not record the monitor receipt (HTTP ' + response.status + ').');
            } catch {
                console.warn('Could not record the monitor receipt.');
            }
        },
    };
}

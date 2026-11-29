import { createHash } from 'node:crypto';
import { diffLines } from 'diff';

const MAX_TEXT_LENGTH = 200_000;
const MAX_DIFF_LENGTH = 8_000;

export function fingerprint(value) {
    return createHash('sha256').update(value).digest('hex');
}

export function documentText(value) {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Suprsonic returned no readable text. The baseline is unchanged.');
    if (value.length > MAX_TEXT_LENGTH) throw new Error('This page is too large to compare accurately. Use a shorter public source.');
    return value.replaceAll('\r\n', '\n').replaceAll('\r', '\n')
        .split('\n').map((line) => line.trim().replace(/[\t ]+/g, ' ')).filter(Boolean).join('\n');
}

export function pageCheck(current, previous) {
    const { url, checkedAt, creditsUsed, requestId, text } = current;
    const base = { url, checkedAt, creditsUsed, requestId, previousCheckedAt: previous?.checkedAt ?? null };
    if (!previous) return { ...base, status: 'baseline', summary: 'First successful check. Baseline saved.' };
    if (text === previous.text) return { ...base, status: 'unchanged', summary: 'No text changed since the last successful check.' };

    const differences = diffLines(`${previous.text}\n`, `${text}\n`, { timeout: 1_000 });
    if (!differences) throw new Error('The text changed, but the comparison exceeded its time limit. The previous baseline is retained.');
    const added = differences.filter((part) => part.added);
    const removed = differences.filter((part) => part.removed);
    const addedText = added.map((part) => part.value.trimEnd()).join('\n');
    const removedText = removed.map((part) => part.value.trimEnd()).join('\n');
    const addedLines = added.reduce((count, part) => count + part.count, 0);
    const removedLines = removed.reduce((count, part) => count + part.count, 0);
    return {
        ...base,
        status: 'changed',
        changeId: fingerprint(JSON.stringify([url, previous.checkedAt, previous.text, text])),
        summary: `${addedLines} ${addedLines === 1 ? 'line' : 'lines'} added, ${removedLines} removed.`,
        addedLines,
        removedLines,
        addedText: addedText.slice(0, MAX_DIFF_LENGTH),
        removedText: removedText.slice(0, MAX_DIFF_LENGTH),
        diffTruncated: Math.max(addedText.length, removedText.length) > MAX_DIFF_LENGTH,
    };
}

const PLANS_URL = 'https://suprsonic.ai/plans?utm_source=apify&utm_medium=out_of_credits&utm_campaign=web-change-monitor';

// The scheduled check that runs out of credits is where a monitor either becomes a paid plan or goes quiet. Suprsonic's
// refusal already says what is true of this account (its trial, its next plan, its refill day), so the buyer reads that
// step, and the plans page when the refusal carried none.
export function outOfCreditsMessage(payload) {
    const step = typeof payload?.error?.alternative_action === 'string' ? payload.error.alternative_action.trim().slice(0, 400) : '';
    return `This Suprsonic account is out of credits, so this check did not run and your saved baseline is unchanged. ${step || `Choose a plan with API credits: ${PLANS_URL}`} Then run the task again; scheduled checks continue from the same baseline.`;
}

export async function scrapePage(url, key, fetchPage = fetch, monitorHeaders = {}) {
    const response = await fetchPage('https://suprsonic.ai/v1/scrape', {
        method: 'POST',
        headers: { ...monitorHeaders, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, mode: 'fast', output: 'markdown', main_content_only: true }),
        redirect: 'error',
        signal: AbortSignal.timeout(45_000),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 402) throw new Error(outOfCreditsMessage(payload));
    if (response.status === 401 || response.status === 403) throw new Error('Suprsonic did not accept this API key. Check the key in your Suprsonic account.');
    if (!response.ok || payload.success !== true) throw new Error('Suprsonic could not read this page. Its previous baseline is retained.');
    return { text: documentText(payload.data?.content), creditsUsed: payload.credits_used, requestId: payload.metadata?.request_id };
}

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

export async function scrapePage(url, key, fetchPage = fetch) {
    const response = await fetchPage('https://suprsonic.ai/v1/scrape', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, mode: 'fast', output: 'markdown', main_content_only: true }),
        redirect: 'error',
        signal: AbortSignal.timeout(45_000),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 402) throw new Error('This Suprsonic account is out of credits. Choose a plan with API credits and run again.');
    if (response.status === 401 || response.status === 403) throw new Error('Suprsonic did not accept this API key. Check the key in your Suprsonic account.');
    if (!response.ok || payload.success !== true) throw new Error('Suprsonic could not read this page. Its previous baseline is retained.');
    return { text: documentText(payload.data?.content), creditsUsed: payload.credits_used, requestId: payload.metadata?.request_id };
}

import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import robotsParser from 'robots-parser';

const USER_AGENT = 'SuprsonicMonitor/1.0';
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const ROBOTS_MAX_BYTES = 512 * 1024;

export function publicHttpsUrl(input) {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.port || url.username || url.password
        || !url.hostname.includes('.') || isIP(url.hostname) || url.hostname.endsWith('.')) {
        throw new Error('Enter a public HTTPS page URL without credentials, an IP address, or a custom port.');
    }
    url.hash = '';
    return url;
}

async function publicRequest(url, method) {
    const addresses = await lookup(url.hostname, { all: true });
    if (!addresses.length || addresses.some(({ address }) => ipaddr.process(address).range() !== 'unicast')) {
        throw new Error('This URL does not resolve exclusively to public addresses.');
    }
    const pinned = addresses.find(({ family }) => family === 4) ?? addresses[0];
    return await new Promise((resolve, reject) => {
        const req = request(url, {
            method,
            family: pinned.family,
            lookup: (_hostname, options, callback) => options.all
                ? callback(null, [pinned]) : callback(null, pinned.address, pinned.family),
            headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'identity' },
            signal: AbortSignal.timeout(8_000),
        }, (res) => {
            const chunks = [];
            let bytes = 0;
            res.on('error', reject);
            res.on('data', (chunk) => {
                bytes += chunk.length;
                if (bytes > ROBOTS_MAX_BYTES) res.destroy(new Error('The robots.txt response is too large.'));
                else chunks.push(chunk);
            });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('error', reject);
        req.end();
    });
}

async function readRobots(origin, read) {
    let url = new URL('/robots.txt', origin);
    for (let hop = 0; hop <= 5; hop += 1) {
        const response = await read(url, 'GET');
        if (response.status === 404 || response.status === 410) return null;
        if (REDIRECTS.has(response.status) && response.headers.location) {
            url = publicHttpsUrl(new URL(response.headers.location, url));
            continue;
        }
        if (response.status !== 200 || response.headers['content-encoding']) break;
        return robotsParser(url.href, response.text);
    }
    throw new Error('Could not confirm this site’s robots.txt policy. The page was not retrieved.');
}

export async function permittedPage(input, read = publicRequest) {
    let url = publicHttpsUrl(input);
    const rulesByOrigin = new Map();
    for (let hop = 0; hop <= 5; hop += 1) {
        if (!rulesByOrigin.has(url.origin)) rulesByOrigin.set(url.origin, await readRobots(url.origin, read));
        const robots = rulesByOrigin.get(url.origin);
        if (robots && [USER_AGENT, '*'].some((agent) => robots.isAllowed(url.href, agent) === false)) {
            throw new Error('This page is disallowed by robots.txt. Use a source that permits automated reads.');
        }
        const response = await read(url, 'HEAD');
        if (REDIRECTS.has(response.status) && response.headers.location) {
            url = publicHttpsUrl(new URL(response.headers.location, url));
            continue;
        }
        if (response.status !== 200) throw new Error(`The site did not allow a public check (HTTP ${response.status}).`);
        const contentType = (response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!['text/html', 'text/plain', 'text/markdown', 'application/xhtml+xml', 'application/json'].includes(contentType)) {
            throw new Error('Choose a readable web page or text source.');
        }
        return url;
    }
    throw new Error('The page redirects too many times. Enter its final public URL.');
}

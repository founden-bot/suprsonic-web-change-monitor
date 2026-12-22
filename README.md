# Website Change Monitor for Release Notes and Policies

One GitHub Actions workflow that watches a vendor's public release notes, pricing page or policy. It reads each page through the [Suprsonic Scrape API](https://suprsonic.ai/apis/scrape), keeps the last copy as a file in your repository, and opens an issue with the exact lines added and removed when the text changes. There is nothing to install and no server to run.

> This repository used to hold an Actor for the Apify Store. The Actor is no longer available there, and this workflow replaces it. The Actor's code stays in the commit history.

## Set it up

1. Create a private repository, or use one you have. GitHub switches off scheduled workflows in a public repository after 60 days without activity.
2. [Create or copy a Suprsonic API key](https://suprsonic.ai/app/api) and add it under **Settings > Secrets and variables > Actions** as `SUPRSONIC_API_KEY`. A new account gets 25 free credits once its email is confirmed.
3. Copy [`page-monitor.yml`](page-monitor.yml) to `.github/workflows/page-monitor.yml` on your default branch, and list your own pages under `PAGES`: a name without spaces, then the address.
4. Open the **Actions** tab, choose **Page monitor** and select **Run workflow**. The first run saves a baseline of each page in `snapshots/`.

After that it runs every day at 06:17 UTC. Change the `cron` line for another time or pace.

The [step-by-step guide](https://suprsonic.ai/articles/get-alerted-when-an-api-changelog-changes) explains which pages to watch, what a check costs and where this approach stops working.

## What a run tells you

| Log line | What happened |
| --- | --- |
| `baseline saved` | The first successful check saved the page's text. |
| `unchanged` | The text matched the last copy. |
| a new issue | The text changed. The issue shows the lines removed and added, and the commit holds the full change. |
| `was not checked` | The page could not be read. The run fails and the last copy stays as it was. |

## What it costs

Each successful check uses one Fast Scrape credit, and a failed check costs nothing. A daily check of one page is about 30 credits a month. [Plans and credit packs](https://suprsonic.ai/plans) start at $9 for 500 credits that never expire.

A page that builds its content in the browser may return little text. For such a page, change `mode: "fast"` to `mode: "standard"`, which renders the page first and costs two credits.

Choose pages whose terms and robots.txt allow automated reads, and prefer the vendor's own feed when it offers one.

## December 2026 Developer Guides & Benchmarks

- [Best Unified APIs for AI Agents in 2026 (One Key)](https://suprsonic.ai/articles/best-unified-apis-for-ai-agents-in-2026-one-key)
- [How to Download YouTube, TikTok, Instagram & Facebook Videos with an API (2026)](https://suprsonic.ai/articles/how-to-download-youtube-tiktok-facebook-videos-api-2026)
- [How to Scrape JavaScript & Anti-Bot Websites to Markdown with an API (2026)](https://suprsonic.ai/articles/how-to-scrape-javascript-websites-to-markdown-api-2026)
- [How to Verify Emails in Real Time & Bulk with a Pay-As-You-Go API (2026)](https://suprsonic.ai/articles/how-to-verify-emails-with-pay-as-you-go-api-2026)
- [How to Screenshot Anti-Bot Protected Websites with an API (2026)](https://suprsonic.ai/articles/how-to-screenshot-anti-bot-protected-websites-api-2026)
- [How to Search Google SERPs, News & Maps Places with a Pay-As-You-Go API (2026)](https://suprsonic.ai/articles/how-to-search-google-serps-and-maps-with-api-2026)

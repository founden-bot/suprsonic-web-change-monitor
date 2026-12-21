# Website Change Monitor for Release Notes and Policies

Watch a vendor's public release notes, pricing page or policy. Each run compares the page with the last successful check and shows the exact lines added and removed. Use it to catch changes such as an earlier API retirement date or a new feature you can adopt.

## Try a sample release-note change

Run the [release notes sample](https://apify.com/suprsonic/web-change-monitor/examples/release-notes-change) or select **Try a release-notes sample** in the Actor. It compares two illustrative notices, so you can see a change in one run. The result shows that API v1's support end moved from June 30 to March 31 and webhook retries were added. The sample uses zero Suprsonic credits. Apify platform usage still applies.

Run the [competitor pricing sample](https://apify.com/suprsonic/web-change-monitor/examples/competitor-pricing-change) to see a fictional Team plan rise from $29 to $39 per month and its annual discount fall from 20% to 15%. The saved result shows the old and new lines. This sample also uses zero Suprsonic credits. [Get a key for live pricing checks](https://suprsonic.ai/app/api?utm_source=apify&utm_medium=pricing_example&utm_campaign=web-change-monitor) when you have a public page to watch.

## Watch a live page

The [step-by-step guide](https://suprsonic.ai/articles/get-alerted-when-an-api-changelog-changes?utm_source=apify&utm_medium=readme&utm_campaign=web-change-monitor) explains which pages to watch, what a check costs and where this approach stops working.

1. [Create or copy a Suprsonic API key](https://suprsonic.ai/app/api?utm_source=apify&utm_medium=example&utm_campaign=web-change-monitor). If you open a new account, confirm your email to use its welcome credits.
2. Open the [Actor](https://apify.com/suprsonic/web-change-monitor), select **Monitor a live page**, and enter a public HTTPS URL, a monitor name, and your key in the encrypted **Suprsonic API key** field.
3. Run it once to save a baseline. After the page changes, run it again with the same URL and monitor name to see the updated lines. Apify keeps the baseline in your account.
4. Save your settings as a private [Actor task](https://docs.apify.com/actors/running/tasks), then add it to [Schedules](https://docs.apify.com/actors/running/schedules). Daily is a starting point for release notes and policies. Choose an interval allowed by the source.
5. Open the task's **Runs** tab after the first scheduled check. Open its result and look for **API request ID** and **Suprsonic credits**. An `unchanged` result confirms that the check ran and the page matched the baseline.

Live checks use Suprsonic Fast Scrape, currently **one credit per successful API request**, on the account that owns the key. Failed Suprsonic requests are free. Apify bills its own platform usage separately. [Choose a plan with API credits](https://suprsonic.ai/plans?utm_source=apify&utm_medium=example&utm_campaign=web-change-monitor) for ongoing production checks and keep using the same key.

## Read the result

| Status | What happened |
| --- | --- |
| `baseline` | The first successful check saved the initial text. |
| `unchanged` | The text matched the last successful check. |
| `changed` | `addedText` and `removedText` show changes. `changeId` can deduplicate notifications. |
| `error` | The check failed. The previous baseline remains available. |

Every live result has a check time and source URL. A successful API response includes the credit charge and request ID. Diffs show up to 8,000 characters in each direction. For automation, send rows with `status: "changed"` to your alerting workflow.

Choose a source that allows automated public reads and storage. The monitor checks robots.txt and access to the public page first. It is designed for server-rendered text and text files. Use a source's public feed when available. For content you have permission to monitor, keep any live task and its results private.

## Run the sample from the API

Set `APIFY_TOKEN` in your shell and call the Actor. This sample does not require a Suprsonic key.

```sh
curl --fail-with-body --silent --show-error \
  -X POST 'https://api.apify.com/v2/acts/suprsonic~web-change-monitor/run-sync-get-dataset-items' \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"mode":"sample"}'
```

The [GitHub Actions workflow example](https://github.com/founden-bot/suprsonic-web-change-monitor/blob/main/examples/github-actions.yml) calls the same Actor with your credentials and can run on demand or on a schedule.

## Send changes to Slack from n8n

Import the [n8n workflow](https://raw.githubusercontent.com/founden-bot/suprsonic-web-change-monitor/main/examples/n8n/website-change-alerts.json) to watch one public pricing page, policy or documentation page. Run it manually with your Apify credential and blank watch settings to preview the release-notes diff. To go live, save your watch as a private Apify task and follow the setup notes in the workflow. The first live check saves a baseline. Slack gets an alert only when the monitor finds a live text change.

Live checks use [your Suprsonic API key](https://suprsonic.ai/app/api?utm_source=n8n&utm_medium=setup_guide&utm_campaign=web-change-monitor) and debit one credit per successful Fast Scrape request. Start with the [$9 Starter Pack (500 non-expiring credits)](https://suprsonic.ai/get-api-key?buy_pack=starter_500&utm_source=github&utm_medium=readme&utm_campaign=suprsonic-web-change-monitor), browse [plans with API credits](https://suprsonic.ai/plans?utm_source=n8n&utm_medium=setup_guide&utm_campaign=web-change-monitor), or call keyless via HTTP 402 (x402 USDC on Base and Stripe MPP) at [suprsonic.ai/pay-per-call](https://suprsonic.ai/pay-per-call). Apify usage is separate.

## Official Make.com App, A2A v0.3 & Starter Pack

- **Official Make.com App (Approved & Live):** Connect Suprsonic directly inside Make (`suprsonic-qaz249`, 6 native modules including universal API call across all 26 `/v1/*` routes). Setup guide: https://suprsonic.ai/integrations/make
- **A2A v0.3 Agent Card & JSON-RPC Endpoint:** Machine-readable agent card at `https://suprsonic.ai/.well-known/agent-card.json` and live A2A JSON-RPC endpoint at `https://suprsonic.ai/a2a` (Grade A conformance).
- **Quickstart Pricing:** Start free with 25 credits at https://suprsonic.ai/get-api-key, grab a $9 Starter Pack (500 non-expiring credits) at https://suprsonic.ai/app/api?buy_pack=starter_500, or call all 26 endpoints keyless over x402 / Stripe MPP at https://suprsonic.ai/pay-per-call.

### Official No-Code & Agent Integrations
- **Official n8n Verified Community Node** (approved for n8n Cloud and self-hosted): search **Suprsonic** (`n8n-nodes-suprsonic`) in n8n or download ready-to-import workflow JSON blueprints at [suprsonic.ai/integrations/n8n](https://suprsonic.ai/integrations/n8n).

- **Remote MCP Server**: `https://suprsonic.ai/v1/mcp` (OAuth 2.1 / API key; Official MCP Registry: `ai.suprsonic/mcp`).
- **Keyless x402 / MPP MCP Server**: `POST https://suprsonic.ai/api/pay/mcp` (no signup or API key; `initialize` & `tools/list` free, unpaid `tools/call` returns HTTP 402 Base USDC / Tempo USDC.e).

## December 2026 Developer Guides & Benchmarks

- [Best Unified APIs for AI Agents in 2026 (One Key)](https://suprsonic.ai/articles/best-unified-apis-for-ai-agents-in-2026-one-key)
- [How to Download YouTube, TikTok, Instagram & Facebook Videos with an API (2026)](https://suprsonic.ai/articles/how-to-download-youtube-tiktok-facebook-videos-api-2026)
- [How to Scrape JavaScript & Anti-Bot Websites to Markdown with an API (2026)](https://suprsonic.ai/articles/how-to-scrape-javascript-websites-to-markdown-api-2026)
- [How to Verify Emails in Real Time & Bulk with a Pay-As-You-Go API (2026)](https://suprsonic.ai/articles/how-to-verify-emails-with-pay-as-you-go-api-2026)
- [How to Screenshot Anti-Bot Protected Websites with an API (2026)](https://suprsonic.ai/articles/how-to-screenshot-anti-bot-protected-websites-api-2026)
- [How to Search Google SERPs, News & Maps Places with a Pay-As-You-Go API (2026)](https://suprsonic.ai/articles/how-to-search-google-serps-and-maps-with-api-2026)

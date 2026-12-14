# Reference forms served by CallPilot

Steven's latest instruction uses JobAdder application status **References**, rather than Placed or Reference Check. The candidate email button is **Reference Details**; the referee button is **Reference – 30 Seconds Maximum**.

The existing RD website serves CallPilot's v1.1.2 forms at:

- `https://www.rd1.co.uk/references?d=TOKEN` — candidate supplies two referees and authorises contact.
- `https://www.rd1.co.uk/reference-check?d=TOKEN` — a referee supplies the reference.

The site's existing www-to-apex redirect is retained; it preserves the query token. `d` is an opaque 32-character CallPilot token, never base64 candidate/CV data. Prefill and expiry are resolved by CallPilot. Old unsigned JSON links must be replaced by fresh CallPilot links; the former `/api/references` uploader returns 410 and never refreshes a website JobAdder token.

The new route handlers proxy only `/reference/r/…`, `/reference/q/…` (including requirements submissions) and bundled `/reference/static/…`. Other CallPilot APIs are not exposed. Cookies and Authorization headers are not forwarded. Forms, replies, PDFs, consent, shared JobAdder OAuth and AI calling continue to run in CallPilot. No new website or separate form database is required.

## Deployment

1. Deploy the updated CallPilot backend and its calling service first. The caller continues to start with `python3 main.py`. Leave `REF_DRY_RUN=true` and `REF_MESSAGING_ENABLED=false`. The main backend uses its existing `PUBLIC_BASE_URL` (default `https://api.callpilot.pro`); confirm the actual deployed origin before sending links.
2. On the backend, apply the latest RD workflow without replacing other saved settings:

   ```sh
   venv/bin/python manage.py reference_setup --seed-rd --update-rd-workflow --check-jobadder
   ```

3. Deploy this website using its existing Next.js deployment procedure. `CALLPILOT_REFERENCE_BASE_URL=https://api.callpilot.pro` is the default server-side origin; override it only for another trusted HTTPS CallPilot backend. No JobAdder or CallPilot service key is needed on the website for these public, token-bound forms. Keep unrelated website integrations' settings.
4. Use an actual dry-run token to verify both pages, their assets, submission and thank-you pages. A missing, expired or unknown token must not display a blank public submission form. The rd1.co.uk server must be able to reach the backend over HTTPS. Exclude these token-bearing routes from any CDN/page cache, analytics URL capture and query-string access logging.
5. Agree the client's pilot application and switch reference messaging on only after the pages and providers have been checked. All applications already at References are eligible once live; review that set before enabling.

`deploy.sh` deploys origin/main, overwrites the deployed environment and restarts the website service. Local edits are not live until committed, pushed and deployed through that process. This change does not run that script or send any emails/calls.

## Local checks

```sh
node --test scripts/reference-proxy.test.mjs
npm run build
```

The proxy does not automatically repeat an unconfirmed POST. Reopening the original email link shows whether CallPilot already received the form.

The restored backend code targets the rebased `implement-ai-jigsaw` branch. It uses that branch’s existing Microsoft 365 connection, messaging outbox, Sales Agent and alerts; no new provider credential store is required. Run `reference_setup --require-ready` to check the selected business configuration. Plain-main fallbacks remain available only if moving the module to a branch without those apps.

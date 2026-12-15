# Maintain Simcha King from Codex Desktop

Repository: `cheskyshain-stack/my-tools`. Read root `AGENTS.md` and `CLAUDE.md`, then
this directory's README. The user wants Codex to perform the Cloudflare setup,
using browser sign-in instead of asking them to generate or paste an API token.

The Cloudflare backend is deployed at `https://simcha-api.cjaffa.com/api`, and the
public `catering/cloud-config.js` connects it to the website. Real production
browser checks verified login, isolation, roles, booking/payment sync, offline
reopening/reconnection, revocation and logout. The initial Simcha King company is
approved for the reserved website owner. Their first password is chosen through
a privately delivered activation link, never by the agent. Temporary verification
accounts and records have been removed, as has the initial bootstrap secret.

Do not recreate existing resources, reset records or rerun initial provisioning.
Use authenticated Cloudflare reads to verify the current account, Worker bindings
and D1 schema before any future update. If the local private deployment manifest
is missing, reconstruct it only after confirming those actual resources belong
to this deployment. Nothing requires moving the portal away from GitHub Pages.

## Sign in without a manually created API token

Open this repository locally in Codex Desktop and pull the latest main branch.
Use the local terminal for the following operations:

```sh
cd catering/cloudflare
npm ci
npx wrangler login --scopes account:read user:read workers_scripts:write workers_routes:write d1:write zone:read
```

Cloudflare opens its own sign-in/authorization page. Let the user enter any
password or verification code and approve Cloudflare's requested access. Never
ask them to paste a password, verification code or access token into chat. Do not
run `wrangler auth token` as a visible terminal command. The deployment helper
captures its documented JSON output privately in memory, without printing it.
Use an existing authorized Wrangler login when available.

For an update, run `npm test` and `npm run test:browser`, apply required D1
migrations and use the existing private deployment configuration:

```sh
npx wrangler deploy --config .wrangler/deployment/wrangler.json
```

The initial `deploy.mjs` helper is for a new installation only. It supports
Wrangler's local browser-authorized OAuth session and optional private environment
tokens. No manual API token is needed for the OAuth path.
Cloudflare's account must own `cjaffa.com`. If access is denied, inspect the private
diagnostic file or Cloudflare's actual response and fix that specific permission.
Do not request unrelated account/billing access or change plans.

## Preserve the existing website

Never attach a Worker/Pages project or an overlapping route to tools.cjaffa.com.
Leave its DNS-only GitHub Pages CNAME, portal tools and Money Flow Worker untouched.
Only provision the dedicated `simcha-king-api` Worker, `simcha-king` D1 database,
its private Durable Object and a new `simcha-api.cjaffa.com` API hostname. Refuse
existing resource collisions. The helper's custom-domain API call explicitly
forbids replacing another origin or an existing DNS record. Do not substitute a
non-interactive Wrangler custom-domain route deployment that can overwrite DNS.

The private `.wrangler/deployment/` directory holds deployment metadata and any
unconsumed owner activation link. Do not print credentials into tool outputs or
commit them. Leave an unused owner activation link for the owner. Never pick or
publish the owner's password. Owner recovery requires trusted Cloudflare account
access to create an expiring reset token for the same owner, rather than creating
another administrator or deleting records.

## Finish and verify

Test the deployed HTTPS API with temporary approved test accounts. When testing
the unpublished frontend through browser request overrides, retain the production
origin `https://tools.cjaffa.com`; localhost is intentionally rejected by CORS.
Verify real HttpOnly/Secure cookies, company isolation, roles, two-device sync,
offline reopening/editing/reconnection and logout. Remove only the temporary
accounts and test records you created. All normal app data must be retained.

After an update, preserve the public frontend URL
`https://simcha-api.cjaffa.com/api` and `provider:'cloudflare'`. Bump only the
catering service-worker cache when frontend resources change, publish through
GitHub Pages and verify the actual live page. Keep all normal data and existing
logins. The initial bootstrap secret is already removed and must stay removed. Client
version 2 and the offline review hold are required for new writes. Preserve the
reconnect/reopen approval popup, per-device review/history, duplicate checks,
original-source preservation and website-owner-only diagnostics. Apply migration
0002 before deploying a Worker that serves the administrator overview.

All routine company approvals, membership management, invitations and password
reset requests belong in Simcha King's Company & sync screen. No external auth or
email provider is required. Automatic email delivery and a live SMS number/gateway
are separate work and are not active. Keep the current burgundy/cream design.

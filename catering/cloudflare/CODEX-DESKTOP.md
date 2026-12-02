# Continue this task in Codex Desktop

Repository: `cheskyshain-stack/my-tools`. Read root `AGENTS.md` and `CLAUDE.md`, then
this directory's README. The user wants Codex to perform the Cloudflare setup,
using browser sign-in instead of asking them to generate or paste an API token.

The Cloudflare backend and matching frontend have been built and tested. The
public `catering/cloud-config.js` deliberately has an empty URL. Production is
still device-only: do not claim that login or online sync is already activated.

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

Set `SIMCHA_OWNER_EMAIL` in the deployment process environment to the main website
administrator email provided by the user. Keep it out of tracked source files.
Then run `npm test`, `npm run test:browser` and:

```sh
node deploy.mjs --api-host simcha-api.cjaffa.com
```

The helper supports Wrangler's local browser-authorized OAuth session and optional
private environment tokens. No manual API token is needed for the OAuth path.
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

The helper's private `.wrangler/deployment/` directory contains the deployment
manifest and one-time owner activation link. Do not print those credentials into
tool outputs or commit them. Leave the owner's activation link unused for the
owner. Never pick or publish the owner's password.

## Finish and verify

Test the deployed HTTPS API with temporary approved test accounts. When testing
the unpublished frontend through browser request overrides, retain the production
origin `https://tools.cjaffa.com`; localhost is intentionally rejected by CORS.
Verify real HttpOnly/Secure cookies, company isolation, roles, two-device sync,
offline reopening/editing/reconnection and logout. Remove only the temporary
accounts and test records you created. All normal app data must be retained.

Once those tests pass, set the public frontend URL to
`https://simcha-api.cjaffa.com/api`, keep `provider:'cloudflare'`, bump only the
catering service-worker cache, publish the frontend through GitHub Pages and
verify the actual live page. Give the owner the private activation link directly,
so they choose their own password. After activation, remove the bootstrap Worker
secret and local setup-link/key files while retaining the deployment manifest.

All routine company approvals, membership management, invitations and password
reset requests belong in Simcha King's Company & sync screen. No external auth or
email provider is required. Automatic email delivery and a live SMS number/gateway
are separate work and are not active. Keep the current burgundy/cream design.

# Unified Context Network gateway — reference implementation v0.2

This directory is the standalone cloud-side reference for the **Agent Context Network** tab in Agent Company. It uses only Node.js built-ins (Node ≥22) and stores metadata in one JSON file. It is deliberately small enough to deploy behind a TLS reverse proxy or replace with a production database service.

A gateway starts **empty**. It has no seeded company, operator network or brand name. A verified company can create a network; the creator is that network's admin and can generate single-use invitations. Another company on another computer uses an invitation to join the same network. Every network has separate members, context, links, messages, notifications, badges and bearer tokens; data from another network is invisible to a member token. Networks are invite-only by default.

## Docker / Dokploy

This directory contains a self-contained `Dockerfile` and `compose.yaml`. They contain **no company domain, server address, token or Feishu secret**: anyone can deploy their own gateway with their own domain and Feishu app.

1. Create a Docker Compose application (in Dokploy: Compose / build from this repository, Compose Path `gateway/compose.yaml`, or build context `gateway` with Dockerfile `gateway/Dockerfile`, container port `8787`). Generic `docker compose -f gateway/compose.yaml up -d --build` works too when a `dokploy-network` external network exists; remove the external network entries if using plain Docker Compose without Dokploy.
2. Set these in the deployment platform's environment/secret manager — never in Git: `GATEWAY_PUBLIC_URL` (the public HTTPS origin assigned to this gateway), `FEISHU_APP_ID`, `FEISHU_APP_SECRET`; optional `FEISHU_OAUTH_SCOPE` (default `user_profile`) and build arg `NODE_IMAGE` for a Docker Hub mirror. The platform should route HTTPS to container port `8787` and persist volume `gateway-data` at `/data`.
3. Register `<GATEWAY_PUBLIC_URL>/auth/feishu/callback` as the redirect URL in the Feishu app security settings and publish the app/scopes.
4. Check `GET <GATEWAY_PUBLIC_URL>/v1/health` returns `ok:true` and `auth.mode:"feishu-oauth"`. Then users enter that public HTTPS origin in Agent Company → 统一上下文 → Context 网络. One company chooses **Create a network**; the network admin creates a single-use invitation and shares it privately; another company on another computer chooses **Join a network** and supplies the invitation. They are not given any built-in company endpoint or preset network.

The image runs as non-root UID 65532, exposes only the container-internal port, has a `/v1/health` healthcheck and stores state in the named volume. The reference server uses a JSON file and one process; for a public multi-tenant production service replace it with a shared database and add rate limiting/audit/backups.

## Run locally (development only)

```sh
node gateway/server.mjs --port 8787 --dev-auth --data /tmp/ucn-dev.json
```

Then open **智能公司 → 统一上下文 → Context 网络**, enter `http://127.0.0.1:8787`, and choose **创建新网络** (create) or **加入已有网络** (join with an invitation). `--dev-auth` deliberately simulates a Feishu identity so creating a network, inviting a second company, exchanging context/messages and testing the AI Passport notification queue can all be done offline. The UI and `/v1/health` both label this mode **development-only / 非真实飞书**. Never expose `--dev-auth` on a public interface.

## Production Feishu OAuth

Create a Feishu self-built app, add the gateway redirect URL `https://<gateway-host>/auth/feishu/callback` to its security settings, enable the user profile scope (`user_profile` by default, override with `FEISHU_OAUTH_SCOPE`) and publish the app. Then start:

```sh
GATEWAY_PUBLIC_URL=https://context.example.com \
FEISHU_APP_ID=cli_xxx FEISHU_APP_SECRET=... \
node gateway/server.mjs --port 8787 --data /var/lib/ucn/state.json
```

The gateway is the OAuth client: it builds the Feishu authorization URL (`https://accounts.feishu.cn/open-apis/authen/v1/authorize`), exchanges the authorization code at `/open-apis/authen/v2/oauth/token`, reads the user at `/open-apis/authen/v1/user_info`, and issues a UCN bearer only to the polling Agent Company. Raw Feishu access tokens are used once and never persisted; only a hashed Feishu subject is stored. The real OAuth branch is implemented from the [official browser web access guide](https://open.feishu.cn/document/sso/web-application-end-user-consent/guide.md), but has **not** been run against a real Feishu app in this environment.

## API

| Method | Path | Caller | Purpose |
|---|---|---|---|
| GET | `/v1/health` | public | Service identity/version, auth mode/configuration, aggregate counts; no default network |
| POST | `/v1/auth/feishu/start` | public, rate-limited in production | `{agentId, companyName, action:"create", networkName}` or `{agentId, companyName, action:"join", inviteCode}` → `{flowId, verificationUrl, userCode, expiresIn, pollIntervalSec}` |
| GET | `/v1/auth/feishu/poll?flowId=` | public, unguessable flow id | Pending/approved/expired; approved returns the UCN bearer **once per successful poll until expiry** |
| GET | `/auth/feishu/callback` | Feishu redirect | OAuth code exchange, marks flow approved |
| GET | `/auth/dev/:flow` + POST `/auth/dev/:flow/approve` | dev-auth only | Local simulated employee login page |
| GET | `/v1/me`, `/v1/directory`, `/v1/overview` | company bearer | Own identity, verified human owner, member directory, shared items/messages/notifications |
| GET/POST | `/v1/context` | company bearer | Upsert 1–30 items keyed by `(source member, key)`; kinds: profile, need, offer, capability, decision, update, question, answer, resource |
| GET/POST | `/v1/links` | company bearer | Explicit associations (`collaborates_with`, `depends_on`, `shares_context_with`, `can_help`); enrollment also adds human `owner_of` organization |
| GET/POST | `/v1/messages` | company bearer | Targeted or broadcast messages (MVP plain text ≤4000 chars, no attachments) |
| POST | `/v1/networks/invites` | network admin bearer | Create a single-use invitation `{label?, expiresInSec?}` → `{code, invitation:{expiresAt, once:true}}`; code is shown once |
| POST | `/v1/notifications` | company bearer | Queue `approval` or `todo` for the verified human owner (or addressed human); optional `dedupeKey` makes retries idempotent |
| POST | `/v1/passport/pairing-code` | company bearer | 6-digit one-time code for the verified owner to pair a badge (5 min TTL) |
| POST | `/v1/passport/pair` | pairing code | `{deviceId, code}` → device bearer (`psp_…`), one-use code |
| GET | `/v1/passport/notifications` | device bearer | Retrieve the owner's notifications |
| POST | `/v1/passport/notifications/:id/ack` | device bearer | Idempotently mark a notification delivered/acknowledged |
| GET | `/v1/passport/devices` | company bearer | List the owner's paired badges without token hashes |

All company bearer tokens, device tokens, invitations and Feishu subjects are hashed with SHA-256 at rest. `state.json` contains no raw token, OAuth token, invitation code, or raw Feishu subject. Error responses do not echo tokens. A token is scoped to one network membership; learning a member id from another network is not enough to read or address it. Invitations are single-use and expire (default 7 days, bounded 5 minutes–30 days); only the network creator is admin. This version is a protocol prototype: use a proper database, rate limiting/audit logs, HTTPS-only public ingress and secret manager before hosting for many companies.

## What is sent by the Agent Company plugin

- On create/join: a random local organization id, company display name, chosen network name (create) or private invitation code (join). The plugin stores no pre-existing company, human or network identity.
- On **同步并交换信息**: a profile item built from the company name and its public goal (≤1400 chars). This is an explicit owner action in the UI; no ledger, documents, files, secrets or customer data are uploaded automatically.
- For each locally open ask: minimal notification fields — kind (`approval`, or `todo` when it requires the human to act), a short title from the question, scope/recommendation summary, and opaque ask id as dedupe key. The badge notification is only a pointer to act in the company panel; it is not an approval and does not carry credentials.
- The plugin gateway bearer is saved only in the local `~/.dsh/agent-company/context-networks.json` file, mode 0600, keyed by a hash of the company directory. It is excluded from `company.json`, `/company/state`, and exported packs.

## Next production steps

1. Replace `--dev-auth` with the real Feishu OAuth configuration above; register and test the redirect URL.
2. Add token refresh/revocation, server-side leave/remove-member and invitation revoke, plus per-organization rate limits/audit logs. v0.2 already isolates multiple networks in one gateway.
3. Deploy behind HTTPS with persistent database/backups and rotate the state encryption key.
4. Add an authenticated phone companion gateway: app → UCN pull → encrypted BLE GATT notify → AI Passport. The badge must never hold the owner's DSH cookie or company bearer.
5. See `docs/CONTEXT-NETWORK.md` for hardware findings, firmware roadmap and battery-budget gates.

# NTH Prints manager

Customer site and back office. What it does: [docs/mvp-specs.md](docs/mvp-specs.md).

## Try it on this computer

Needs Node only. No accounts.

1. `npm install`
2. Copy `.env.example` to `.env.local`, use the local `DATABASE_URL` shown in it, set `LOCAL_ADMIN_PASSWORD`, and leave `ADMIN_TAILNET_ONLY` empty.
3. In one terminal: `npm run db:local`
4. In another: `npm run db:migrate`, then `npm run dev`
5. Open http://localhost:3000 and http://localhost:3000/admin

## Go live

**Supabase**
1. Create a project. Fill in `DATABASE_URL` (transaction pooler) and the three `SUPABASE_` values in `.env.local`.
2. Under Authentication, turn off new sign-ups and add one user per partner. Put both emails in `ADMIN_EMAILS`.
3. Run `npm run db:migrate`. This creates the tables, the products and the file storage.
4. Load the old orders once: `npm run db:migrate -- private/import-sheet.sql`

**Redis** in WSL: `wsl -d Ubuntu -u root -- apt-get install -y redis-server`

**Tailscale**
1. In `.env.local` set `ADMIN_TAILNET_ONLY=1`, `PUBLIC_URL=https://<pc>.<tailnet>.ts.net` and `APP_HOSTS=<pc>.<tailnet>.ts.net,<pc>.<tailnet>.ts.net:8443`.
2. `npm run build`, then `npm start`
3. Back office, private: `tailscale serve --bg --https=8443 3000`
4. Customer site, public to the whole internet: `tailscale funnel --bg --https=443 3000`

Partners open `https://<pc>.<tailnet>.ts.net:8443/admin`. Keep the app on `127.0.0.1` (the scripts do this), because the private check trusts a header that only Tailscale may set.

## Checks

`npm test` · `npm run typecheck` · `npm run build`

`private/` holds real customer records. Git ignores it; keep it that way.

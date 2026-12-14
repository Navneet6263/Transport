# SRL Logistics – Transport Management System

Daily trips (LR), invoices with owner approval, transporter payments, customer collections and Excel reports. Works on desktop and mobile browsers. It can be installed to the home screen as a PWA.

| Part | Stack | Port |
| --- | --- | --- |
| `apps/api` | NestJS 11, Prisma 6, PostgreSQL, pdfkit, ExcelJS | 5050 |
| `apps/web` | Next.js 15 (App Router), Tailwind CSS v4, React Query | 3050 |

The web app proxies `/api/*` to the API. The browser only ever talks to one origin, and the session is an httpOnly cookie.

## Roles

- **Admin**: everything. This includes approving and signing invoices, settings, users, and the profit report.
- **Manager**: day-to-day work, meaning trips, documents, invoices (sent to the admin for approval), payments and reports. Managers cannot see margins or change settings.

## Run locally

You need Node 20 or newer.

```bash
npm run install:all

# 1. Database. Either use your own PostgreSQL and set DATABASE_URL in apps/api/.env,
#    or start a throw-away local Postgres:
npm run db:local          # prints a connection string; put it in apps/api/.env
                          # (append &connection_limit=1&pgbouncer=true for the local one)

# 2. Schema and first admin
cp apps/api/.env.example apps/api/.env   # then edit DATABASE_URL and JWT_SECRET
npm run db:migrate
npm run db:seed           # admin@srl.local / ChangeMe@123 (change it after the first login)

# 3. Apps (two terminals)
npm run dev:api
npm run dev:web
```

Open http://localhost:3050.

## One-command install on a VPS (Ubuntu 22.04 / 24.04)

`deploy/install.sh` sets up everything on a fresh or shared server:
- a private Node 24
- PostgreSQL 17 (or reuses the one already there), with its own database and random passwords
- the build
- systemd services `srl-api` and `srl-web`, which restart on reboot
- Nginx

On the server, as root:

```bash
apt-get install -y git
git clone https://github.com/Navneet6263/Transport.git /root/Transport
bash /root/Transport/deploy/install.sh /root/Transport

# With a domain (add a DNS A record pointing to the server first); this also gets free HTTPS:
DOMAIN=transport.example.com bash /root/Transport/deploy/install.sh /root/Transport
```

To update later: `cd /root/Transport && git pull`, then run the same install command again.

It prints the URL and the first admin password. Updates keep the database, uploads and secrets.

- Secrets live in `/opt/srl-tms/shared/api.env`, and uploads in `/opt/srl-tms/shared/uploads`.
- The app has its own database `srl_tms` and its own database user `srl_tms`. Other databases on the server are never touched.
- **Backup:** `bash deploy/backup.sh` writes a DB dump and the uploads to `/root/srl-tms-backups` and keeps 14 days. To run it nightly:
  `(crontab -l 2>/dev/null | grep -v deploy/backup.sh; echo "30 2 * * * bash /root/Transport/deploy/backup.sh >> /var/log/srl-backup.log 2>&1") | crontab -`
- **Restore:** `sudo -u postgres pg_restore --clean --if-exists --no-owner --role=srl_tms -d srl_tms FILE.dump`
- **Remove everything:** `bash deploy/uninstall.sh`. It takes a final backup, then deletes only what `install.sh` created: services, Nginx site and certificate, the `srl_tms` database and user, `/opt/srl-tms` and `/opt/srl-node`.
- With `DOMAIN=…` the script gets a Let's Encrypt certificate and switches the session cookie to HTTPS-only. Without a domain the app runs on plain HTTP, which is fine for a demo.

## Production (manual)

1. Create a managed PostgreSQL database (Neon, Supabase, RDS or similar). Set `DATABASE_URL`, a long random `JWT_SECRET` and `UPLOAD_DIR` (a persistent disk) in `apps/api/.env`.
2. Build and migrate:

   ```bash
   npm run build
   npm run db:deploy
   npm run db:seed
   ```

3. Run both apps with a process manager such as pm2 or systemd:

   ```bash
   npm run start:api
   npm run start:web
   ```

   Set `API_URL` for the web app if the API is not on `http://localhost:5050`.
4. Put the web app (port 3050) behind HTTPS (Nginx or Caddy). The API port does not need to be public.
5. Back up the database and the uploads folder every day.

## Where things live

- `apps/api/prisma/schema.prisma`: the data model.
- `apps/api/src/modules/*`: one folder per feature (consignments, invoices, payments, reports and so on).
- `apps/api/src/modules/reports/definitions/`: add a report here. Its table, filters and Excel export come for free.
- `apps/web/src/app/(app)/*`: pages.
- `apps/web/src/features/*`: feature components.
- `apps/web/src/components/ui/*`: shared UI kit.

Each source file is kept under 400 lines.

## Defaults you can change in Settings

- **GST**: 5%, reverse charge (RCM) on. Turn RCM off to charge GST on the invoice.
- **Invoice number**: `SRL/26-27/001`. The prefix is editable, and the series restarts every financial year.
- An invoice holds LRs of a single Bill to Party.
- Load types: Trailer, Taurus, 20 Feet, 22 Feet. Materials are remembered as you type them.

## Not in this version

- E-invoice / IRN and e-way bill API.
- Automatic WhatsApp Business API messages. Today, sharing uses the phone's share sheet or a WhatsApp link with the PDF.
- Scheduled email reports.

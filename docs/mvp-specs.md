# NTH Prints MVP specs

Built 30 December 2026.

## What it is for

Customers ask for a quote and approve it without going back and forth in chat. The two partners enter each order once and get totals and statuses they can trust. It replaces the 11-tab spreadsheet.

## Pages

| Page | Who | What it does |
|---|---|---|
| `/` | Everyone | All products on one page, with a family filter |
| `/quote` | Everyone | Quote request form with up to 3 files, 20 MB each. Picking a ready-made product shows its price and an estimate, and skips the description. Products in the Custom family still ask for it |
| `/q/<private code>` | The client | See the quote, approve it or ask for changes, see what to pay, follow progress |
| `/admin` | Team | New requests, your next steps, who you are waiting on, money and split |
| `/admin/orders` | Team | Search every order, or add one that came through chat |
| `/admin/orders/<id>` | Team | Quote, payments, design, printing and delivery in one place |
| `/admin/products` | Team | Edit products, prices and photos |
| `/admin/filaments` | Team | Filament brands, variants and colors. Only the master can edit |
| `/admin/settings` | Master | Filament prices, rates, markups, split, payment details |
| `/admin/team` | Master | Add managers, change their password, turn their access on or off |

## Roles

There is one master, set by `MASTER_EMAIL` in the configuration. The app cannot change it. The master creates the managers.

| | Master | Manager |
|---|---|---|
| Requests, orders, quotes, payments, production, products | Yes | Yes |
| Income split on the Today page | Yes | Yes |
| Refunds, quotes below the minimum price | Yes | No |
| Filaments | Edit | View |
| Settings, team | Yes | No |

The server checks the role on every page and action, and turning off a manager works right away.

## Filaments

The list starts with PLA and PETG from Bambu Lab, SUNLU, eSUN, ELEGOO and Polymaker, copied once from their stores on 30 December 2026. Nothing is ticked at first. Packs and spool sizes with the same colors are left out. Colors marked "approx." were read from a photo or picked by name. The list is separate from the filament prices in Settings.

## How an order moves

1. A request arrives from the form, or a partner adds a chat order.
2. A partner accepts it. The client and the order are created, or an existing client is reused.
3. The partner enters hours and grams, and adds customization such as colour, size and names. The app shows cost, suggested price and net income.
4. The partner sends the private link in chat. The client sees the customization under each item and approves, or asks for changes, which leads to V2. The page marks what changed.
5. The client pays the down payment. A partner checks that it arrived and records it.
6. Once the design is approved, printing unlocks.
7. Printing, finishing, quality check, ready, delivered, then any balance is collected.

## Rules the app enforces

- **No printing** without an approved quote, the 50% down payment, and a design that is approved or not required. The database checks this, so no screen can skip it. It is checked when printing starts; a later refund does not stop a print already running.
- **Quotes are never edited or deleted.** A change makes a new version. Only one can be approved.
- **Totals are calculated**, never typed.
- **Prices below 1.6× cost** need a deliberate tick before the quote is saved.
- Quotes expire after 7 days. Settings changes never alter quotes already sent.

## Team updates on Discord

Optional, turned on by `DISCORD_WEBHOOK_URL`. The app posts to a private channel when a request arrives and when a client approves or asks for changes. From 8 AM Philippine time it also posts one list for the day: new requests, quotes expiring today and orders waiting for the team. Nothing is posted on a day with nothing to do.

Messages leave out client names, contacts and what clients write. If Discord is down, the client's action still works and that message is lost, except the daily list, which is tried again every 10 minutes.

## Pricing

Same formulas as the sheet, tested against the sheet's own results:

- Cost each = (grams × filament price + hours × ₱25) + 10% for failed prints
- Suggested price = cost × markup, rounded up to the next ₱5
- Net income = approved quote − item costs − packaging, split 30 / 35 / 35

## What changed from the spreadsheet

| Spreadsheet | App |
|---|---|
| Project Tracker, Production & Delivery | One order record |
| Order Items, Quotation Log, Pricing Calculator | One quote, with its items and costs inside |
| Calculator Settings, Lists | One settings page |
| Dashboard | Calculated live on the Today page |
| Seven status columns set by hand or formula | Two set by hand (design, production). The rest is worked out |
| IDs typed by hand | Numbered automatically |

Left out on purpose: the Shopee 10% add-on, order platform, separate material log, customer email field, and an On Hold status.

## Design decisions

- Colours, fonts, 16/32 px corners and layer lines come from the brand kit. Amber is used only for prices and order buttons.
- Products without a photo are drawn as layer lines in their family colour.
- One-column form, with optional fields marked. [Baymard's testing](https://baymard.com/blog/avoid-multi-column-forms) found people skip and misread fields more often in multi-column forms. They also recommend [marking required fields](https://baymard.com/blog/required-optional-form-fields); here only optional ones are marked, to keep it light.
- The client page leads with the latest status in plain words. [Nielsen Norman Group](https://www.nngroup.com/articles/status-tracker-progress-update/) also advises sending updates, not only offering a tracker, so keep messaging clients at each step.

## How it is built

- **Next.js** with Tailwind CSS, one app for both sides
- **Supabase** for the database, partner logins and private file storage. Its public API is closed for every table
- **Redis** holds the full product list. It reloads every 10 minutes, and right after a product edit. If Redis is off, the app uses its own memory. Redis also limits repeated form and login attempts, and those limits are off while it is down
- **Tailscale** puts the customer pages online with Funnel and keeps the back office on your private network. Partners need Tailscale and a login

## Not in the MVP

Online payments, automatic messages to clients, customer accounts, Shopee and Lazada sync, stock tracking, and monthly reports.

## Known limits

- With Tailscale, the site is online only while the computer running it is on and awake.
- Supabase's free plan [pauses a project after a week of low activity](https://supabase.com/docs/guides/platform/free-project-pausing) and includes 1 GB of files. Check its backup terms before relying on it.
- Partners cannot edit or delete a payment. Correct a mistake with a refund entry.

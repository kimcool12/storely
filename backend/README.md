# Storely backend (Go)

Everything server-side: accounts, stores, products, orders, reviews, photo
uploads, alerts, Bachs payments and the WhatsApp bot. The website calls it
through Next.js rewrites, so the browser only sees one address.

## Run it locally
    docker compose up -d          # in the project root: Postgres
    cd backend && go run ./cmd/api
    npm run dev                   # in the project root, second terminal

The tables are created on start. `go run ./cmd/api -chat` talks to the bot in
your terminal (orders are real rows in your database).

## Selling from WhatsApp
A store owner sends *sell* to the bot, proves their account with a code sent to
its email, and can then handle orders, products, stores and reviews in the chat.
Product photos captioned "Name, price" are listed one per photo. A password
reset on the website unlinks the number.

New-order alerts are sent as normal messages within 24 hours of the owner's last
one. Outside that, Meta only allows an approved template: create one with three
body values (store, order number, total) and put its name in
`WHATSAPP_SELLER_TEMPLATE`.

## Going live
- Set `WEB_URL` to your https address and back up the database and `UPLOAD_DIR`.
- Bachs: register `https://<your-site>/webhooks/bachs` for
  `collection.succeeded`, `checkout.completed`, `collection.failed` and
  `checkout.expired`.
- Meta: set the webhook to `https://<your-site>/webhook` with your verify
  token and subscribe to `messages`.

## Production: put a reverse proxy in front
Use `Caddyfile` so API traffic reaches Go directly and each visitor's real
address is known, then set `TRUSTED_PROXIES=1`. Without it, limits are per
email, phone and store only.

## Rules worth knowing
- Plans are paid for 30 days at a time; Bachs has no naira subscriptions.
- A Verified badge needs 10 confirmed deliveries, 5 different buyers,
  5 reviews, a 4.0 rating and 80% delivered within 3 days
  (`internal/shop/reviews.go`).

## Tests
The tests drop the `public` schema, so use a throwaway database:

    docker run -d --name pg -e POSTGRES_PASSWORD=test -p 55432:5432 postgres:17-alpine
    TEST_DATABASE_URL="postgres://postgres:test@localhost:55432/postgres?sslmode=disable" go test ./...

Load test: see the top of `load/k6.js`.

## Limits
- Run one instance: rate limits, caching and per-user message order live in memory.
- Photos go to Cloudflare R2 or Cloudinary when their keys are set (see
  `.env.example`). Without them they are files on disk, which needs a
  persistent volume.
- Messages queued when the process is killed are lost (a normal stop drains them).

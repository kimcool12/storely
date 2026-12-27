import Link from "next/link";
import { formatPrice } from "@/lib/formatPrice";
import Pill from "./Pill";

export const date = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const title = (word) => word.slice(0, 1).toUpperCase() + word.slice(1);

export const PAYMENT_COLUMNS = [
  ["User", (p) => p.name],
  ["Plan", (p) => <Pill>{title(p.plan)}</Pill>],
  ["Months", (p) => p.months],
  ["Amount", (p) => formatPrice(p.amount)],
  ["Status", (p) => <Pill>{title(p.status)}</Pill>],
  ["Date", (p) => date(p.date)],
];

const moderate = (row, action) => ({
  path: "/admin/moderation",
  body: { kind: row.kind, id: row.id, action },
});

export const SECTIONS = [
  {
    id: "overview",
    name: "Overview",
    about: "How Storely is doing today.",
  },
  {
    id: "users",
    name: "Users",
    about: "Everyone with an account, newest first.",
    search: "Name, email or store",
    empty: "No users match.",
    rows: (d) => d.users,
    columns: [
      ["Name", (u) => u.name],
      ["Email", (u) => u.email],
      ["Signed up", (u) => date(u.joined_at)],
      ["Plan", (u) => <Pill>{title(u.plan)}</Pill>],
      ["Stores", (u) => u.stores || "None"],
      ["Products", (u) => u.products],
    ],
  },
  {
    id: "stores",
    name: "Stores",
    about: "Suspending a store switches it off for buyers and tells the owner.",
    search: "Store, owner or city",
    empty: "No stores match.",
    rows: (d) => d.stores,
    columns: [
      ["Store", (s) => <Link href={`/store/${s.slug}`}>{s.name}</Link>],
      ["Owner", (s) => s.owner],
      ["City", (s) => s.city],
      ["Products", (s) => s.products],
      ["Orders", (s) => s.orders],
      ["Status", (s) => <Pill>{s.suspended ? "Suspended" : "Active"}</Pill>],
    ],
    actions: (s) => [
      {
        label: s.suspended ? "Restore" : "Suspend",
        danger: !s.suspended,
        confirm: `${s.suspended ? "Restore" : "Suspend"} “${s.name}”?`,
        path: `/admin/stores/${s.id}`,
        body: { suspended: !s.suspended },
      },
    ],
  },
  {
    id: "payments",
    name: "Payments",
    about: "Plan payments made through Bachs.",
    search: "Name or email",
    empty: "No payments yet.",
    cards: (d) => [
      ["Paid this month", formatPrice(d.paid_this_month)],
      ["Pending", d.pending],
      ["Failed", d.failed],
      ["Expiring in 7 days", d.expiring],
    ],
    rows: (d) => d.payments,
    columns: PAYMENT_COLUMNS,
  },
  {
    id: "signups",
    name: "Sign-ups",
    about: "People who asked for a code and haven’t finished signing up.",
    search: "Name or email",
    empty: "Nobody is waiting.",
    rows: (d) => d.signups,
    columns: [
      ["Name", (s) => s.name],
      ["Email", (s) => s.email],
      ["Codes sent", (s) => s.codes],
      ["Code", (s) => <Pill>{s.waiting ? "Waiting" : "Expired"}</Pill>],
    ],
  },
  {
    id: "moderation",
    name: "Moderation",
    about: "What buyers reported, and what is already hidden.",
    search: "Item or store",
    empty: "Nothing has been reported.",
    rows: (d) => d.items,
    columns: [
      ["Type", (i) => title(i.kind)],
      ["Item", (i) => i.item],
      ["Store", (i) => i.store],
      ["Reason", (i) => (i.reports ? `${i.reasons} (${i.reports})` : "—")],
      ["Status", (i) => <Pill>{i.hidden ? "Hidden" : "Visible"}</Pill>],
    ],
    actions: (i) => [
      {
        label: i.hidden ? "Restore" : "Hide",
        danger: !i.hidden,
        confirm: `${i.hidden ? "Restore" : "Hide"} “${i.item}”?`,
        ...moderate(i, i.hidden ? "restore" : "hide"),
      },
      ...(i.reports ? [{ label: "Dismiss", ...moderate(i, "dismiss") }] : []),
    ],
  },
  {
    id: "usage",
    name: "Usage",
    about: "The last seven days.",
    empty: "No visits or orders this week.",
    cards: (d) => [
      ["Store visits", d.visits],
      ["Active sellers", d.active_sellers],
      ["Orders", d.orders],
    ],
    rows: (d) => d.popular,
    columns: [
      ["Popular store", (s) => <Link href={`/store/${s.slug}`}>{s.name}</Link>],
      ["Visits", (s) => s.visits],
      ["Orders", (s) => s.orders],
    ],
  },
  {
    id: "log",
    name: "Activity log",
    about: "Every action an admin has taken.",
    search: "Action, item or admin",
    empty: "No actions yet.",
    rows: (d) => d.entries,
    columns: [
      ["When", (e) => new Date(e.when).toLocaleString("en-GB")],
      ["Admin", (e) => e.admin],
      ["Action", (e) => e.action],
      ["Item", (e) => e.item],
    ],
  },
];

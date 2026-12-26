// Sample data only. The developer replaces this with data from the backend.
export const SCREENS = {
  Overview: {
    cards: [["Total users", 128], ["New this week", 14], ["Stores", 96], ["Orders", 342], ["Free", 101], ["Pro", 21], ["Business", 6]],
    columns: ["User", "Plan", "Payment"],
    rows: [["Ada O.", "Pro", "Paid"], ["Tunde B.", "Business", "Pending"], ["Ngozi E.", "Pro", "Failed"]],
  },
  Users: {
    columns: ["Name", "Email", "Signed up", "Plan", "Stores", "Products"],
    rows: [["Ada O.", "ada@example.com", "3 Nov 2026", "Pro", "Ada Fabrics", 18], ["Tunde B.", "tunde@example.com", "20 Dec 2026", "Free", "Tunde’s Gadgets", 8], ["Ngozi E.", "ngozi@example.com", "8 Oct 2026", "Business", "Quick Kicks", 42]],
  },
  Stores: {
    columns: ["Store", "Owner", "City", "Products", "Orders", "Status"],
    rows: [["Tunde’s Gadgets", "Tunde B.", "Lagos", 8, 61, "Active"], ["Ada Fabrics", "Ada O.", "Ibadan", 18, 8, "Active"], ["Quick Kicks", "Ngozi E.", "Abuja", 42, 0, "Suspended"]],
    actions: ["Suspend", "Restore"],
  },
  Payments: {
    cards: [["Paid this month", "₦84,000"], ["Pending", 3], ["Failed", 2], ["Expiring in 7 days", 5]],
    columns: ["User", "Plan", "Months", "Status", "Date"],
    rows: [["Ada O.", "Pro", 1, "Paid", "12 Dec 2026"], ["Tunde B.", "Business", 3, "Pending", "24 Dec 2026"]],
  },
  "Sign-ups": {
    columns: ["Name", "Email", "Codes sent", "Code status"],
    rows: [["Bola A.", "bola@example.com", 1, "Waiting"], ["Emeka U.", "emeka@example.com", 3, "Expired"]],
  },
  Moderation: {
    columns: ["Type", "Item", "Store", "Reason", "Status"],
    rows: [["Product", "Fake phone", "Quick Kicks", "Scam", "Visible"], ["Review", "Abusive comment", "Ada Fabrics", "Offensive", "Visible"]],
    actions: ["Hide", "Restore"],
  },
  Usage: {
    cards: [["Visits this week", "1,240"], ["Active sellers", 38], ["Orders this week", 57]],
    columns: ["Popular store", "Visits", "Orders"],
    rows: [["Tunde’s Gadgets", 420, 19], ["Ada Fabrics", 210, 7]],
  },
  "Activity log": { columns: ["When", "Action", "Item"], rows: [] },
};

export const seller = {
  name: "Tunde Adeyemi",
  rating: 4.4,
};

export const sellerStores = [
  {
    slug: "tundes-gadgets",
    name: "Tunde’s Gadgets",
    deliveredBefore: 12, // delivered orders already counted
  },
  {
    slug: "sunday-phone-store",
    name: "Sunday Phone Store",
    deliveredBefore: 6,
  },
];

export const initialOrders = [
  {
    id: 1042,
    storeSlug: "tundes-gadgets",
    when: "Today, 9:41 AM",
    buyer: "Adaeze Okafor",
    items: [
      { name: "Power Bank", qty: 1 },
      { name: "Phone Case", qty: 1 },
    ],
    total: 19500,
    status: "new",
  },
  {
    id: 318,
    storeSlug: "sunday-phone-store",
    when: "Today, 8:15 AM",
    buyer: "Kunle Adebayo",
    items: [{ name: "Phone Case", qty: 2 }],
    total: 7000,
    status: "confirmed",
  },
  {
    id: 1040,
    storeSlug: "tundes-gadgets",
    when: "Yesterday",
    buyer: "Chioma Okeke",
    items: [{ name: "Power Bank", qty: 3 }],
    total: 47000,
    status: "delivered",
  },
];

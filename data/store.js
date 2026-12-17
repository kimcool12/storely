export const store = {
  name: "Ada’s Fashion Hub",
  slug: "adas-fashion-hub",
  location: "Lagos",
  verified: true,
  whatsappNumber: "2348030000000",
  deliveryFee: 1500,
  stats: {
    orders: 142,
    rating: 4.7,
    onTime: 98,
  },
  products: [
    { id: 1, name: "Black Shirt", price: 10000, category: "Shirts" },
    { id: 2, name: "Blue Cap", price: 3000, category: "Caps" },
    { id: 3, name: "White Sneakers", price: 18500, category: "Shoes" },
    { id: 4, name: "Ankara Shirt", price: 12000, category: "Shirts" },
  ],

  reviews: [
    {
      id: 1,
      name: "Chioma O.",
      rating: 5,
      text: "Fast delivery and the shirt fits perfectly. Paid when it arrived.",
      verified: true,
    },
    {
      id: 2,
      name: "Tunde A.",
      rating: 4,
      text: "Good quality. The seller replied quickly on WhatsApp.",
      verified: true,
    },
  ],
};

export const secondStore = {
  name: "Tunde's Gadgets",
  slug: "tundes-gadgets",
  location: "Ibadan",
  verified: false,
  whatsappNumber: "2348031111111",
  deliveryFee: 2000,
  stats: {
    orders: 12,
    rating: 4.2,
    onTime: 90,
  },
  products: [
    { id: 1, name: "Phone Case", price: 2500, category: "Accessories" },
    { id: 2, name: "Power Bank", price: 15000, category: "Accessories" },
    { id: 3, name: "Earbuds", price: 9000, category: "Audio" },
  ],
  reviews: [
    {
      id: 1,
      name: "Seun K.",
      rating: 4,
      text: "Good power bank. Arrived the same day.",
      verified: false,
    },

    {
      id: 2,
      name: "Seun K.",
      rating: 5,
      text: "Good power bank. Arrived the same day.",
      verified: false,
    },
  ],
};

const stores = [store, secondStore];

export function getStoreBySlug(slug) {
  return stores.find((s) => s.slug === slug);
}

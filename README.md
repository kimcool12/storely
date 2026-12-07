This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
storely/

├── app/ (routes only: what URLs exist)
│ ├── layout.js
│ ├── page.js (homepage)
│ ├── store/[slug]/page.js (buyer store page)
│ ├── cart/page.js
│ ├── dashboard/ (seller area, later)
│ └── api/ (backend routes, later)
├── components/
│ ├── ui/ (reusable everywhere: Button, Input, Badge, Card)
│ ├── layout/ (Navbar, Footer, SellerTabBar, Logo)
│ ├── home/ (homepage sections: Hero, HowItWorks, Pricing)
│ ├── store/ (StoreHeader, ProductCard, ReviewCard)
│ └── cart/ (CartItem, OrderSummary)
├── styles/
│ ├── \_variables.scss (colors, spacing, radius, font sizes)
│ ├── \_mixins.scss (reusable Sass snippets)
│ └── globals.scss (resets and base styles)
├── data/
│ └── store.js (fake data for now)
├── lib/ (helper functions: formatPrice, buildWhatsAppLink)
└── public/ (logo files, images)

import Link from "next/link";
import Logo from "@/components/layout/Logo/Logo";
import styles from "./Footer.module.scss";

// Fill these in. A link left empty is not shown.
// WhatsApp number: international format, digits only, e.g. 2348030000000
const WHATSAPP_NUMBER = "2349101842594";
const WHATSAPP_CHANNEL =
  " https://whatsapp.com/channel/0029VbEJ2XQ3wtb4S7HBfB3M";
const LINKEDIN = "https://www.linkedin.com/company/withstorely/";
const X_PROFILE = "https://x.com/withstorely";
const EMAIL = " founder@storely.digital";

// accepts 0910..., +234910... or 234910..., with or without spaces
function toWaNumber(input) {
  const digits = String(input).replace(/\D/g, "");
  if (digits.startsWith("234")) return digits;
  if (digits.startsWith("0")) return `234${digits.slice(1)}`;
  return digits;
}

const waNumber = toWaNumber(WHATSAPP_NUMBER);

const socials = [
  {
    label: "Message us on WhatsApp",
    href: waNumber
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent("Hi Storely, I have a question.")}`
      : "",
    icon: (
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    ),
  },
  {
    label: "Follow our WhatsApp channel",
    href: WHATSAPP_CHANNEL,
    stroke: true,
    icon: (
      <>
        <path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1z" />
        <path d="M15.5 8.5a5 5 0 010 7" />
        <path d="M18.5 5.5a9 9 0 010 13" />
      </>
    ),
  },
  {
    label: "Storely on LinkedIn",
    href: LINKEDIN,
    icon: (
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    ),
  },
  {
    label: "Storely on X",
    href: X_PROFILE,
    icon: (
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    ),
  },

  {
    label: "Email Storely",
    href: EMAIL
      ? `mailto:${EMAIL}?subject=${encodeURIComponent("Question about Storely")}`
      : "",
    stroke: true,
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 7l9 6 9-6" />
      </>
    ),
  },
].filter((item) => item.href);

const columns = [
  {
    title: "Product",
    links: [
      ["How it works", "/#how-it-works"],
      ["Features", "/#features"],
      ["Why buyers trust it", "/#trust"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Your account",
    links: [
      ["Create your store", "/signup"],
      ["Log in", "/login"],
      ["Reset password", "/forgot-password"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Logo reversed />
          <p>Shop from sellers you can trust.</p>

          {socials.length > 0 && (
            <div className={styles.socials}>
              {socials.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.social}
                  aria-label={item.label}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill={item.stroke ? "none" : "currentColor"}
                    stroke={item.stroke ? "currentColor" : "none"}
                    strokeWidth={item.stroke ? 2 : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </svg>
                </a>
              ))}
            </div>
          )}
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className={styles.title}>{column.title}</h2>
            {column.links.map(([label, href]) => (
              <Link key={href} href={href} className={styles.link}>
                {label}
              </Link>
            ))}
          </nav>
        ))}
        <p className={styles.copyright}>© 2027 Storely</p>
      </div>
    </footer>
  );
}

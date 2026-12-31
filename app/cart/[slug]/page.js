"use client";
import Link from "next/link";
import Input from "@/components/ui/Input/Input";
import { useCart } from "@/components/cart/CartProvider";
import { formatPrice } from "@/lib/formatPrice";
import styles from "./page.module.scss";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { buildOrderMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { useParams, useRouter } from "next/navigation";
import Button from "@/components/ui/Button/Button";
import BrandShell from "@/components/brand/BrandShell";
import { toBrand } from "@/lib/storeBrand";
import { RememberedLoading } from "@/components/loader/LoaderBrand";

const paymentOptions = [
  {
    id: "delivery",
    title: "Pay on delivery",
    detail: "Pay the seller when your order arrives.",
  },
  {
    id: "transfer",
    title: "Pay before delivery",
    detail:
      "Pay by bank transfer. The seller sends their account details on WhatsApp.",
  },
];

export default function CartPage() {
  const router = useRouter();
  const { slug } = useParams();
  const [store, setStore] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState("");

  const { getCart, updateQty, clearCart, getTotal, syncCart } = useCart();

  // the store, with today's prices and stock for whatever is in the cart
  useEffect(() => {
    let cancelled = false;
    api(`/public/stores/${slug}`)
      .then(({ store, products }) => {
        if (cancelled) return;
        setStore(store);
        syncCart(slug, products);
      })
      .catch((problem) => {
        if (!cancelled) setOrderError(problem.message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, syncCart]);
  const deliveryFee = store?.delivery_fee ?? 0;

  const backHref = `/store/${slug}`;

  const cart = getCart(slug);
  const total = getTotal(slug);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState("delivery");

  const grandTotal = total + deliveryFee;

  const isComplete =
    name.trim() !== "" && phone.trim() !== "" && address.trim() !== "";

  const paymentTitle = paymentOptions.find((o) => o.id === payment).title;

  const message = buildOrderMessage({
    storeName: store?.name ?? "the seller",
    cart,
    subtotal: total,
    deliveryFee,
    grandTotal,
    name,
    phone,
    address,
    paymentTitle,
  });

  const whatsappLink = store
    ? buildWhatsAppLink(store.whatsapp_number, message)
    : undefined;
  async function placeOrder() {
    if (!isComplete || placing || !store || cart.length === 0) return;

    setPlacing(true);
    setOrderError("");

    let placed;
    try {
      placed = await api(`/public/stores/${slug}/orders`, {
        method: "POST",
        body: {
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          payment,
          items: cart.map((item) => ({ product_id: item.id, qty: item.qty })),
        },
      });
    } catch (problem) {
      setPlacing(false);
      if (problem.code === "items_unavailable") {
        clearCart(slug);
        setOrderError(
          "Some items in your cart are no longer available, so we emptied it. Please add your items again.",
        );
      } else {
        setOrderError(problem.message);
      }
      return;
    }

    const orderRef = placed.ref;
    const finalMessage = buildOrderMessage({
      storeName: store.name,
      orderNumber: placed.number,
      cart,
      subtotal: total,
      deliveryFee,
      grandTotal,
      name,
      phone,
      address,
      paymentTitle,
    });

    // the Order sent page opens this when the buyer taps "Open WhatsApp chat"
    try {
      sessionStorage.setItem(
        `storely-wa-${orderRef.split("-")[1]}`,
        buildWhatsAppLink(store.whatsapp_number, finalMessage),
      );
    } catch {}

    clearCart(slug);
    router.push(`/order/${orderRef}/sent`);
  }

  if (!store && !orderError) return <RememberedLoading slug={slug} />;

  return (
    <BrandShell
      brand={
        store &&
        toBrand({
          slug,
          name: store.name,
          logoUrl: store.logo_url,
          color: store.brand_color,
          theme: store.theme,
          plan: store.plan,
          city: store.city,
          whatsappNumber: store.whatsapp_number,
        })
      }
    >
      <main className={styles.page}>
        <div className={styles.topbar}>
          <Link href={backHref} className={styles.backLink}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
            Back to store
          </Link>
        </div>
        <h1 className={styles.title}>Your cart</h1>

        <div className={styles.main}>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Items</h2>

          {cart.length === 0 ? (
            <>
              <p className={styles.empty}>Your cart is empty.</p>
              <Button href={backHref} size="compact">
                Browse products
              </Button>
            </>
          ) : (
            cart.map((item) => (
              <div key={item.id} className={styles.item}>
                <div className={styles.thumb}>
                  {item.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image_url} alt="" />
                  )}
                </div>
                <div className={styles.info}>
                  <p className={styles.name}>{item.name}</p>
                  <div className={styles.stepper}>
                    <button
                      className={styles.stepButton}
                      onClick={() => updateQty(slug, item.id, -1)}
                      disabled={item.qty === 1}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className={styles.qty}>{item.qty}</span>
                    <button
                      className={styles.stepButton}
                      onClick={() => updateQty(slug, item.id, 1)}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
                <p className={styles.linePrice}>
                  {formatPrice(item.price * item.qty)}
                </p>
              </div>
            ))
          )}
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Your details</h2>
          <Input
            label="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
          <Input
            label="Phone number"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0803 000 0000"
          />
          <Input
            label="Delivery address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, area, city"
          />
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Payment</h2>
          {paymentOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={payment === option.id}
              onClick={() => setPayment(option.id)}
              className={`${styles.option} ${payment === option.id ? styles.optionSelected : ""}`}
            >
              <span className={styles.radio}>
                {payment === option.id && <span className={styles.dot} />}
              </span>
              <span className={styles.optionText}>
                <span className={styles.optionTitle}>{option.title}</span>
                <span className={styles.optionDetail}>{option.detail}</span>
              </span>
            </button>
          ))}
        </section>

        </div>
        <div className={styles.aside}>
        {cart.length > 0 && (
          <section className={styles.card}>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Subtotal</span>
              <span className={styles.rowValue}>{formatPrice(total)}</span>
            </div>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Delivery</span>
              <span className={styles.rowValue}>
                {formatPrice(deliveryFee)}
              </span>
            </div>
            <div className={styles.divider} />
            <div className={styles.row}>
              <span className={styles.totalLabel}>Total</span>
              <span className={styles.totalValue}>
                {formatPrice(grandTotal)}
              </span>
            </div>
          </section>
        )}

        {cart.length > 0 && (
          <>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>
                Message the seller will receive
              </h2>
              <div className={styles.bubble}>
                <p className={styles.message}>{message}</p>
              </div>
            </section>

            <button
              type="button"
              className={styles.sendButton}
              onClick={placeOrder}
              disabled={!isComplete || placing}
              aria-disabled={!isComplete || placing}
            >
              {placing ? "Sending your order..." : "Send order on WhatsApp"}
            </button>

            {orderError && (
              <p className={styles.orderError} role="alert">
                {orderError}
              </p>
            )}

            {!isComplete && (
              <p className={styles.hint}>
                Fill in your name, phone number and address to send your order.
              </p>
            )}
          </>
        )}
        </div>
      </main>
    </BrandShell>
  );
}

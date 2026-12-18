import { formatPrice } from "@/lib/formatPrice";

export function buildOrderMessage({
  storeName,
  orderNumber,
  cart,
  subtotal,
  deliveryFee,
  grandTotal,
  name,
  phone,
  address,
  paymentTitle,
}) {
  const items = cart.map(
    (item) =>
      `${item.qty} x ${item.name} - ${formatPrice(item.price * item.qty)}`,
  );

  return [
    `Hello ${storeName}! I want to order${orderNumber ? ` (Order #${orderNumber})` : ""}:`,
    "",
    ...items,
    "",
    `Subtotal: ${formatPrice(subtotal)}`,
    `Delivery: ${formatPrice(deliveryFee)}`,
    `Total: ${formatPrice(grandTotal)}`,
    "",
    `Payment: ${paymentTitle}`,
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Address: ${address}`,
  ].join("\n");
}

export function buildWhatsAppLink(number, message) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

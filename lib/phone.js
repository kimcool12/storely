export function toWhatsAppNumber(input) {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("234"))
    return "234" + digits.slice(3).replace(/^0+/, "");
  if (digits.startsWith("0")) return "234" + digits.slice(1);
  return digits;
}

// 2348030000000 -> 0803 000 0000
export function formatPhone(number) {
  const digits = String(number ?? "").replace(/\D/g, "");
  const local = digits.startsWith("234") ? "0" + digits.slice(3) : digits;
  if (local.length === 11) {
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return local;
}

const phonePattern = /^(?:\+?91[\s-]?)?[6-9]\d{9}$/;

function readStoreConfig(env = process.env) {
  const minOrder = Number(env.MIN_ORDER_VALUE) || 0;
  // Comma-separated PIN code prefixes, e.g. "110,122,201". Empty = deliver everywhere.
  const servicePinPrefixes = (env.SERVICE_PIN_PREFIXES || "").split(",").map((value) => value.trim()).filter(Boolean);
  // Flat home-delivery charge, waived once the order reaches FREE_DELIVERY_ABOVE (0 = never waived).
  const deliveryFee = Math.max(0, Number(env.DELIVERY_FEE) || 0);
  const freeDeliveryAbove = Math.max(0, Number(env.FREE_DELIVERY_ABOVE) || 0);
  return { minOrder, servicePinPrefixes, deliveryFee, freeDeliveryAbove, currency: "INR" };
}

function computeDeliveryFee(subtotal, config = readStoreConfig()) {
  if (!config.deliveryFee) return 0;
  if (config.freeDeliveryAbove > 0 && Number(subtotal) >= config.freeDeliveryAbove) return 0;
  return config.deliveryFee;
}

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/[\s-]/g, "");
  if (!phonePattern.test(digits)) return null;
  return digits.slice(-10);
}

// Returns { value } with a sanitised address, or { error }.
function validateDeliveryAddress(input, config = readStoreConfig()) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "A delivery address is required." };
  const text = (value) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");
  const address = text(input.address);
  const city = text(input.city);
  const postalCode = text(input.postal_code);
  const phone = normalizePhone(input.phone);
  if (!phone) return { error: "Enter a valid 10-digit Indian mobile number." };
  if (address.length < 5 || address.length > 200) return { error: "Enter your full street address (5 to 200 characters)." };
  if (city.length < 2 || city.length > 80) return { error: "Enter your city." };
  if (!/^[1-9]\d{5}$/.test(postalCode)) return { error: "Enter a valid 6-digit PIN code." };
  if (config.servicePinPrefixes.length && !config.servicePinPrefixes.some((prefix) => postalCode.startsWith(prefix))) {
    return { error: "Sorry, home delivery is not available for this PIN code yet. Please call us to check." };
  }
  return { value: { phone, address, city, postal_code: postalCode } };
}

function validateEnquiry(input) {
  const { name, email, phone, message, product_slug: productSlug } = input || {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 120) return { error: "Enter your name." };
  if (typeof message !== "string" || message.trim().length < 10 || message.trim().length > 2000) return { error: "Message must be between 10 and 2000 characters." };
  const cleanEmail = typeof email === "string" ? email.trim() : "";
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { error: "Enter a valid email address." };
  const cleanPhone = phone ? normalizePhone(phone) : null;
  if (phone && !cleanPhone) return { error: "Enter a valid 10-digit mobile number." };
  if (!cleanEmail && !cleanPhone) return { error: "Share a phone number or an email so we can reply." };
  const slug = typeof productSlug === "string" && /^[a-z0-9-]{1,120}$/.test(productSlug) ? productSlug : null;
  return { value: { name: name.trim(), email: cleanEmail || null, phone: cleanPhone, message: message.trim(), product_slug: slug } };
}

// Customers may cancel until the team starts packing.
const customerCancellable = new Set(["pending", "confirmed"]);

module.exports = { computeDeliveryFee, customerCancellable, normalizePhone, readStoreConfig, validateDeliveryAddress, validateEnquiry };

export type CartLine = { productId: string; quantity: number; withAddon?: boolean };

// The same product with and without its add-on are separate cart lines.
const isLine = (line: CartLine, productId: string, withAddon: boolean) => line.productId === productId && Boolean(line.withAddon) === withAddon;

const cartStorageKey = "log-industries-cart";
const cartChangeEvent = "log-industries-cart-change";

export function subscribeToCart(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(cartChangeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(cartChangeEvent, onChange);
  };
}

export function getCartSnapshot() {
  return window.localStorage.getItem(cartStorageKey) ?? "[]";
}

export function getServerCartSnapshot() {
  return "[]";
}

export function parseCart(value: string): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((line): line is CartLine =>
      line !== null && typeof line === "object" &&
      typeof line.productId === "string" && Number.isInteger(line.quantity) &&
      line.quantity > 0 && line.quantity <= 99,
    );
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  window.localStorage.setItem(cartStorageKey, JSON.stringify(lines));
  window.dispatchEvent(new Event(cartChangeEvent));
}

export function addCartItem(productId: string | number, withAddon = false) {
  const normalizedId = String(productId);
  const lines = parseCart(getCartSnapshot());
  if (lines.some((line) => isLine(line, normalizedId, withAddon))) {
    writeCart(lines.map((line) => isLine(line, normalizedId, withAddon)
      ? { ...line, quantity: Math.min(line.quantity + 1, 99) }
      : line));
    return;
  }
  writeCart([...lines, { productId: normalizedId, quantity: 1, ...(withAddon ? { withAddon } : {}) }]);
}

export function setCartQuantity(productId: string, quantity: number, withAddon = false) {
  const lines = parseCart(getCartSnapshot());
  writeCart(quantity <= 0
    ? lines.filter((line) => !isLine(line, productId, withAddon))
    : lines.map((line) => isLine(line, productId, withAddon) ? { ...line, quantity: Math.min(quantity, 99) } : line));
}

export function removeCartItem(productId: string, withAddon = false) {
  setCartQuantity(productId, 0, withAddon);
}

export function clearCart() {
  writeCart([]);
}
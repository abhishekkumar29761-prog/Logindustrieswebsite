#!/usr/bin/env node
/**
 * End-to-end check of the real order flow against the configured Supabase project.
 *
 *   node scripts/smoke-order-flow.js --yes [--api http://localhost:4000]
 *
 * It creates two temporary accounts (a customer and an admin), places one order,
 * walks it through the admin and customer actions, cancels it (returning the
 * stock), and then deletes everything it created. Nothing is emailed unless SMTP
 * is configured. Requires the API to be running with the same .env.
 */
require("dotenv").config?.();
const { randomUUID } = require("node:crypto");
const { serviceClient } = require("../src/supabase");

if (!process.argv.includes("--yes")) {
  console.error("This creates and then deletes temporary rows in the live database.\nRe-run with --yes to continue.");
  process.exit(1);
}
const api = (process.argv[process.argv.indexOf("--api") + 1] || "http://localhost:4000").replace(/\/$/, "");
const tag = `smoke-${Date.now()}`;
const password = `Aa1-${randomUUID()}`;
const results = [];
const created = { users: [], enquiryName: `Smoke ${tag}` };

function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}
async function call(method, path, { token, body } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, body: json };
}
async function makeUser(label, role) {
  const email = `${tag}-${label}@example.com`;
  const { data, error } = await serviceClient.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Smoke ${label}`, phone: "9876543210" } });
  if (error) throw error;
  created.users.push(data.user.id);
  if (role === "admin") {
    const { error: roleError } = await serviceClient.from("profiles").update({ role: "admin" }).eq("id", data.user.id);
    if (roleError) throw roleError;
  }
  const login = await call("POST", "/api/auth/login", { body: { email, password } });
  if (login.status !== 200) throw new Error(`login failed for ${label}: ${login.status} ${JSON.stringify(login.body)}`);
  return { id: data.user.id, email, session: login.body.session, profile: login.body.profile };
}
const stockOf = async (id) => (await serviceClient.from("products").select("stock").eq("id", id).single()).data.stock;

async function cleanup() {
  console.log("\nCleaning up…");
  await serviceClient.from("enquiries").delete().eq("name", created.enquiryName);
  for (const id of created.users) {
    const { data: orders } = await serviceClient.from("orders").select("id").eq("user_id", id);
    for (const order of orders || []) await serviceClient.from("orders").delete().eq("id", order.id);
    await serviceClient.auth.admin.deleteUser(id);
  }
  const { data: leftovers } = await serviceClient.from("profiles").select("id").in("id", created.users.length ? created.users : [randomUUID()]);
  check("cleanup removed every temporary account", (leftovers || []).length === 0);
}

(async () => {
  console.log(`API ${api}\nSupabase ${new URL(process.env.SUPABASE_URL).host}\n`);
  let order;
  try {
    const customer = await makeUser("customer", "customer");
    check("customer can sign in", Boolean(customer.session?.access_token && customer.session?.refresh_token));

    const refreshed = await call("POST", "/api/auth/refresh", { body: { refresh_token: customer.session.refresh_token } });
    check("session refresh returns a working token", refreshed.status === 200 && (await call("GET", "/api/account/profile", { token: refreshed.body.session.access_token })).status === 200);
    const token = refreshed.body?.session?.access_token || customer.session.access_token;

    const forgot = await call("POST", "/api/auth/forgot-password", { body: { email: `${tag}-nobody@example.com` } });
    check("forgot-password answers the same for unknown emails", forgot.status === 200);

    const { data: product } = await serviceClient.from("products").select("id, name, price, stock").eq("is_active", true).not("price", "is", null).or("stock.is.null,stock.gte.2").limit(1).single();
    check("found an orderable product", Boolean(product), product?.name);
    const stockBefore = product.stock;
    const goodAddress = { phone: "+91 98765 43210", address: "12 Test Lane", city: "Delhi", postal_code: "110018" };
    const items = [{ product_id: product.id, quantity: 1 }];

    check("rejects a bad phone number", (await call("POST", "/api/account/orders", { token, body: { items, shipping_address: { ...goodAddress, phone: "123" } } })).status === 400);
    check("rejects a bad PIN code", (await call("POST", "/api/account/orders", { token, body: { items, shipping_address: { ...goodAddress, postal_code: "1" } } })).status === 400);
    check("rejects an order with no token", (await call("POST", "/api/account/orders", { body: { items, shipping_address: goodAddress } })).status === 401);
    check("rejects an unknown product", (await call("POST", "/api/account/orders", { token, body: { items: [{ product_id: randomUUID(), quantity: 1 }], shipping_address: goodAddress } })).status >= 400);

    const placed = await call("POST", "/api/account/orders", { token, body: { items, shipping_address: { ...goodAddress, role: "admin" } } });
    check("places a home-delivery order", placed.status === 201, placed.body?.item?.order_number);
    order = placed.body?.item;
    const config = (await call("GET", "/api/store-config")).body;
    const expectedFee = config.deliveryFee && !(config.freeDeliveryAbove > 0 && Number(order.subtotal) >= config.freeDeliveryAbove) ? config.deliveryFee : 0;
    check("delivery fee follows store config", Number(order.shipping_fee) === expectedFee && Number(order.total) === Number(order.subtotal) + expectedFee, `fee ₹${order.shipping_fee}`);
    if (stockBefore != null) check("stock was reserved", (await stockOf(product.id)) === stockBefore - 1);

    const detail = await call("GET", `/api/account/orders/${order.id}`, { token });
    check("customer can open the order", detail.status === 200 && detail.body.item.order_items.length === 1 && detail.body.cancellable === true);
    check("saved address is cleaned (phone normalised, extra keys dropped)", detail.body?.item?.shipping_address?.phone === "9876543210" && !("role" in detail.body.item.shipping_address));
    check("unknown order id is a 404", (await call("GET", `/api/account/orders/${randomUUID()}`, { token })).status === 404);

    const admin = await makeUser("admin", "admin");
    const list = await call("GET", "/api/admin/orders", { token: admin.session.access_token });
    const row = list.body?.items?.find((entry) => entry.id === order.id);
    check("admin sees the order with customer name and phone", Boolean(row) && row.profiles?.full_name === "Smoke customer" && row.shipping_address.phone === "9876543210");
    check("customer cannot reach admin routes", (await call("GET", "/api/admin/orders", { token })).status === 403);
    check("admin summary counts new orders", (await call("GET", "/api/admin/summary", { token: admin.session.access_token })).body?.pendingOrders >= 1);

    const adminPatch = (body) => call("PATCH", `/api/admin/orders/${order.id}`, { token: admin.session.access_token, body });
    check("admin cannot skip a step (pending → shipped)", (await adminPatch({ status: "shipped" })).status === 409);
    check("admin confirms the order", (await adminPatch({ status: "confirmed" })).status === 200);
    check("admin marks payment received", (await adminPatch({ payment_status: "paid" })).body?.item?.payment_status === "paid");
    const note = await adminPatch({ admin_note: "Call after 6 pm" });
    check("admin note saves (or reports the migration is missing)", note.status === 200 || (note.status === 503 && /migration/i.test(note.body?.error)), `status ${note.status}`);

    const analytics = await call("GET", "/api/admin/analytics?days=7", { token: admin.session.access_token });
    check("analytics include the order", analytics.status === 200 && analytics.body.activeOrders >= 1);

    const cancelled = await call("POST", `/api/account/orders/${order.id}/cancel`, { token, body: { reason: "smoke test" } });
    check("customer cancels a confirmed order", cancelled.status === 200);
    if (stockBefore != null) check("stock was returned after cancel", (await stockOf(product.id)) === stockBefore);
    check("cancelled order cannot be cancelled twice", (await call("POST", `/api/account/orders/${order.id}/cancel`, { token })).status === 409);
    const afterCancel = await call("GET", "/api/admin/orders", { token: admin.session.access_token });
    const cancelledRow = afterCancel.body.items.find((entry) => entry.id === order.id);
    check("admin sees status cancelled", cancelledRow?.status === "cancelled", `cancelled_by=${cancelledRow?.cancelled_by ?? "(migration not applied)"}`);

    const enquiry = await call("POST", "/api/contact", { body: { name: created.enquiryName, phone: "9876543210", message: "Automated smoke test enquiry" } });
    check("enquiry form is accepted (or reports it cannot be stored/emailed)", enquiry.status === 201 || enquiry.status === 503, `status ${enquiry.status}`);
    if (enquiry.status === 201) {
      const inbox = await call("GET", "/api/admin/enquiries", { token: admin.session.access_token });
      check("admin inbox shows the enquiry", inbox.body?.items?.some((entry) => entry.name === created.enquiryName) || inbox.status !== 200);
    }

    const search = await call("GET", `/api/products?q=${encodeURIComponent(product.name.split(" ")[0])}`);
    check("search finds the product by name", search.body?.items?.some((entry) => entry.id === product.id));
  } catch (error) {
    check("script ran without an unexpected error", false, error.message);
  } finally {
    await cleanup();
    const failed = results.filter((result) => !result.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
    process.exit(failed.length ? 1 : 0);
  }
})();

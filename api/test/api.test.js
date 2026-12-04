process.env.SUPABASE_URL = "";
process.env.SUPABASE_ANON_KEY = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";

const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const { authenticate } = require("../src/middleware/auth");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("health endpoint reports API availability without exposing configuration secrets", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.service, "logindustries-api");
  assert.equal(body.supabaseConfigured, false);
  assert.equal("serviceRoleKey" in body, false);
});

test("database-backed catalog fails closed when Supabase is not configured", async () => {
  const response = await fetch(`${baseUrl}/api/products`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.match(body.error, /Supabase is not configured/);
});

test("login CORS allows the official storefront domains", async () => {
  for (const origin of ["https://logindustries.com", "https://www.logindustries.com"]) {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  }
});

test("login CORS rejects unconfigured storefront domains", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://untrusted.example",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("admin upload endpoint rejects requests without an admin bearer token", async () => {
  const response = await fetch(`${baseUrl}/api/admin/uploads`, { method: "POST" });
  const body = await response.json();
  assert.equal(response.status, 401);
  assert.match(body.error, /Authentication token required/);
});

test("admin authorization rejects a customer profile", async () => {
  const middleware = authenticate("admin", {
    authClient: { auth: { getUser: async () => ({ data: { user: { id: "customer-1" } }, error: null }) } },
    serviceClient: {
      from: () => ({
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: { role: "customer" }, error: null }),
      }),
    },
  });
  let status;
  let responseBody;
  const response = {
    status(code) { status = code; return this; },
    json(body) { responseBody = body; return this; },
  };
  await middleware({ get: () => "Bearer valid-test-token" }, response, () => assert.fail("non-admin must not continue"));
  assert.equal(status, 403);
  assert.equal(responseBody.error, "Admin role required.");
});

test("product upload accepts only JPG, PNG, and WebP content types", () => {
  assert.equal(app.locals.isAllowedProductImageType("image/jpeg"), true);
  assert.equal(app.locals.isAllowedProductImageType("image/png"), true);
  assert.equal(app.locals.isAllowedProductImageType("image/webp"), true);
  assert.equal(app.locals.isAllowedProductImageType("image/gif"), false);
  assert.equal(app.locals.isAllowedProductImageType("application/pdf"), false);
});

test("products support up to 50 image URLs", () => {
  const images = Array.from({ length: 50 }, (_, index) => `https://example.com/${index}.jpg`);
  assert.equal(app.locals.maxProductImages, 50);
  assert.equal(app.locals.isValidProductImages(images), true);
  assert.equal(app.locals.isValidProductImages([...images, "https://example.com/51.jpg"]), false);
  assert.equal(app.locals.isValidProductImages(["not-a-url"]), false);
});

test("product reviews require a valid star rating, title, and review body", () => {
  const valid = app.locals.validateProductReview({ rating: 5, title: "Great product", body: "Works exactly as described." });
  assert.deepEqual(valid.value, { rating: 5, title: "Great product", body: "Works exactly as described." });
  assert.match(app.locals.validateProductReview({ rating: 0, title: "Great", body: "Long enough review." }).error, /Rating/);
  assert.match(app.locals.validateProductReview({ rating: 4, title: "ok", body: "Long enough review." }).error, /title/);
  assert.match(app.locals.validateProductReview({ rating: 4, title: "Great product", body: "short" }).error, /Review must/);
});

test("product tagline and FAQs are optional, trimmed and validated", () => {
  const { validateProductExtras } = app.locals;
  assert.deepEqual(validateProductExtras({}).value, {});
  assert.deepEqual(validateProductExtras({ tagline: "  ", faqs: [] }).value, { tagline: null, faqs: [] });
  assert.deepEqual(validateProductExtras({ faqs: [{ question: " Q? ", answer: " A ", extra: 1 }] }).value, { faqs: [{ question: "Q?", answer: "A" }] });
  assert.match(validateProductExtras({ tagline: "x".repeat(201) }).error, /tagline/);
  assert.match(validateProductExtras({ faqs: [{ question: "Q?", answer: "" }] }).error, /FAQ/);
  assert.match(validateProductExtras({ faqs: "nope" }).error, /faqs/);
});

test("Google sign-in fails closed when Supabase is not configured", async () => {
  const response = await fetch(`${baseUrl}/api/auth/google`);
  assert.equal(response.status, 503);
});

test("stock status and add-on are validated", () => {
  const { validateProductExtras } = app.locals;
  assert.deepEqual(validateProductExtras({ availability: "coming_soon" }).value, { availability: "coming_soon" });
  assert.ok(validateProductExtras({ availability: "later" }).error);
  assert.deepEqual(validateProductExtras({ addon_name: " Electric lock ", addon_price: 1500 }).value, { addon_name: "Electric lock", addon_price: 1500 });
  assert.deepEqual(validateProductExtras({ addon_name: "", addon_price: null }).value, { addon_name: null, addon_price: null });
  assert.ok(validateProductExtras({ addon_name: "Electric lock", addon_price: null }).error);
  assert.ok(validateProductExtras({ addon_name: "Electric lock", addon_price: -1 }).error);
});

test("unknown API paths return a JSON 404", async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  const body = await response.json();
  assert.equal(response.status, 404);
  assert.equal(body.error, "Route not found.");
});

test("API sets security response headers", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-powered-by"), null);
});
const { readStoreConfig, validateDeliveryAddress, validateEnquiry, normalizePhone } = require("../src/validation");

test("delivery address requires a valid mobile, street, city and PIN code", () => {
  const good = { phone: "+91 98765 43210", address: "12 Main Road", city: "Delhi", postal_code: "110018" };
  assert.deepEqual(validateDeliveryAddress(good).value, { phone: "9876543210", address: "12 Main Road", city: "Delhi", postal_code: "110018" });
  assert.ok(validateDeliveryAddress({ ...good, phone: "12345" }).error);
  assert.ok(validateDeliveryAddress({ ...good, address: "a" }).error);
  assert.ok(validateDeliveryAddress({ ...good, city: "" }).error);
  assert.ok(validateDeliveryAddress({ ...good, postal_code: "11001" }).error);
  assert.ok(validateDeliveryAddress(null).error);
  assert.equal(normalizePhone("0000000000"), null);
});

test("delivery address strips unknown keys and honours the service area", () => {
  const config = readStoreConfig({ SERVICE_PIN_PREFIXES: "110, 122" });
  const address = { phone: "9876543210", address: "12 Main Road", city: "Delhi", postal_code: "110018", role: "admin" };
  assert.equal("role" in validateDeliveryAddress(address, config).value, false);
  assert.ok(validateDeliveryAddress({ ...address, postal_code: "400001" }, config).error);
  assert.ok(validateDeliveryAddress({ ...address, postal_code: "122001" }, config).value);
});

test("enquiries need a name, a message and a way to reply", () => {
  assert.ok(validateEnquiry({ name: "A", message: "long enough message", phone: "9876543210" }).error);
  assert.ok(validateEnquiry({ name: "Asha", message: "short" , phone: "9876543210" }).error);
  assert.ok(validateEnquiry({ name: "Asha", message: "long enough message" }).error);
  assert.equal(validateEnquiry({ name: "Asha", message: "long enough message", email: "a@b.co" }).value.email, "a@b.co");
});

test("malformed JSON returns 400 instead of leaking a parser error", async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /valid JSON/);
});

test("new account, order and admin routes reject anonymous callers", async () => {
  for (const [method, path] of [["GET", "/api/account/orders/abc"], ["POST", "/api/account/orders/abc/cancel"], ["GET", "/api/admin/enquiries"], ["POST", "/api/admin/categories"], ["GET", "/api/admin/analytics"], ["GET", "/api/supabase-status"]]) {
    const response = await fetch(`${baseUrl}${path}`, { method });
    assert.ok([401, 503].includes(response.status), `${method} ${path} -> ${response.status}`);
  }
});

test("store config is public and reports delivery rules", async () => {
  const body = await (await fetch(`${baseUrl}/api/store-config`)).json();
  assert.equal(body.deliveryFee, 0);
  assert.ok(Array.isArray(body.servicePinPrefixes));
});

test("category validation enforces slug and name", () => {
  const { validateCategory } = app.locals;
  assert.ok(validateCategory({ slug: "Bad Slug", name: "X" }).error);
  assert.ok(validateCategory({ slug: "ok-slug", name: "" }).error);
  assert.deepEqual(validateCategory({ slug: "ok-slug", name: " Locks " }).value, { slug: "ok-slug", name: "Locks" });
});

test("analytics ignore cancelled orders in revenue and rank top products", () => {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const day = new Date().toISOString();
  const result = app.locals.buildAnalytics([
    { status: "delivered", payment_status: "paid", total: 1000, created_at: day, order_items: [{ product_name: "Lock", quantity: 2, line_total: 1000 }] },
    { status: "pending", payment_status: "pending", total: 500, created_at: day, order_items: [{ product_name: "Lock", quantity: 1, line_total: 500 }] },
    { status: "cancelled", payment_status: "pending", total: 9999, created_at: day, order_items: [{ product_name: "Gone", quantity: 9, line_total: 9999 }] },
  ], 7, since);
  assert.equal(result.revenue, 1500);
  assert.equal(result.paidRevenue, 1000);
  assert.equal(result.outstanding, 500);
  assert.equal(result.statuses.cancelled, 1);
  assert.equal(result.topProducts[0].name, "Lock");
  assert.equal(result.topProducts.length, 1);
});

const { computeDeliveryFee } = require("../src/validation");
const { sendOrderStatusEmail } = require("../src/mailer");

test("delivery fee is flat, and waived above the free-delivery threshold", () => {
  assert.equal(computeDeliveryFee(500, readStoreConfig({})), 0);
  const flat = readStoreConfig({ DELIVERY_FEE: "60" });
  assert.equal(computeDeliveryFee(500, flat), 60);
  const waived = readStoreConfig({ DELIVERY_FEE: "60", FREE_DELIVERY_ABOVE: "1000" });
  assert.equal(computeDeliveryFee(999, waived), 60);
  assert.equal(computeDeliveryFee(1000, waived), 0);
  assert.equal(readStoreConfig({ DELIVERY_FEE: "-5" }).deliveryFee, 0);
});

test("product search matches name, description and category and is injection-safe", () => {
  const { buildSearchFilter } = app.locals;
  assert.equal(buildSearchFilter("   "), null);
  assert.equal(buildSearchFilter(undefined), null);
  assert.equal(buildSearchFilter("water tank"), "name.ilike.%water tank%,description.ilike.%water tank%,category_slug.ilike.%water-tank%");
  const hostile = buildSearchFilter("a),is_active.eq.false,(b");
  assert.equal(hostile.split(",").length, 3, "commas and brackets from the customer must not add filters");
  assert.match(buildSearchFilter("100%"), /100\\%/);
});

test("customers are only emailed for meaningful order status changes", async () => {
  assert.equal((await sendOrderStatusEmail({ order: { id: "1", order_number: "LI-1" }, to: "a@b.co", status: "processing" })).reason, "no-template");
  assert.equal((await sendOrderStatusEmail({ order: { id: "1", order_number: "LI-1" }, to: "a@b.co", status: "shipped" })).reason, "mail-not-configured");
  assert.equal((await sendOrderStatusEmail({ order: { id: "1", order_number: "LI-1" }, to: undefined, status: "shipped" })).reason, "no-template");
});

test("Google summary falls back to nulls without an API key", async () => {
  const saved = [process.env.GOOGLE_PLACES_API_KEY, process.env.GOOGLE_PLACE_ID];
  delete process.env.GOOGLE_PLACES_API_KEY; delete process.env.GOOGLE_PLACE_ID;
  const body = await (await fetch(`${baseUrl}/api/google-summary`)).json();
  assert.deepEqual(body, { rating: null, count: null });
  [process.env.GOOGLE_PLACES_API_KEY, process.env.GOOGLE_PLACE_ID] = saved.map((value) => value ?? "");
});

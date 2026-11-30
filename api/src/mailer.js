const nodemailer = require("nodemailer");

let transport;

function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransport() {
  if (!mailConfigured()) return null;
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

// Never throws: a mail problem must not fail the customer's order.
async function sendMail({ to, subject, text, html, replyTo }) {
  const mailer = getTransport();
  if (!mailer || !to) return { sent: false, reason: "mail-not-configured" };
  try {
    await mailer.sendMail({
      from: process.env.MAIL_FROM || `LOG Industries <${process.env.SMTP_USER}>`,
      to, subject, text, html, replyTo,
    });
    return { sent: true };
  } catch (error) {
    console.error("Mail delivery failed:", error.message);
    return { sent: false, reason: "mail-failed" };
  }
}

const adminEmail = () => process.env.ADMIN_NOTIFY_EMAIL || "industrieslog@gmail.com";
const siteUrl = () => (process.env.SITE_URL || "https://www.logindustries.com").replace(/\/+$/, "");
const money = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

function orderLines(order, items) {
  return items.map((item) => `${item.name} × ${item.quantity}`).join("\n");
}

function notifyAdminNewOrder({ order, customer, address, items }) {
  const addressText = [address.address, address.city, address.postal_code].filter(Boolean).join(", ");
  const text = [
    `New home delivery order ${order.order_number}`,
    `Total: ${money(order.total)}`,
    "",
    `Customer: ${customer.name || "Customer"}`,
    `Phone: ${address.phone}`,
    `Address: ${addressText}`,
    "",
    orderLines(order, items),
    "",
    `Manage it: ${siteUrl()}/admin/orders`,
  ].join("\n");
  const html = `<h2>New order ${escapeHtml(order.order_number)}</h2><p><strong>Total ${escapeHtml(money(order.total))}</strong> · Home delivery</p>
<p>${escapeHtml(customer.name || "Customer")}<br>📞 <a href="tel:${escapeHtml(address.phone)}">${escapeHtml(address.phone)}</a><br>${escapeHtml(addressText)}</p>
<ul>${items.map((item) => `<li>${escapeHtml(item.name)} × ${item.quantity}</li>`).join("")}</ul>
<p><a href="${siteUrl()}/admin/orders">Open orders in admin</a></p>`;
  return sendMail({ to: adminEmail(), subject: `New order ${order.order_number} · ${money(order.total)}`, text, html });
}

function sendCustomerConfirmation({ order, to, address, items }) {
  const addressText = [address.address, address.city, address.postal_code].filter(Boolean).join(", ");
  const text = [
    `Thank you for your order ${order.order_number}.`,
    "",
    orderLines(order, items),
    "",
    `Order value: ${money(order.total)} (home delivery)`,
    `Delivery address: ${addressText}`,
    "",
    "Our team will call you to confirm delivery and payment. You can follow the order here:",
    `${siteUrl()}/user/orders/${order.id}`,
    "",
    "LOG Industries · +91 99102 52510",
  ].join("\n");
  const html = `<h2>Thank you for your order ${escapeHtml(order.order_number)}</h2>
<ul>${items.map((item) => `<li>${escapeHtml(item.name)} × ${item.quantity}</li>`).join("")}</ul>
<p>Order value: <strong>${escapeHtml(money(order.total))}</strong> (home delivery)<br>Delivery address: ${escapeHtml(addressText)}</p>
<p>Our team will call you to confirm delivery and payment.</p>
<p><a href="${siteUrl()}/user/orders/${order.id}">Track your order</a></p><p>LOG Industries · +91 99102 52510</p>`;
  return sendMail({ to, subject: `Order ${order.order_number} received`, text, html, replyTo: adminEmail() });
}

function notifyAdminEnquiry({ name, email, phone, message, productSlug }) {
  const text = `New enquiry from ${name}\nPhone: ${phone || "-"}\nEmail: ${email || "-"}\nProduct: ${productSlug || "-"}\n\n${message}`;
  const html = `<h2>New enquiry</h2><p>${escapeHtml(name)} · ${escapeHtml(phone || "-")} · ${escapeHtml(email || "-")}<br>Product: ${escapeHtml(productSlug || "-")}</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`;
  return sendMail({ to: adminEmail(), subject: `Enquiry from ${name}`, text, html, replyTo: email || undefined });
}

const statusCopy = {
  confirmed: { subject: "is confirmed", line: "Good news — our team has confirmed your order and is getting it ready." },
  shipped: { subject: "is out for delivery", line: "Your order is on its way to you. Please keep your phone handy for the delivery call." },
  delivered: { subject: "was delivered", line: "Your order has been delivered. Thank you for shopping with LOG Industries! If you liked the product, a review helps other customers." },
  cancelled: { subject: "was cancelled", line: "Your order has been cancelled and any reserved stock released. If you didn't expect this, please call us." },
};

function sendOrderStatusEmail({ order, to, status }) {
  const copy = statusCopy[status];
  if (!copy || !to) return Promise.resolve({ sent: false, reason: "no-template" });
  const link = `${siteUrl()}/user/orders/${order.id}`;
  const text = `Your order ${order.order_number} ${copy.subject}.\n\n${copy.line}\n\nView your order: ${link}\n\nLOG Industries · +91 99102 52510`;
  const html = `<h2>Order ${escapeHtml(order.order_number)} ${escapeHtml(copy.subject)}</h2><p>${escapeHtml(copy.line)}</p><p><a href="${link}">View your order</a></p><p>LOG Industries · +91 99102 52510</p>`;
  return sendMail({ to, subject: `Order ${order.order_number} ${copy.subject}`, text, html, replyTo: adminEmail() });
}

module.exports = { sendOrderStatusEmail, mailConfigured, notifyAdminEnquiry, notifyAdminNewOrder, sendCustomerConfirmation, sendMail };

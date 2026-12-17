import crypto from "node:crypto";

export function productConfig() {
  const pricePhp = Number(process.env.PRODUCT_PRICE_PHP || "199");
  return {
    name: process.env.PRODUCT_NAME || "My Digital File",
    description:
      process.env.PRODUCT_DESCRIPTION ||
      "Pay via GCash QR, submit your payment details, and receive your file by email after verification.",
    pricePhp,
    priceFormatted: `₱${pricePhp.toLocaleString("en-PH", {
      minimumFractionDigits: pricePhp % 1 ? 2 : 0,
      maximumFractionDigits: 2,
    })}`,
    fileName: process.env.PRODUCT_FILE_NAME || "my-digital-file.zip",
  };
}

export function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.includes("replace_me")) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// Signed approve token: the seller's one-tap "payment verified, send the file"
// link in their email. HMAC-signed so buyers cannot forge an approval.
export function signToken(payload) {
  const secret = requireEnv("ADMIN_SECRET");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token) {
  try {
    const secret = requireEnv("ADMIN_SECRET");
    const [body, sig] = String(token || "").split(".");
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", secret).update(body).digest("base64url");
    if (sig.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

async function sendGmail({ to, subject, html, text, attachments }) {
  const nodemailer = (await import("nodemailer")).default;
  const user = requireEnv("GMAIL_USER");
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: requireEnv("GMAIL_APP_PASSWORD") },
  });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || `My Store <${user}>`,
    to,
    subject,
    html,
    text,
    attachments,
  });
}

async function fetchProductFile() {
  const pathname = process.env.PRODUCT_BLOB_PATHNAME;
  if (pathname) {
    const { get } = await import("@vercel/blob");
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) {
      throw new Error(`Private file not found in Vercel Blob: ${pathname}`);
    }
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }
  const url = process.env.PRODUCT_FILE_PRIVATE_URL;
  if (url) {
    const token = process.env.PRODUCT_FILE_BEARER_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error(`Could not fetch private product file (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  throw new Error("Set PRODUCT_BLOB_PATHNAME or PRODUCT_FILE_PRIVATE_URL");
}

async function createSignedDownloadUrl() {
  const pathname = process.env.PRODUCT_BLOB_PATHNAME;
  if (!pathname) return null;
  try {
    const { issueSignedToken, presignUrl } = await import("@vercel/blob");
    const token = await issueSignedToken({ pathname, operations: ["get"] });
    const { presignedUrl } = await presignUrl(token, {
      pathname,
      operation: "get",
      access: "private",
      validUntil: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days (max)
    });
    return presignedUrl;
  } catch (err) {
    console.error("Signed download URL failed:", err.message);
    return null;
  }
}

// Called only after the seller manually verified the GCash payment and
// clicked the approve link in their email.
export async function deliverToBuyer({ email, orderId }) {
  const product = productConfig();
  const mode = (process.env.DELIVERY_MODE || "link").toLowerCase();
  const maxAttachBytes = Number(process.env.MAX_ATTACH_MB || "20") * 1024 * 1024;
  const downloadUrl = mode === "attachment" ? null : await createSignedDownloadUrl();
  let attachment = null;

  if (mode !== "link") {
    const buffer = await fetchProductFile();
    if (buffer.length <= maxAttachBytes) {
      attachment = { filename: product.fileName, content: buffer };
    } else if (!downloadUrl) {
      throw new Error("File too big to attach and no signed download link available. Use private Vercel Blob storage.");
    }
  }
  if (!attachment && !downloadUrl) throw new Error("No attachment and no download link available");

  const linkBlock = downloadUrl
    ? `<p style="margin:24px 0"><a href="${downloadUrl}" style="background:#111;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">Download your file</a></p><p style="color:#666;font-size:13px">This private download link expires in 7 days. Save the file after downloading.</p>`
    : "";
  const attachNote = attachment
    ? `<p>Your file is also <strong>attached to this email</strong> (${escapeHtml(product.fileName)}).</p>`
    : "";
  await sendGmail({
    to: email,
    subject: `Your file is here: ${product.name}`,
    html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#111">
      <h1 style="font-size:24px;margin:0 0 12px">Thank you for your purchase!</h1>
      <p>Your GCash payment for <strong>${escapeHtml(product.name)}</strong> (${product.priceFormatted}) has been verified.</p>
      ${attachNote}${linkBlock}
      <p style="color:#666;font-size:13px;margin-top:32px">Order ID: ${escapeHtml(orderId)}<br/>Need help? Reply to this email.</p>
    </div>`,
    text: `Thank you for your purchase!\n\nYour GCash payment for ${product.name} (${product.priceFormatted}) has been verified.\n${attachment ? `Your file (${product.fileName}) is attached.\n` : ""}${downloadUrl ? `Download (expires in 7 days): ${downloadUrl}\n` : ""}\nOrder ID: ${orderId}`,
    attachments: attachment ? [attachment] : undefined,
  });
}

// Email to the seller with the buyer's payment details + screenshot and the
// one-tap approve link. Seller checks their GCash transaction history first.
export async function notifySeller({ order, approveUrl, screenshot }) {
  const product = productConfig();
  const sellerEmail = process.env.SELLER_EMAIL || requireEnv("GMAIL_USER");
  await sendGmail({
    to: sellerEmail,
    subject: `New order ${order.orderId}: ${product.priceFormatted} GCash payment to verify`,
    html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:28px 20px;color:#111">
      <h1 style="font-size:22px;margin:0 0 14px">New order — verify GCash payment</h1>
      <p><strong>Product:</strong> ${escapeHtml(product.name)} (${product.priceFormatted})<br/>
      <strong>Buyer email:</strong> ${escapeHtml(order.email)}<br/>
      <strong>GCash reference no.:</strong> ${escapeHtml(order.reference)}<br/>
      <strong>Sender name/number:</strong> ${escapeHtml(order.senderName || "(not provided)")}<br/>
      <strong>Order ID:</strong> ${escapeHtml(order.orderId)}</p>
      <p style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 14px;font-size:14px">
      Bago mo i-approve: buksan ang GCash app mo at i-check sa transaction history na
      <strong>totoong pumasok</strong> ang ${product.priceFormatted} na may reference number na ito.
      Huwag umasa sa screenshot lang — pwede itong i-fake.</p>
      <p style="margin:24px 0"><a href="${approveUrl}" style="background:#16a34a;color:#fff;padding:15px 30px;border-radius:999px;text-decoration:none;font-weight:700;display:inline-block">✓ Verified — send the file</a></p>
      <p style="color:#666;font-size:13px">Pag pinindot mo ito, automatic ma-email sa buyer ang private download link. Huwag i-share ang link na ito.</p>
    </div>`,
    text: `New order ${order.orderId}\nProduct: ${product.name} (${product.priceFormatted})\nBuyer email: ${order.email}\nGCash reference: ${order.reference}\nSender: ${order.senderName || "(not provided)"}\n\nCheck your GCash transaction history first, then approve here:\n${approveUrl}`,
    attachments: screenshot
      ? [{ filename: screenshot.filename, content: screenshot.buffer }]
      : undefined,
  });
}

export async function sendBuyerPending({ email, orderId }) {
  const product = productConfig();
  await sendGmail({
    to: email,
    subject: `Order received: ${product.name}`,
    html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#111">
      <h1 style="font-size:24px;margin:0 0 12px">Order received!</h1>
      <p>We received your GCash payment details for <strong>${escapeHtml(product.name)}</strong>.
      Your file will be sent to this email after we verify your payment. Please wait a bit and check your spam folder too.</p>
      <p style="color:#666;font-size:13px;margin-top:28px">Order ID: ${escapeHtml(orderId)}</p>
    </div>`,
    text: `Order received!\n\nWe received your GCash payment details for ${product.name}. Your file will be sent to this email after verification.\n\nOrder ID: ${orderId}`,
  });
}

export function siteOrigin(request) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

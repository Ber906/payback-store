import crypto from "node:crypto";
import {
  isValidEmail, signToken, notifySeller, sendBuyerPending, siteOrigin, json,
} from "../lib/store.js";

// Buyer submits GCash payment details. Seller gets an email with an approve
// link; nothing is sent to the buyer until the seller verifies in GCash.
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { email, reference, senderName, screenshotBase64, website } = body;

    if (website) return json({ ok: true }); // honeypot: silently drop bots
    if (!isValidEmail(email || "")) {
      return json({ error: "Please enter a valid email address." }, 400);
    }
    const cleanRef = String(reference || "").replace(/[\s-]/g, "");
    if (!/^[A-Za-z0-9]{6,30}$/.test(cleanRef)) {
      return json({ error: "Please enter the GCash reference number from your payment receipt." }, 400);
    }
    let screenshot = null;
    if (screenshotBase64) {
      if (typeof screenshotBase64 !== "string" || screenshotBase64.length > 3_500_000) {
        return json({ error: "Screenshot is too large. Please upload a smaller image." }, 400);
      }
      screenshot = {
        filename: "gcash-payment-proof.jpg",
        buffer: Buffer.from(screenshotBase64, "base64"),
      };
    }

    const orderId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const order = {
      orderId,
      email: email.trim().toLowerCase(),
      reference: cleanRef,
      senderName: String(senderName || "").slice(0, 80),
    };
    const token = signToken({
      email: order.email,
      orderId,
      reference: cleanRef,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });
    const approveUrl = `${siteOrigin(request)}/api/approve?token=${encodeURIComponent(token)}`;

    await notifySeller({ order, approveUrl, screenshot });
    sendBuyerPending({ email: order.email, orderId }).catch((err) =>
      console.error("buyer pending email failed:", err.message)
    );
    return json({ ok: true, orderId });
  } catch (err) {
    console.error("order error:", err.message);
    return json({ error: "Could not submit your order right now. Please try again later." }, 500);
  }
}

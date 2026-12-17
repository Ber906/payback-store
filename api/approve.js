import { verifyToken, deliverToBuyer, escapeHtml } from "../lib/store.js";

function page(title, message, ok) {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
    <title>${escapeHtml(title)}</title></head>
    <body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#000;color:#fff;display:flex;justify-content:center;padding:56px 20px;text-align:center">
    <main style="max-width:420px"><div style="font-size:52px;margin-bottom:16px">${ok ? "✓" : "⚠"}</div>
    <h1 style="font-size:26px;margin:0 0 12px">${escapeHtml(title)}</h1>
    <p style="color:rgba(255,255,255,.72);line-height:1.6">${escapeHtml(message)}</p></main></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

// Seller clicks this from their email AFTER checking the payment in GCash.
export async function GET(request) {
  const token = new URL(request.url).searchParams.get("token");
  const payload = verifyToken(token);
  if (!payload) {
    return page("Invalid or expired link", "This approve link is not valid anymore. Ask the buyer to submit their order again.", false);
  }
  try {
    await deliverToBuyer({ email: payload.email, orderId: payload.orderId });
    return page(
      "Na-send na ang file!",
      `Ang private download link ay na-email na kay ${payload.email} (Order ${payload.orderId}). Huwag nang pindutin ulit ang link para hindi ma-duplicate ang email.`,
      true
    );
  } catch (err) {
    console.error("approve error:", err.message);
    return page("May error sa pag-send", "Hindi na-send ang email. I-check ang Vercel env vars at private file storage, tapos pindutin ulit ang approve link.", false);
  }
}

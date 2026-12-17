import { productConfig, json } from "../lib/store.js";

export function GET() {
  const p = productConfig();
  return json({ name: p.name, description: p.description, priceFormatted: p.priceFormatted });
}

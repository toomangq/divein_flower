import { revokeSessionToken } from "../../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    const token = request.headers.get("x-admin-token") || "";
    await revokeSessionToken(token);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("POST /api/auth/logout error:", err);
    return Response.json({ ok: true });
  }
}

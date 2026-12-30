import { getAuthRecord, getBlobToken, isAuthorizedRequest } from "../../lib/vercel-store.mjs";

export async function GET(request) {
  try {
    const rec = await getAuthRecord();
    const authenticated = await isAuthorizedRequest(request);
    return Response.json({
      authenticated,
      isDefault: !!rec.isDefault,
      blobConnected: Boolean(getBlobToken()),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)
    });
  } catch (err) {
    console.error("GET /api/auth/status error:", err);
    return Response.json({ authenticated: false, isDefault: false, blobConnected: false });
  }
}

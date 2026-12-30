import { getAuthRecord, isAuthorizedRequest } from "../../lib/vercel-store.mjs";

export async function GET(request) {
  try {
    const rec = await getAuthRecord();
    const authenticated = await isAuthorizedRequest(request);
    return Response.json({
      authenticated,
      isDefault: !!rec.isDefault,
      blobConnected: !!process.env.BLOB_READ_WRITE_TOKEN
    });
  } catch (err) {
    console.error("GET /api/auth/status error:", err);
    return Response.json({ authenticated: false, isDefault: true });
  }
}

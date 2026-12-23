import { createSessionToken, getAuthRecord, hashPassword, safeEqualHex } from "../../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    const { password } = await request.json();
    const rec = await getAuthRecord();
    const attempt = hashPassword(String(password || ""), rec.salt);
    if (!safeEqualHex(attempt, rec.hash)) {
      return Response.json({ ok: false, error: "비밀번호가 올바르지 않습니다." }, { status: 401 });
    }
    const token = await createSessionToken(rec);
    return Response.json({ ok: true, token, isDefault: !!rec.isDefault });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return Response.json({ ok: false, error: err.message }, { status: 400 });
  }
}

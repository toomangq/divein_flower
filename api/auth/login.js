import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getAuthRecord,
  getClientIp,
  hashPassword,
  recordLoginFailure,
  safeEqualHex
} from "../../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rl = await checkLoginRateLimit(ip);
    if (!rl.allowed) {
      return Response.json(
        { ok: false, error: "로그인 시도가 너무 많습니다. 15분 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }

    const { password } = await request.json();
    const rec = await getAuthRecord();
    const attempt = hashPassword(String(password || ""), rec.salt);
    if (!safeEqualHex(attempt, rec.hash)) {
      await recordLoginFailure(ip);
      return Response.json({ ok: false, error: "비밀번호가 올바르지 않습니다." }, { status: 401 });
    }
    await clearLoginFailures(ip);
    const token = await createSessionToken(rec);
    return Response.json({ ok: true, token, isDefault: !!rec.isDefault });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return Response.json({ ok: false, error: "로그인 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}

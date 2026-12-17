import crypto from "node:crypto";
import {
  getAuthRecord,
  hashPassword,
  isAuthorizedRequest,
  saveAuthRecord
} from "../../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ ok: false, error: "인증이 필요합니다." }, { status: 401 });
    }
    const { currentPassword, newPassword } = await request.json();
    if (!newPassword || String(newPassword).length < 4) {
      return Response.json({ ok: false, error: "새 비밀번호는 4자 이상이어야 합니다." }, { status: 400 });
    }
    const rec = await getAuthRecord();
    if (hashPassword(String(currentPassword || ""), rec.salt) !== rec.hash) {
      return Response.json({ ok: false, error: "현재 비밀번호가 일치하지 않습니다." }, { status: 401 });
    }
    const newSalt = crypto.randomBytes(16).toString("hex");
    await saveAuthRecord({
      salt: newSalt,
      hash: hashPassword(String(newPassword), newSalt),
      isDefault: false
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("POST /api/auth/change-password error:", err);
    return Response.json({ ok: false, error: err.message }, { status: 500 });
  }
}

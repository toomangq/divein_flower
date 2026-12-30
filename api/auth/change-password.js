import crypto from "node:crypto";
import {
  createSessionToken,
  getAuthRecord,
  hashPassword,
  isAuthorizedRequest,
  safeEqualHex,
  saveAuthRecord
} from "../../lib/vercel-store.mjs";

export async function POST(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json({ ok: false, error: "인증이 필요합니다." }, { status: 401 });
    }
    const { currentPassword, newPassword } = await request.json();
    const nextPw = String(newPassword || "");
    if (nextPw.trim().length < 4) {
      return Response.json({ ok: false, error: "새 비밀번호는 공백 제외 4자 이상이어야 합니다." }, { status: 400 });
    }
    const rec = await getAuthRecord();
    if (!safeEqualHex(hashPassword(String(currentPassword || ""), rec.salt), rec.hash)) {
      return Response.json({ ok: false, error: "현재 비밀번호가 일치하지 않습니다." }, { status: 401 });
    }
    if (nextPw === String(currentPassword || "")) {
      return Response.json({ ok: false, error: "현재 비밀번호와 다른 비밀번호를 입력해 주세요." }, { status: 400 });
    }
    const newSalt = crypto.randomBytes(16).toString("hex");
    const updated = await saveAuthRecord({
      salt: newSalt,
      hash: hashPassword(nextPw, newSalt),
      isDefault: false
    });
    const token = await createSessionToken(updated);
    return Response.json({ ok: true, token });
  } catch (err) {
    console.error("POST /api/auth/change-password error:", err);
    return Response.json({ ok: false, error: "비밀번호 변경 중 서버 오류가 발생했습니다." }, { status: 500 });
  }
}

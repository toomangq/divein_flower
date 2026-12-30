import { GoogleGenAI } from "@google/genai";
import { checkAiRateLimit, getClientIp, isAuthorizedRequest } from "../lib/vercel-store.mjs";

const ALLOWED_LIGHTS = new Set(["양지", "반양지", "반음지", "음지"]);
const ALLOWED_CATEGORIES = new Set(["소형", "중형", "대형", "행잉/특이", "희귀식물"]);

const PLANT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    description: {
      type: "string",
      description: "감성적이고 세련된 한국어 식물 소개 문구 (3문장, 약 150~230자, 이모지 금지, 배송 언급 금지)"
    },
    light: {
      type: "string",
      enum: ["양지", "반양지", "반음지", "음지"],
      description: "적정 광량 (양지/반양지/반음지/음지 중 택1)"
    },
    water: {
      type: "string",
      description: "간결한 물주기 안내 (예: 주 1회 (겉흙 2~3cm 마르면), 2주 1회 (속흙까지 완전히 마르면))"
    },
    temp: {
      type: "string",
      description: "적정온도와 최저 월동온도 (예: 18~26°C (최저 10°C))"
    },
    note: {
      type: "string",
      description: "핵심 관리 팁 한 줄 요약 (35자 이내, 예: 과습 주의, 통풍이 잘 되는 밝은 창가 권장)"
    },
    nonToxic: {
      type: "boolean",
      description: "ASPCA 기준 강아지·고양이 모두에게 무독성(Non-Toxic)으로 확인된 경우에만 true. 독성이 있거나 수액 자극/불확실한 경우 반드시 false"
    }
  },
  required: ["description", "light", "water", "temp", "note", "nonToxic"]
};

const SYSTEM_INSTRUCTION = `당신은 부산 기장 일광의 감각적인 플라워·반려식물 샵 'DIVE IN FLOWER'의 전문 식물 큐레이터입니다.
입력된 식물 이름을 정확한 원예학·ASPCA 독성 데이터베이스 기준으로 판단하여, 아래 DIVE IN FLOWER 카탈로그 형식과 문체에 정확히 맞춰 JSON으로 작성하세요.

[작성 규칙]
1. description:
   - 따뜻하고 세련된 플랜테리어 감성 톤, 정중한 해요/합쇼체(~입니다 / ~해줍니다 / ~추천합니다).
   - 정확히 3문장, 약 150~230자.
   - 이모지, 마크다운 기호, 가격, '택배/배송' 관련 문구는 절대 넣지 마세요.
2. light: 반드시 "양지", "반양지", "반음지", "음지" 중 하나만 출력.
3. water: 한국 실내 환경 기준의 정확한 관수 주기와 흙 건조 기준을 괄호로 병기 (예: "주 1회 (겉흙 2~3cm 마르면)", "2~3주 1회 (속흙까지 완전히 마르면)").
4. temp: "OO~OO°C (최저 OO°C)" 형식으로 정확히 표기.
5. note: 식물의 핵심 관리 주의사항(통풍, 습도, 과습 주의, 독성 수액 주의 등)을 35자 이내 한 줄로 간결하게 작성.
6. nonToxic:
   - ASPCA 기준 개와 고양이 모두에게 무독성(Non-Toxic)으로 확실히 검증된 식물만 true.
   - 천남성과(몬스테라·필로덴드론·알로카시아·스킨답서스 등), 대극과(화이트고스트·연필선인장 등), 백합과, 소철, 홍콩야자(쉐플레라), 고무나무(휘커스), 극락조 등 독성이 있거나 불확실한 식물은 반드시 false.

[DIVE IN FLOWER 실제 카탈로그 예시]
예시 1) 파키라
- description: "시원하게 뻗어 나가는 다섯 갈래의 푸른 잎사귀와 튼튼하게 자리 잡은 목대가 돋보이는 파키라입니다. '행운'과 '재물'을 부르는 기분 좋은 꽃말을 지녀, 새로운 시작을 응원하는 집들이나 개업 선물로도 오랫동안 사랑받는 식물입니다. 생명력이 강하고 건조함에도 잘 견뎌내어, 식물 키우기가 처음인 분들도 부담 없이 공간에 싱그러운 초록빛을 더할 수 있습니다."
- light: "반양지"
- water: "주 1회 (겉흙 3~4cm 마르면)"
- temp: "18~26°C (최저 12°C)"
- note: "목대에 수분을 저장해 과습 주의, 실내 적응력 우수"
- nonToxic: true

예시 2) 연필선인장
- description: "군더더기 없이 매끈하게 뻗어 올라간 초록빛 줄기가 세련되고 모던한 분위기를 연출하는 연필선인장입니다. 가시가 없고 물 주기가 길어 관리가 간편하므로(단, 줄기 절단 시 나오는 흰 수액은 아이·반려동물이 만지지 않게 주의), 미니멀한 인테리어에 감각적인 포인트를 더해줄 반려식물로 추천합니다."
- light: "양지"
- water: "2~3주 1회 (속흙까지 완전히 마르면)"
- temp: "18~28°C (최저 10°C)"
- note: "가시는 없으나 흰 수액 접촉 주의, 건조에 매우 강함"
- nonToxic: false

예시 3) 다바나 고사리
- description: "인테리어 잡지나 감성 카페에서 보던 바로 그 식물, 스타일리시한 식집사들의 위시리스트 1순위 다바나 고사리입니다. 빛의 각도에 따라 은빛과 초록빛으로 다채롭게 빛나는 부드러운 잎사귀가 밋밋한 공간에 감각적인 생동감과 이국적인 내추럴 무드를 선물합니다. 간접광과 촉촉한 습도를 유지해 주면 사계절 싱그럽게 감상할 수 있습니다."
- light: "반음지"
- water: "주 2회 (겉흙이 마르기 시작할 때)"
- temp: "18~25°C (최저 12°C)"
- note: "건조에 약해 주변 습도·간접광 유지, 중앙 뿌리 과습 주의"
- nonToxic: true`;

function parseJsonSafely(text) {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) {
    throw new Error("AI가 빈 응답을 반환했습니다.");
  }
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI 응답을 해석할 수 없었습니다. 다시 시도해 주세요.");
  }
}

function sanitizePlantInfo(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("AI 응답 형식이 올바르지 않습니다.");
  }
  const lightVal = String(raw.light || "").trim();
  const description = String(raw.description || "").trim().slice(0, 600);
  const water = String(raw.water || "").trim().slice(0, 100);
  const temp = String(raw.temp || "").trim().slice(0, 60);
  const note = String(raw.note || "").trim().slice(0, 100);

  if (!description || !water || !temp) {
    throw new Error("AI가 필수 식물 정보를 충분히 생성하지 못했습니다.");
  }

  return {
    description,
    light: ALLOWED_LIGHTS.has(lightVal) ? lightVal : "반양지",
    water,
    temp,
    note,
    nonToxic: raw.nonToxic === true
  };
}

function extractErrorStatus(err) {
  const s = Number(err?.status || err?.statusCode || err?.code || 0);
  if (Number.isFinite(s) && s >= 400 && s < 600) return s;
  const msg = String(err?.message || "");
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) return 429;
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) return 403;
  if (/timeout|aborted|ETIMEDOUT|504/i.test(msg)) return 504;
  return 500;
}

function hasSearchStep(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps.some((s) => s && typeof s.type === "string" && s.type.includes("google_search"));
}

async function callGemini(ai, { model, thinkingLevel, useGoogleSearch, promptInput, timeoutMs }) {
  const payload = {
    model,
    store: false,
    system_instruction: SYSTEM_INSTRUCTION,
    input: promptInput,
    generation_config: {
      thinking_level: thinkingLevel,
      max_output_tokens: 1024
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: PLANT_RESPONSE_SCHEMA
    }
  };
  if (useGoogleSearch) {
    payload.tools = [{ type: "google_search" }];
  }
  return ai.interactions.create(payload, { timeout_ms: timeoutMs });
}

export async function POST(request) {
  try {
    if (!(await isAuthorizedRequest(request))) {
      return Response.json(
        { ok: false, error: "관리자 인증이 만료되었습니다. 다시 로그인해 주세요." },
        { status: 401 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return Response.json(
        {
          ok: false,
          error: "Vercel 환경변수에 GEMINI_API_KEY가 아직 설정되지 않았습니다."
        },
        { status: 503 }
      );
    }

    const ip = getClientIp(request);
    const rl = await checkAiRateLimit(ip);
    if (!rl.allowed) {
      return Response.json(
        { ok: false, error: "AI 자동 채우기 요청이 너무 많습니다. 1분 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const title = String(body.title || "").trim().slice(0, 80);
    const rawCat = String(body.category || "").trim();
    const category = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : "";
    if (!title) {
      return Response.json(
        { ok: false, error: "먼저 '식물 이름'을 입력해 주세요." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const promptInput = category
      ? `아래 식물의 정확한 원예 관리 정보(광량·물주기·적정온도·최저온도)와 ASPCA 반려동물 독성 여부를 확인해 DIVE IN FLOWER JSON 형식으로 작성해 주세요.\n<plant_name>${title}</plant_name>\n<category>${category}</category>`
      : `아래 식물의 정확한 원예 관리 정보(광량·물주기·적정온도·최저온도)와 ASPCA 반려동물 독성 여부를 확인해 DIVE IN FLOWER JSON 형식으로 작성해 주세요.\n<plant_name>${title}</plant_name>`;

    // Ordered fallback chain: Paid/Search -> Free-tier Helium -> Free-tier Flash-Lite models
    const candidates = [
      { model: "gemini-helium", thinkingLevel: "low", useGoogleSearch: true, timeoutMs: 22000 },
      { model: "gemini-helium", thinkingLevel: "low", useGoogleSearch: false, timeoutMs: 14000 },
      { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal", useGoogleSearch: false, timeoutMs: 10000 },
      { model: "gemini-3.1-flash-lite", thinkingLevel: "minimal", useGoogleSearch: false, timeoutMs: 10000 }
    ];

    let interaction = null;
    let usedModel = "";
    let grounded = false;
    let lastErr = null;

    for (const c of candidates) {
      try {
        interaction = await callGemini(ai, { ...c, promptInput });
        if (interaction?.status && interaction.status !== "completed") {
          throw new Error(`Incomplete status: ${interaction.status}`);
        }
        usedModel = c.model;
        grounded = c.useGoogleSearch && hasSearchStep(interaction);
        break;
      } catch (err) {
        lastErr = err;
        const st = extractErrorStatus(err);
        console.warn(`Gemini attempt failed (${c.model}, search=${c.useGoogleSearch}, status=${st}):`, err?.message || err);
        if (st === 403) {
          throw err; // Invalid API key won't succeed on other models
        }
        // On 429 (free-tier tool/model quota = 0), 400, 404, 500, 504: continue to next fallback model!
      }
    }

    if (!interaction) {
      throw lastErr || new Error("AI 응답을 받지 못했습니다.");
    }

    const rawText = interaction?.output_text || "";
    const parsed = parseJsonSafely(rawText);
    const data = sanitizePlantInfo(parsed);

    return Response.json({ ok: true, data, model: usedModel, grounded });
  } catch (err) {
    console.error("POST /api/ai-plant-info error:", err);
    const status = extractErrorStatus(err);
    const safeHint = String(err?.message || "").replace(/AIza[0-9A-Za-z_-]{20,}/g, "***").slice(0, 140);
    if (status === 429) {
      return Response.json(
        {
          ok: false,
          error: `Google AI Studio 무료 할당량 제한(429)에 걸렸습니다. AI Studio(aistudio.google.com)에서 해당 API 키의 사용량/결제(무료 티어 활성화) 상태를 확인해 주세요. (${safeHint})`
        },
        { status: 429 }
      );
    }
    if (status === 403) {
      return Response.json(
        { ok: false, error: "GEMINI_API_KEY가 올바르지 않거나 권한이 없습니다. Vercel 환경변수를 확인해 주세요." },
        { status: 403 }
      );
    }
    if (status === 504) {
      return Response.json(
        { ok: false, error: "AI 응답 시간이 초과되었습니다. 한 번 더 눌러 다시 시도해 주세요." },
        { status: 504 }
      );
    }
    return Response.json(
      { ok: false, error: `AI 식물 정보 생성 중 오류가 발생했습니다. (${safeHint})` },
      { status: 500 }
    );
  }
}

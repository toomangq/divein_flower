import { GoogleGenAI } from "@google/genai";
import { checkAiRateLimit, getClientIp, getRedis, isAuthorizedRequest, KEY_PLANTS } from "../lib/vercel-store.mjs";

const ALLOWED_LIGHTS = new Set(["양지", "반양지", "반음지", "음지"]);
const ALLOWED_CATEGORIES = new Set(["소형", "중형", "대형", "행잉/특이", "희귀식물"]);

const BOTANICAL_GROUPS = [
  ["선인장", "다육", "유포르비아", "화이트고스트", "용신목", "환락", "게발", "립살리스"],
  ["고사리", "아디안텀", "보스턴", "다바나", "아스플레니움", "네프롤레피스"],
  ["필로덴드론", "몬스테라", "스킨답서스", "에피프레넘", "안스리움", "신고니움"],
  ["알로카시아", "콜로카시아", "프라이덱", "타이니댄서"],
  ["휘커스", "고무나무", "벤자민", "움베르타", "델토이데아", "알티시마", "뱅갈"],
  ["야자", "아레카", "테이블야자", "켄차", "홍콩야자", "쉐플레라"],
  ["난", "풍란", "심비디움", "호접란", "콩란", "독구리난"],
  ["틸란드시아", "공중식물", "행잉", "트리쵸스", "디시디아", "호야"],
  ["페페", "필레아", "베고니아", "칼라데아", "마란타"],
  ["율마", "아라우카리아", "올리브", "유칼립투스", "목대", "나무"]
];

const FALLBACK_EXAMPLES = [
  {
    title: "파키라",
    category: "중형",
    description:
      "시원하게 뻗어 나가는 다섯 갈래의 푸른 잎사귀와 튼튼하게 자리 잡은 목대가 돋보이는 파키라입니다. '행운'과 '재물'을 부르는 기분 좋은 꽃말을 지녀, 새로운 시작을 응원하는 집들이나 개업 선물로도 오랫동안 사랑받는 식물입니다. 생명력이 강하고 건조함에도 잘 견뎌내어, 식물 키우기가 처음인 분들도 부담 없이 공간에 싱그러운 초록빛을 더할 수 있습니다.",
    light: "반양지",
    water: "주 1회 (겉흙 3~4cm 마르면)",
    temp: "18~26°C (최저 12°C)",
    note: "목대에 수분을 저장해 과습 주의, 실내 적응력 우수",
    nonToxic: true
  },
  {
    title: "연필선인장",
    category: "소형",
    description:
      "군더더기 없이 매끈하게 뻗어 올라간 초록빛 줄기가 세련되고 모던한 분위기를 연출하는 연필선인장입니다. 가시가 없고 물 주기가 길어 관리가 간편하며, 건조한 실내 환경에서도 튼튼하게 잘 자랍니다. 미니멀한 인테리어에 감각적인 포인트를 더해줄 반려식물로 즐기기 좋습니다.",
    light: "양지",
    water: "2~3주 1회 (속흙까지 완전히 마르면)",
    temp: "18~28°C (최저 10°C)",
    note: "가시는 없으나 흰 수액 접촉 주의, 건조에 매우 강함",
    nonToxic: false
  },
  {
    title: "다바나 고사리",
    category: "중형",
    description:
      "인테리어 잡지나 감성 카페에서 보던 바로 그 식물, 스타일리시한 식집사들의 위시리스트에 꼽히는 다바나 고사리입니다. 빛의 각도에 따라 은빛과 초록빛으로 다채롭게 빛나는 부드러운 잎사귀가 밋밋한 공간에 감각적인 생동감과 이국적인 내추럴 무드를 선물합니다. 간접광과 촉촉한 습도를 유지해 주면 사계절 싱그럽게 감상할 수 있습니다.",
    light: "반음지",
    water: "주 2회 (겉흙이 마르기 시작할 때)",
    temp: "18~25°C (최저 12°C)",
    note: "건조에 약해 주변 습도·간접광 유지, 중앙 뿌리 과습 주의",
    nonToxic: true
  }
];

const PLANT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    description: {
      type: "string",
      description: "감성적이고 세련된 DIVE IN FLOWER 문체의 한국어 식물 소개 (정확히 3문장, 약 150~230자, 이모지·광고체·배송 언급 금지)"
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

function findBotanicalGroupIndex(text) {
  const lower = String(text || "").toLowerCase();
  for (let i = 0; i < BOTANICAL_GROUPS.length; i++) {
    if (BOTANICAL_GROUPS[i].some((kw) => lower.includes(kw))) return i;
  }
  return -1;
}

function selectDynamicStyleExamples(plants, targetTitle, targetCategory) {
  if (!Array.isArray(plants) || plants.length === 0) return FALLBACK_EXAMPLES;

  const normTarget = String(targetTitle || "").replace(/\s+/g, "").toLowerCase();
  const targetGroup = findBotanicalGroupIndex(targetTitle);

  const scored = [];
  for (const p of plants) {
    if (!p || typeof p !== "object") continue;
    const desc = String(p.description || "").trim();
    const pTitle = String(p.title || "").trim();
    if (!pTitle || desc.length < 90 || desc.length > 340) continue;
    if (pTitle.includes("관리가이드") || pTitle.includes("예약고객")) continue;

    const normP = pTitle.replace(/\s+/g, "").toLowerCase();
    // Skip exact same title so AI writes fresh copy rather than copying verbatim
    if (normP === normTarget) continue;

    let score = 0;
    const tagText = Array.isArray(p.tags) ? p.tags.join(" ") : "";
    const pGroup = findBotanicalGroupIndex(`${pTitle} ${tagText}`);
    if (targetGroup !== -1 && pGroup === targetGroup) score += 6;
    if (targetCategory && p.category === targetCategory) score += 3;
    if (p.light && p.water && p.temp && p.note) score += 2;
    if (desc.length >= 130 && desc.length <= 245) score += 1;

    // Tiny random jitter breaks ties so repeated clicks get natural variety
    score += Math.random() * 0.6;
    scored.push({ plant: p, score });
  }

  if (scored.length === 0) return FALLBACK_EXAMPLES;
  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 4).map(({ plant: p }) => ({
    title: String(p.title).trim(),
    category: String(p.category || "").trim(),
    description: String(p.description).trim(),
    light: ALLOWED_LIGHTS.has(p.light) ? p.light : "반양지",
    water: String(p.water || "주 1회 (겉흙 2~3cm 마르면)").trim(),
    temp: String(p.temp || "18~25°C (최저 10°C)").trim(),
    note: String(p.note || "").trim(),
    nonToxic: Boolean(p.nonToxic)
  }));
}

function buildSystemInstruction(examples) {
  const examplesBlock = examples
    .map(
      (ex, idx) => `예시 ${idx + 1}) ${ex.title}${ex.category ? ` [${ex.category}]` : ""}
- description: "${ex.description.replace(/"/g, "'")}"
- light: "${ex.light}"
- water: "${ex.water}"
- temp: "${ex.temp}"
- note: "${ex.note}"
- nonToxic: ${ex.nonToxic}`
    )
    .join("\n\n");

  return `당신은 부산 기장 일광의 감각적인 플라워·반려식물 샵 'DIVE IN FLOWER'의 전속 에디터이자 전문 원예 큐레이터입니다.
입력된 식물 이름을 정확한 원예학·ASPCA 독성 데이터베이스 기준으로 판단하여, 아래 DIVE IN FLOWER의 브랜드 문체 공식과 실제 기존 게시물 톤에 자연스럽게 어울리는 JSON으로 작성하세요.

[DIVE IN FLOWER 3문장 문체 공식 — description]
- 1문장 (시각적 첫인상): 잎의 색감·질감·수형·라인감 등 식물의 가장 매력적인 특징을 감각적이고 세련된 비유로 묘사합니다.
- 2문장 (공간 무드 · 키우는 매력): 공간에 두었을 때의 분위기, 오브제 같은 존재감, 혹은 키우는 즐거움·생명력을 담백하게 풀어냅니다.
- 3문장 (추천 마무리): 집들이·개업·홈카페·플랜테리어 등 어울리는 활용을 따뜻하게 제안하며 마무리합니다.
- 분량·톤: 정확히 3문장, 공백 포함 약 150~230자. 정중하고 차분한 해요/합쇼체.
- 어미 변주: 매번 '~추천합니다.'로만 끝내지 말고 '~완성해 보세요.', '~선물합니다.', '~즐기기 좋습니다.', '~어우러집니다.', '~추천합니다.' 등으로 자연스럽게 변주하세요.
- 선호 어휘: 수형, 라인감, 실루엣, 플랜테리어, 오브제, 싱그러운, 내추럴, 감각적인, 여백.
- 금지 사항: 과장된 쇼핑몰 광고체(최고, 대박, 강추, 무조건, 갓성비 등), 이모지, 마크다운 기호, 가격, '택배/배송' 언급 절대 금지. 참고 예시의 문장을 그대로 베끼지 말고 새 식물에 맞게 새롭게 작성하세요.

[관리 가이드 & 독성 작성 규칙]
- light: 반드시 "양지", "반양지", "반음지", "음지" 중 하나만 출력.
- water: 한국 실내 환경 기준 관수 주기와 흙 건조 기준을 괄호로 병기 (예: "주 1회 (겉흙 2~3cm 마르면)", "2~3주 1회 (속흙까지 완전히 마르면)").
- temp: "OO~OO°C (최저 OO°C)" 형식으로 정확히 표기.
- note: 핵심 관리 주의사항(통풍, 습도, 과습 주의, 독성 수액 주의 등)을 35자 이내 한 줄로 간결하게 작성.
- nonToxic: ASPCA 기준 강아지와 고양이 모두에게 무독성(Non-Toxic)으로 확실히 검증된 식물만 true. 천남성과(몬스테라·필로덴드론·알로카시아·스킨답서스 등), 대극과(화이트고스트·연필선인장 등), 백합과, 소철, 홍콩야자(쉐플레라), 고무나무(휘커스), 극락조 등 독성이 있거나 불확실한 식물은 반드시 false.

[실제 DIVE IN FLOWER 기존 게시물 문체 참고 예시]
${examplesBlock}`;
}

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
  const name = String(err?.name || "");
  const msg = String(err?.message || "");
  if (name === "AbortError" || name === "TimeoutError" || /timeout|aborted|ETIMEDOUT|504/i.test(msg)) return 504;
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) return 429;
  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) return 403;
  return 500;
}

function hasSearchStep(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps.some((s) => s && typeof s.type === "string" && s.type.includes("google_search"));
}

async function withTimeout(promise, ms, label) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callGemini(ai, { model, thinkingLevel, useGoogleSearch, systemInstruction, promptInput, timeoutMs }) {
  const payload = {
    model,
    store: false,
    system_instruction: systemInstruction,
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

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // Explicitly disable SDK internal retries (maxRetries: 0) so our fallback chain
    // switches immediately instead of stalling past Vercel's 60s function timeout.
    return await withTimeout(
      ai.interactions.create(payload, {
        timeout: timeoutMs,
        maxRetries: 0,
        fetchOptions: { signal: ctrl.signal }
      }),
      timeoutMs + 1000,
      model
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request) {
  const startedAt = Date.now();
  // Leave comfortable safety margin below Vercel's 60s maxDuration so we never hit raw HTTP 504
  const OVERALL_DEADLINE = startedAt + 48000;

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

    // Dynamically pull 4 most relevant existing DIVE IN FLOWER plant descriptions from live Redis DB
    // (capped at 2.5s so optional DB latency never delays Gemini generation)
    let styleExamples = FALLBACK_EXAMPLES;
    let referenceCount = 0;
    try {
      const redis = getRedis();
      if (redis) {
        const dbPlants = await withTimeout(redis.get(KEY_PLANTS), 2500, "redis-examples");
        if (Array.isArray(dbPlants) && dbPlants.length > 0) {
          styleExamples = selectDynamicStyleExamples(dbPlants, title, category);
          referenceCount = styleExamples.length;
        }
      }
    } catch (dbErr) {
      console.warn("Dynamic style example lookup skipped:", dbErr?.message || dbErr);
    }

    const systemInstruction = buildSystemInstruction(styleExamples);

    const ai = new GoogleGenAI({ apiKey });
    const promptInput = category
      ? `아래 식물의 정확한 원예 관리 정보(광량·물주기·적정온도·최저온도)와 ASPCA 반려동물 독성 여부를 확인하고, 참고 예시들과 자연스럽게 어우러지는 DIVE IN FLOWER 3문장 소개글을 JSON 형식으로 작성해 주세요.\n<plant_name>${title}</plant_name>\n<category>${category}</category>`
      : `아래 식물의 정확한 원예 관리 정보(광량·물주기·적정온도·최저온도)와 ASPCA 반려동물 독성 여부를 확인하고, 참고 예시들과 자연스럽게 어우러지는 DIVE IN FLOWER 3문장 소개글을 JSON 형식으로 작성해 주세요.\n<plant_name>${title}</plant_name>`;

    // Ordered fallback chain with minimal thinking + zero SDK retries + tight per-attempt caps
    const candidates = [
      { model: "gemini-helium", thinkingLevel: "minimal", useGoogleSearch: true, timeoutMs: 14000 },
      { model: "gemini-helium", thinkingLevel: "minimal", useGoogleSearch: false, timeoutMs: 12000 },
      { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal", useGoogleSearch: false, timeoutMs: 10000 },
      { model: "gemini-3.1-flash-lite", thinkingLevel: "minimal", useGoogleSearch: false, timeoutMs: 10000 }
    ];

    let interaction = null;
    let usedModel = "";
    let grounded = false;
    let lastErr = null;
    const attemptLogs = [];

    for (const c of candidates) {
      const remaining = OVERALL_DEADLINE - Date.now();
      if (remaining < 3500) {
        console.warn("AI overall deadline reached before trying:", c.model);
        break;
      }
      const effectiveTimeout = Math.min(c.timeoutMs, remaining);
      const t0 = Date.now();
      try {
        interaction = await callGemini(ai, {
          ...c,
          timeoutMs: effectiveTimeout,
          systemInstruction,
          promptInput
        });
        if (interaction?.status && interaction.status !== "completed") {
          throw new Error(`Incomplete status: ${interaction.status}`);
        }
        usedModel = c.model;
        grounded = c.useGoogleSearch && hasSearchStep(interaction);
        break;
      } catch (err) {
        lastErr = err;
        const st = extractErrorStatus(err);
        const elapsed = Date.now() - t0;
        attemptLogs.push(`${c.model}${c.useGoogleSearch ? "+search" : ""}:${st}(${elapsed}ms)`);
        console.warn(`Gemini attempt failed (${c.model}, search=${c.useGoogleSearch}, status=${st}, ${elapsed}ms):`, err?.message || err);
        if (st === 403) {
          throw err;
        }
      }
    }

    if (!interaction) {
      const summary = attemptLogs.join(", ");
      const baseMsg = String(lastErr?.message || "AI 응답을 받지 못했습니다.");
      const wrapped = new Error(summary ? `[${summary}] ${baseMsg}` : baseMsg);
      if (lastErr?.status) wrapped.status = lastErr.status;
      if (lastErr?.statusCode) wrapped.statusCode = lastErr.statusCode;
      if (lastErr?.code) wrapped.code = lastErr.code;
      if (lastErr?.name) wrapped.name = lastErr.name;
      throw wrapped;
    }

    const rawText = interaction?.output_text || "";
    const parsed = parseJsonSafely(rawText);
    const data = sanitizePlantInfo(parsed);

    return Response.json({
      ok: true,
      data,
      model: usedModel,
      grounded,
      referenceCount,
      elapsedMs: Date.now() - startedAt
    });
  } catch (err) {
    console.error("POST /api/ai-plant-info error:", err);
    const status = extractErrorStatus(err);
    const safeHint = String(err?.message || "").replace(/AIza[0-9A-Za-z_-]{20,}/g, "***").slice(0, 180);
    if (status === 429) {
      return Response.json(
        {
          ok: false,
          error: `Google AI Studio 무료 할당량 제한(429)에 걸렸습니다. 잠시 후 다시 시도해 주세요. (${safeHint})`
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
        { ok: false, error: `AI 응답 시간이 초과되었습니다. 한 번 더 눌러 다시 시도해 주세요. (${safeHint})` },
        { status: 504 }
      );
    }
    return Response.json(
      { ok: false, error: `AI 식물 정보 생성 중 오류가 발생했습니다. (${safeHint})` },
      { status: 500 }
    );
  }
}

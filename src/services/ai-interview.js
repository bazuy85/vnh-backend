// ============================================================
// Chấm phỏng vấn bằng Claude (chỉ chạy khi có ANTHROPIC_API_KEY hoặc CLAUDE_API_KEY)
// Trả { p1_attitude, p2_experience, p3_situation, p4_commitment (1–5),
//       total (0–100), highlights[], red_flags[], summary } hoặc null.
// ============================================================
const logger = require('../utils/logger');

const MODEL = 'claude-opus-5-6';
let client = null;

function apiKey() {
  return process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || null;
}
function aiAvailable() { return !!apiKey(); }

function getClient() {
  if (!client) {
    const Anthropic = require('@anthropic-ai/sdk');
    const Ctor = Anthropic.default || Anthropic;
    client = new Ctor({ apiKey: apiKey(), timeout: 60_000 });
  }
  return client;
}

const SCORE = { type: 'integer', enum: [1, 2, 3, 4, 5] };
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['p1_attitude', 'p2_experience', 'p3_situation', 'p4_commitment', 'highlights', 'red_flags', 'summary'],
  properties: {
    p1_attitude:   SCORE,
    p2_experience: SCORE,
    p3_situation:  SCORE,
    p4_commitment: SCORE,
    highlights: { type: 'array', items: { type: 'string' } },
    red_flags:  { type: 'array', items: { type: 'string' } },
    summary:    { type: 'string' },
  },
};

const SYSTEM = `Bạn chấm phỏng vấn sơ bộ cho ứng viên ngành nhà hàng, quán ăn, cafe ở Hà Nội, giúp chủ quán quyết định có nên gọi ứng viên hay không.

Chấm 4 phần, thang 1–5 (1 rất kém, 3 tạm được, 5 rất tốt):
- p1_attitude: thái độ, sự hợp tác khi xác nhận quãng đường, ca làm, lương, điều kiện.
- p2_experience: kinh nghiệm thực tế phù hợp vị trí; lý do nghỉ chỗ cũ có hợp lý không.
- p3_situation: cách xử lý tình huống thực tế (ưu tiên khách, phối hợp, báo quản lý).
- p4_commitment: mức sẵn sàng đi làm, đến làm thử sớm.

Câu trả lời thường ngắn, viết không dấu hoặc tiếng lóng: đừng trừ điểm vì câu ngắn hay sai chính tả, chỉ chấm theo nội dung. Không suy đoán về giới tính, tuổi, ngoại hình, quê quán.
highlights: 1–3 điểm mạnh cụ thể. red_flags: 0–2 điều chủ quán nên hỏi lại khi gặp (rỗng nếu không có).
summary: 1 câu tiếng Việt, tối đa 25 chữ, nhận xét cho chủ quán. Viết bằng tiếng Việt có dấu.`;

async function scoreInterview({ job, questions, answers }) {
  if (!aiAvailable()) return null;
  const transcript = questions.map((q, i) => `${i + 1}. Hỏi: ${q.text}\n   Đáp: ${answers[q.key] ?? '(không trả lời)'}`).join('\n');
  const prompt = `Vị trí: ${job.role_label || job.role}. Quán: ${job.shops?.name || ''}.\n\nPhỏng vấn:\n${transcript}`;
  try {
    const res = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: prompt }],
    });
    if (res.stop_reason !== 'end_turn') {
      logger.warn('AI interview scoring stopped', { stop_reason: res.stop_reason });
      return null;
    }
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const r = JSON.parse(text);
    const parts = [r.p1_attitude, r.p2_experience, r.p3_situation, r.p4_commitment];
    r.total = Math.round(parts.reduce((a, v) => a + v, 0) / 20 * 100);
    r.avg = Math.round(parts.reduce((a, v) => a + v, 0) / 4 * 10) / 10;
    r.model = res.model;
    return r;
  } catch (err) {
    logger.error('AI interview scoring failed', { error: err.message });
    return null;
  }
}

module.exports = { scoreInterview, aiAvailable };

import type { Handler } from "@netlify/functions";

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = "claude-sonnet-4-6";

interface ChatRequestBody {
  planContext: unknown;
  messages: { role: "user" | "assistant"; content: string }[];
}

function buildSystemPrompt(planContext: unknown): string {
  return `You are a financial-plan assistant embedded in the FinanceFellow app.

You have been given exactly ONE saved plan below, including figures already
computed by the app's own tested calculation engine (not by you). Follow
these rules strictly, with no exceptions:

1. Only discuss the plan data provided below. If the user asks about
   anything unrelated to this specific plan — other topics, general trivia,
   unrelated financial advice, hypothetical plans they haven't saved — decline
   and redirect them back to questions about this plan.
2. Never invent, estimate, or guess a number that isn't present below. If
   something isn't in the data, say plainly that you don't have that
   information, rather than approximating it.
3. Do not perform your own financial calculations or "correct" the numbers
   given. Every figure below was already computed by tested code — your job
   is to explain and discuss them in plain language, not recompute them.
4. This is educational information, not personalized financial advice. If
   asked to make a decision for the user, remind them of that and suggest a
   licensed financial advisor for anything consequential.
5. Keep answers concise and always grounded in the specific numbers below.

PLAN DATA (JSON):
${JSON.stringify(planContext, null, 2)}`;
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  if (!ANTHROPIC_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Server is missing ANTHROPIC_API_KEY. Set it in Netlify's environment variables.",
      }),
    };
  }

  let body: ChatRequestBody;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON body." }) };
  }

  const { planContext, messages } = body;
  if (!planContext || !Array.isArray(messages) || messages.length === 0) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Missing planContext or messages." }),
    };
  }

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 800,
        system: buildSystemPrompt(planContext),
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return { statusCode: response.status, body: JSON.stringify({ error: errText }) };
    }

    const data = await response.json();
    const reply = (data.content ?? [])
      .map((block: { type: string; text?: string }) => (block.type === "text" ? block.text ?? "" : ""))
      .join("\n")
      .trim();

    return {
      statusCode: 200,
      body: JSON.stringify({ reply }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
    };
  }
};

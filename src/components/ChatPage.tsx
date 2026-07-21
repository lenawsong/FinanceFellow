import { useState, useRef, useEffect } from "react";
import {
  getOrCreateConversation,
  loadMessages,
  insertMessage,
  type SavedScenario,
  type SavedInvestmentProfile,
  type ChatMessage,
  type PlanType,
} from "../storage";
import { buildRetirementContext, buildInvestmentContext, type PlanContext } from "../aiContext";

interface ChatPageProps {
  scenarios: SavedScenario[];
  investmentProfiles: SavedInvestmentProfile[];
}

interface PlanListItem {
  key: string;
  id: string;
  type: PlanType;
  name: string;
  detail: string;
}

interface ActivePlan {
  id: string;
  type: PlanType;
  name: string;
  context: PlanContext;
  conversationId: string;
}

export function ChatPage({ scenarios, investmentProfiles }: ChatPageProps) {
  const planItems: PlanListItem[] = [
    ...scenarios.map((s) => ({
      key: `retirement:${s.id}`,
      id: s.id,
      type: "retirement" as const,
      name: s.name,
      detail: `Retirement · age ${s.inputs.currentAge} → ${s.inputs.targetAge}`,
    })),
    ...investmentProfiles.map((p) => ({
      key: `investment:${p.id}`,
      id: p.id,
      type: "investment" as const,
      name: p.name,
      detail: `Investments · ${p.strategy}`,
    })),
  ];

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<ActivePlan | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleStartChat = async () => {
    const item = planItems.find((p) => p.key === selectedKey);
    if (!item) return;

    setStarting(true);
    setError(null);
    try {
      const context: PlanContext =
        item.type === "retirement"
          ? buildRetirementContext(scenarios.find((s) => s.id === item.id)!)
          : buildInvestmentContext(investmentProfiles.find((p) => p.id === item.id)!);

      const conversationId = await getOrCreateConversation(item.id, item.type);
      const history = await loadMessages(conversationId);

      setActivePlan({ id: item.id, type: item.type, name: item.name, context, conversationId });
      setMessages(history);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start chat.");
    } finally {
      setStarting(false);
    }
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !activePlan || sending) return;

    setSending(true);
    setError(null);
    setDraft("");

    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...messages, optimisticUser];
    setMessages(nextMessages);

    try {
      await insertMessage(activePlan.conversationId, "user", text);

      const response = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planContext: activePlan.context,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          body.error ||
            "The AI backend isn't reachable. If you're running this locally, use `netlify dev` instead of `npm run dev` so the function is served."
        );
      }

      const { reply } = await response.json();
      const assistantMessage = await insertMessage(activePlan.conversationId, "assistant", reply);
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to get a response.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="app-body">
      <aside className="app-sidebar chat-plan-list">
        <div className="input-panel">
          <h2 className="panel-title">Choose a plan</h2>
          <p className="panel-subtitle">
            Select one saved plan to chat about. The AI only sees this plan's
            data — nothing else.
          </p>

          {planItems.length === 0 ? (
            <p className="history-section-empty">
              No saved plans yet. Save one on Home or Investments first.
            </p>
          ) : (
            <div className="chat-plan-items">
              {planItems.map((item) => (
                <label key={item.key} className="chat-plan-item">
                  <input
                    type="checkbox"
                    checked={selectedKey === item.key}
                    onChange={() =>
                      setSelectedKey(selectedKey === item.key ? null : item.key)
                    }
                  />
                  <span>
                    <span className="chat-plan-item-name">{item.name}</span>
                    <span className="chat-plan-item-detail">{item.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          )}

          <button
            type="button"
            className="submit-button"
            disabled={!selectedKey || starting}
            onClick={handleStartChat}
          >
            {starting ? "Loading…" : "Start chat with selected plan"}
          </button>
        </div>
      </aside>

      <main className="chat-main">
        {!activePlan ? (
          <div className="hero-chart-card chat-placeholder">
            <h2>No plan selected</h2>
            <p className="hero-chart-sub">
              Check a saved plan on the left, then click "Start chat with
              selected plan" to begin.
            </p>
          </div>
        ) : (
          <div className="chat-window">
            <div className="chat-window-header">
              <span className="chat-window-title">{activePlan.name}</span>
              <span className="chat-window-badge">
                {activePlan.type === "retirement" ? "Retirement plan" : "Investment profile"}
              </span>
            </div>

            <div className="chat-messages">
              {messages.length === 0 && (
                <p className="chat-empty-hint">
                  Ask anything about this plan — e.g. "Why is my required
                  contribution so high?" or "What's my take-home pay here?"
                </p>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`chat-bubble chat-bubble-${m.role}`}>
                  {m.content}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {error && <p className="field-error chat-error">{error}</p>}

            <div className="chat-input-row">
              <textarea
                className="chat-textarea"
                placeholder="Ask about this plan…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                rows={2}
              />
              <button
                type="button"
                className="chat-send-button"
                onClick={handleSend}
                disabled={sending || !draft.trim()}
              >
                {sending ? "…" : "Send"}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

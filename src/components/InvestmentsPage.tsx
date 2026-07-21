import { useState, useEffect } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import {
  computeAssetAllocation,
  RISK_LEVEL_LABELS,
  STRATEGY_LABELS,
  ALLOCATION_CATEGORY_INFO,
  type RiskLevel,
  type InvestmentStrategy,
  type AssetAllocation,
} from "../engine/allocation";
import { GrowthComparisonCard } from "./GrowthComparisonCard";
import { SaveOrUpdateBar } from "./SaveOrUpdateBar";
import { Modal } from "./Modal";
import type { SavedInvestmentProfile } from "../storage";

const PIE_COLORS: Record<keyof AssetAllocation, string> = {
  usStocks: "var(--growth)",
  intlStocks: "var(--accent)",
  reits: "var(--gold)",
  bonds: "var(--text-secondary)",
  cash: "var(--risk)",
};

interface DraftState {
  age: string;
  riskLevel: RiskLevel;
  strategy: InvestmentStrategy;
}

interface InvestmentsPageProps {
  /** A previously saved profile to load, e.g. from the History tab. */
  profileToLoad: SavedInvestmentProfile | null;
  onSaveNew: (
    name: string,
    age: number,
    riskLevel: RiskLevel,
    strategy: InvestmentStrategy,
    allocation: AssetAllocation
  ) => void;
  onUpdate: (
    id: string,
    name: string,
    age: number,
    riskLevel: RiskLevel,
    strategy: InvestmentStrategy,
    allocation: AssetAllocation
  ) => void;
}

export function InvestmentsPage({ profileToLoad, onSaveNew, onUpdate }: InvestmentsPageProps) {
  const [draft, setDraft] = useState<DraftState>({
    age: "30",
    riskLevel: 3,
    strategy: "balanced",
  });
  const [result, setResult] = useState<AssetAllocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<keyof AssetAllocation>>(new Set());
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadedName, setLoadedName] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);

  // When a saved profile is passed in (e.g. clicked in History), populate
  // the form and result from it. Keyed on id so re-selecting the same
  // profile doesn't clobber in-progress edits.
  useEffect(() => {
    if (!profileToLoad) return;
    setDraft({
      age: String(profileToLoad.age),
      riskLevel: profileToLoad.riskLevel,
      strategy: profileToLoad.strategy,
    });
    setResult(profileToLoad.allocation);
    setLoadedId(profileToLoad.id);
    setLoadedName(profileToLoad.name);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileToLoad?.id]);

  const toggleExpanded = (key: keyof AssetAllocation) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const age = Number(draft.age.replace(/[,\s]/g, ""));
    if (!Number.isFinite(age) || age <= 0 || age > 120) {
      setError("Enter a valid age between 1 and 120.");
      return;
    }
    setError(null);
    setResult(computeAssetAllocation({ age, riskLevel: draft.riskLevel, strategy: draft.strategy }));
  };

  const pieData = result
    ? (Object.keys(result) as (keyof AssetAllocation)[])
        .map((key) => ({
          key,
          name: ALLOCATION_CATEGORY_INFO[key].label,
          value: result[key],
        }))
        .filter((d) => d.value > 0)
    : [];

  return (
    <div className="app-body">
      <aside className="app-sidebar">
        <form className="input-panel" onSubmit={handleSubmit}>
          <h2 className="panel-title">Your investment profile</h2>
          <p className="panel-subtitle">
            A starting point for a conversation with an advisor — not personalized advice.
          </p>

          <label className="field">
            <span className="field-label">Age</span>
            <span className="field-input-row">
              <input
                type="text"
                inputMode="numeric"
                value={draft.age}
                onChange={(e) => setDraft((d) => ({ ...d, age: e.target.value }))}
              />
              <span className="field-suffix">yrs</span>
            </span>
          </label>

          <label className="field">
            <span className="field-label">
              Risk tolerance — {RISK_LEVEL_LABELS[draft.riskLevel]}
            </span>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={draft.riskLevel}
              onChange={(e) =>
                setDraft((d) => ({ ...d, riskLevel: Number(e.target.value) as RiskLevel }))
              }
              className="risk-slider"
            />
            <div className="risk-slider-labels">
              <span>Conservative</span>
              <span>Aggressive</span>
            </div>
          </label>

          <label className="field">
            <span className="field-label">Investment strategy</span>
            <span className="field-input-row">
              <select
                value={draft.strategy}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, strategy: e.target.value as InvestmentStrategy }))
                }
              >
                {(Object.keys(STRATEGY_LABELS) as InvestmentStrategy[]).map((key) => (
                  <option key={key} value={key}>
                    {STRATEGY_LABELS[key]}
                  </option>
                ))}
              </select>
            </span>
          </label>

          {error ? <p className="field-error">{error}</p> : null}

          <button type="submit" className="submit-button">
            Get allocation suggestion
          </button>
        </form>
      </aside>

      <main className="app-main">
        <div className="page-toolbar">
          <button
            type="button"
            className="page-toolbar-save-button"
            onClick={() => setShowSaveModal(true)}
            disabled={!result}
            title={result ? undefined : "Get an allocation suggestion first"}
          >
            Save plan
          </button>
        </div>

        {!result ? (
          <div className="hero-chart-card">
            <h2>See a suggested allocation</h2>
            <p className="hero-chart-sub">
              Fill in your age, risk tolerance, and strategy, then click "Get
              allocation suggestion."
            </p>
          </div>
        ) : (
          <>
            <div className="hero-chart-card">
              <div className="hero-chart-header">
                <h2>Suggested allocation</h2>
                <p className="hero-chart-sub">
                  Based on a classic age-and-risk heuristic ("110 minus your
                  age," adjusted for risk tolerance and strategy) — a
                  transparent starting point, not a personalized
                  recommendation. This isn't financial advice; consider
                  talking to a licensed advisor before acting on it.
                </p>
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={120}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.key} fill={PIE_COLORS[entry.key]} stroke="var(--surface)" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface)",
                      border: "1px solid var(--border-color)",
                      borderRadius: 8,
                      fontFamily: "var(--font-mono)",
                      fontSize: 13,
                      boxShadow: "var(--shadow-card)",
                    }}
                    formatter={(value) => [`${value}%`, ""]}
                  />
                  <Legend
                    formatter={(value) => (
                      <span style={{ color: "var(--text-primary)", fontSize: 13 }}>{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="account-card">
              <h2>Breakdown</h2>
              <div className="allocation-breakdown">
                {(Object.keys(result) as (keyof AssetAllocation)[])
                  .filter((key) => result[key] > 0)
                  .map((key) => (
                    <div key={key} className="allocation-row">
                      <span
                        className="allocation-dot"
                        style={{ background: PIE_COLORS[key] }}
                      />
                      <span className="allocation-label">
                        {ALLOCATION_CATEGORY_INFO[key].label}
                      </span>
                      <span className="allocation-percent">{result[key]}%</span>
                      <span className="allocation-funds">
                        {ALLOCATION_CATEGORY_INFO[key].exampleFunds}
                      </span>
                      <button
                        type="button"
                        className={`allocation-expand-button ${
                          expanded.has(key) ? "allocation-expand-button-open" : ""
                        }`}
                        onClick={() => toggleExpanded(key)}
                        aria-expanded={expanded.has(key)}
                        aria-label={`${expanded.has(key) ? "Hide" : "Show"} explanation for ${ALLOCATION_CATEGORY_INFO[key].label}`}
                      >
                        ▸
                      </button>
                    </div>
                  ))}
              </div>
              <p className="account-caveat">
                Fund tickers shown are generic, well-known index fund
                examples for illustration only — not a recommendation to buy
                any specific security.
              </p>
            </div>

            {expanded.size > 0 && (
              <div className="account-card explanations-card">
                <h2>What these mean</h2>
                <div className="explanations-list">
                  {(Object.keys(result) as (keyof AssetAllocation)[])
                    .filter((key) => result[key] > 0 && expanded.has(key))
                    .map((key) => (
                      <div key={key} className="explanation-block">
                        <div className="explanation-header">
                          <span
                            className="allocation-dot"
                            style={{ background: PIE_COLORS[key] }}
                          />
                          <span className="explanation-title">
                            {ALLOCATION_CATEGORY_INFO[key].label}
                          </span>
                          <button
                            type="button"
                            className="explanation-close"
                            onClick={() => toggleExpanded(key)}
                            aria-label={`Hide explanation for ${ALLOCATION_CATEGORY_INFO[key].label}`}
                          >
                            ✕
                          </button>
                        </div>
                        <p className="explanation-text">
                          {ALLOCATION_CATEGORY_INFO[key].description}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </>
        )}

        <GrowthComparisonCard suggestedAllocation={result} />

        <Modal
          isOpen={showSaveModal}
          onClose={() => setShowSaveModal(false)}
          title="Save this investment profile"
        >
          <SaveOrUpdateBar
            loadedId={loadedId}
            loadedName={loadedName}
            onSaveNew={(name) => {
              if (!result) return;
              const age = Number(draft.age.replace(/[,\s]/g, ""));
              onSaveNew(name, age, draft.riskLevel, draft.strategy, result);
            }}
            onUpdate={(name) => {
              if (!loadedId || !result) return;
              const age = Number(draft.age.replace(/[,\s]/g, ""));
              onUpdate(loadedId, name, age, draft.riskLevel, draft.strategy, result);
              setLoadedName(name);
            }}
            onDone={() => setShowSaveModal(false)}
          />
        </Modal>
      </main>
    </div>
  );
}

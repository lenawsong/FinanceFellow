import { useState } from "react";
import { formatCurrency, formatPercent } from "../format";
import { RISK_LEVEL_LABELS } from "../engine/allocation";
import { Modal } from "./Modal";
import type { SavedScenario, SavedInvestmentProfile } from "../storage";

interface HistoryPageProps {
  loading: boolean;
  scenarios: SavedScenario[];
  investmentProfiles: SavedInvestmentProfile[];
  onLoadScenario: (scenario: SavedScenario) => void;
  onDeleteScenario: (id: string) => void;
  onLoadInvestmentProfile: (profile: SavedInvestmentProfile) => void;
  onDeleteInvestmentProfile: (id: string) => void;
}

interface PendingDelete {
  type: "scenario" | "investment";
  id: string;
  name: string;
}

function formatSavedAt(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
    " " +
    d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
  );
}

export function HistoryPage({
  loading,
  scenarios,
  investmentProfiles,
  onLoadScenario,
  onDeleteScenario,
  onLoadInvestmentProfile,
  onDeleteInvestmentProfile,
}: HistoryPageProps) {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "scenario") {
      onDeleteScenario(pendingDelete.id);
    } else {
      onDeleteInvestmentProfile(pendingDelete.id);
    }
    setPendingDelete(null);
  };

  if (loading) {
    return (
      <div className="history-empty">
        <h2>Loading your saved plans…</h2>
      </div>
    );
  }

  const hasNothing = scenarios.length === 0 && investmentProfiles.length === 0;

  if (hasNothing) {
    return (
      <div className="history-empty">
        <h2>No saved plans yet</h2>
        <p>
          Go to the Home or Investments tab, set things up, and click "Save
          as new" to start building a history here.
        </p>
      </div>
    );
  }

  return (
    <div className="history-stack">
      <div className="history-page">
        <div className="history-header">
          <h2>Saved retirement plans</h2>
          <p className="hero-chart-sub">
            {scenarios.length} plan{scenarios.length === 1 ? "" : "s"} saved.
            Click a row to load it back into Home.
          </p>
        </div>
        {scenarios.length === 0 ? (
          <p className="history-section-empty">No retirement plans saved yet.</p>
        ) : (
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Saved</th>
                  <th>Age → Goal</th>
                  <th>State</th>
                  <th>Salary</th>
                  <th>Monthly</th>
                  <th>Target</th>
                  <th>Return</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => (
                  <tr key={s.id}>
                    <td className="history-name-cell" onClick={() => onLoadScenario(s)}>
                      {s.name}
                    </td>
                    <td onClick={() => onLoadScenario(s)}>{formatSavedAt(s.updatedAt)}</td>
                    <td onClick={() => onLoadScenario(s)}>
                      {s.inputs.currentAge} → {s.inputs.targetAge}
                    </td>
                    <td onClick={() => onLoadScenario(s)}>{s.inputs.state}</td>
                    <td onClick={() => onLoadScenario(s)}>
                      {formatCurrency(s.inputs.salary, true)}
                    </td>
                    <td onClick={() => onLoadScenario(s)}>
                      {formatCurrency(s.inputs.monthlyContribution)}
                    </td>
                    <td onClick={() => onLoadScenario(s)}>
                      {formatCurrency(s.inputs.targetBalance, true)}
                    </td>
                    <td onClick={() => onLoadScenario(s)}>
                      {formatPercent(s.inputs.annualReturn)}
                    </td>
                    <td className="history-actions-cell">
                      <button
                        type="button"
                        className="history-delete-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDelete({ type: "scenario", id: s.id, name: s.name });
                        }}
                        aria-label={`Delete ${s.name}`}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="history-page">
        <div className="history-header">
          <h2>Saved investment profiles</h2>
          <p className="hero-chart-sub">
            {investmentProfiles.length} profile
            {investmentProfiles.length === 1 ? "" : "s"} saved. Click a row
            to load it back into Investments.
          </p>
        </div>
        {investmentProfiles.length === 0 ? (
          <p className="history-section-empty">No investment profiles saved yet.</p>
        ) : (
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Saved</th>
                  <th>Age</th>
                  <th>Risk</th>
                  <th>Strategy</th>
                  <th>US / Intl / Bonds / REITs / Cash</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {investmentProfiles.map((p) => (
                  <tr key={p.id}>
                    <td className="history-name-cell" onClick={() => onLoadInvestmentProfile(p)}>
                      {p.name}
                    </td>
                    <td onClick={() => onLoadInvestmentProfile(p)}>
                      {formatSavedAt(p.updatedAt)}
                    </td>
                    <td onClick={() => onLoadInvestmentProfile(p)}>{p.age}</td>
                    <td onClick={() => onLoadInvestmentProfile(p)}>
                      {RISK_LEVEL_LABELS[p.riskLevel]}
                    </td>
                    <td onClick={() => onLoadInvestmentProfile(p)}>{p.strategy}</td>
                    <td onClick={() => onLoadInvestmentProfile(p)}>
                      {p.allocation.usStocks}% / {p.allocation.intlStocks}% /{" "}
                      {p.allocation.bonds}% / {p.allocation.reits}% / {p.allocation.cash}%
                    </td>
                    <td className="history-actions-cell">
                      <button
                        type="button"
                        className="history-delete-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDelete({ type: "investment", id: p.id, name: p.name });
                        }}
                        aria-label={`Delete ${p.name}`}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete this plan?"
      >
        <p className="delete-confirm-text">
          Are you sure you want to delete "{pendingDelete?.name}"? This can't
          be undone.
        </p>
        <div className="delete-confirm-buttons">
          <button
            type="button"
            className="save-plan-button"
            onClick={() => setPendingDelete(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="delete-confirm-button"
            onClick={confirmDelete}
          >
            Yes, delete
          </button>
        </div>
      </Modal>
    </div>
  );
}

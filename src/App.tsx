import { useState, useEffect, useCallback } from "react";
import { useAuth } from "./auth/AuthContext";
import { AuthPage } from "./components/AuthPage";
import { SetupNeededPage } from "./components/SetupNeededPage";
import { isSupabaseConfigured } from "./supabaseClient";
import { InputPanel, type PlanInputs } from "./components/InputPanel";
import { TrajectoryChart } from "./components/TrajectoryChart";
import { SolverCards } from "./components/SolverCards";
import { MonteCarloChart } from "./components/MonteCarloChart";
import { AccountComparison } from "./components/AccountComparison";
import { TakeHomeCard } from "./components/TakeHomeCard";
import { SaveOrUpdateBar } from "./components/SaveOrUpdateBar";
import { Modal } from "./components/Modal";
import { HistoryPage } from "./components/HistoryPage";
import { InvestmentsPage } from "./components/InvestmentsPage";
import { ChatPage } from "./components/ChatPage";
import type { RiskLevel, InvestmentStrategy, AssetAllocation } from "./engine/allocation";
import {
  loadScenarios,
  saveScenario,
  updateScenario,
  deleteScenario,
  loadInvestmentProfiles,
  saveInvestmentProfile,
  updateInvestmentProfile,
  deleteInvestmentProfile,
  type SavedScenario,
  type SavedInvestmentProfile,
} from "./storage";
import "./App.css";

const DEFAULT_INPUTS: PlanInputs = {
  currentAge: 28,
  targetAge: 45,
  currentBalance: 40000,
  monthlyContribution: 1500,
  annualReturn: 0.08,
  compoundingFrequency: "annually",
  targetBalance: 1_500_000,
  salary: 140000,
  state: "NJ",
};

type Tab = "home" | "investments" | "history" | "chat";

function App() {
  const { user, loading: authLoading, signOut } = useAuth();

  const [inputs, setInputs] = useState<PlanInputs>(DEFAULT_INPUTS);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tab, setTab] = useState<Tab>("home");

  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [investmentProfiles, setInvestmentProfiles] = useState<SavedInvestmentProfile[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [loadedScenarioId, setLoadedScenarioId] = useState<string | null>(null);
  const [loadedScenarioName, setLoadedScenarioName] = useState<string | null>(null);
  const [profileToLoad, setProfileToLoad] = useState<SavedInvestmentProfile | null>(null);
  const [showHomeSaveModal, setShowHomeSaveModal] = useState(false);

  const refreshAll = useCallback(async () => {
    setDataLoading(true);
    try {
      const [s, p] = await Promise.all([loadScenarios(), loadInvestmentProfiles()]);
      setScenarios(s);
      setInvestmentProfiles(p);
      setDataError(null);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to load saved plans.");
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) refreshAll();
  }, [user, refreshAll]);

  if (!isSupabaseConfigured) {
    return <SetupNeededPage />;
  }

  if (authLoading) {
    return <div className="auth-loading">Loading…</div>;
  }

  if (!user) {
    return <AuthPage />;
  }

  const handleSubmit = (next: PlanInputs) => {
    setInputs(next);
    setLastUpdated(new Date());
  };

  const handleSaveScenario = async (name: string) => {
    try {
      const updated = await saveScenario(name, inputs);
      setScenarios(updated);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to save plan.");
    }
  };

  const handleUpdateScenario = async (name: string) => {
    if (!loadedScenarioId) return;
    try {
      const updated = await updateScenario(loadedScenarioId, name, inputs);
      setScenarios(updated);
      setLoadedScenarioName(name);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to update plan.");
    }
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    setInputs(scenario.inputs);
    setLastUpdated(new Date());
    setLoadedScenarioId(scenario.id);
    setLoadedScenarioName(scenario.name);
    setTab("home");
  };

  const handleDeleteScenario = async (id: string) => {
    try {
      const updated = await deleteScenario(id);
      setScenarios(updated);
      if (loadedScenarioId === id) {
        setLoadedScenarioId(null);
        setLoadedScenarioName(null);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to delete plan.");
    }
  };

  const handleSaveInvestmentProfile = async (
    name: string,
    age: number,
    riskLevel: RiskLevel,
    strategy: InvestmentStrategy,
    allocation: AssetAllocation
  ) => {
    try {
      const updated = await saveInvestmentProfile(name, age, riskLevel, strategy, allocation);
      setInvestmentProfiles(updated);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to save profile.");
    }
  };

  const handleUpdateInvestmentProfile = async (
    id: string,
    name: string,
    age: number,
    riskLevel: RiskLevel,
    strategy: InvestmentStrategy,
    allocation: AssetAllocation
  ) => {
    try {
      const updated = await updateInvestmentProfile(id, name, age, riskLevel, strategy, allocation);
      setInvestmentProfiles(updated);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to update profile.");
    }
  };

  const handleLoadInvestmentProfile = (profile: SavedInvestmentProfile) => {
    setProfileToLoad(profile);
    setTab("investments");
  };

  const handleDeleteInvestmentProfile = async (id: string) => {
    try {
      const updated = await deleteInvestmentProfile(id);
      setInvestmentProfiles(updated);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to delete profile.");
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-top">
          <div>
            <h1>FinanceFellow</h1>
            <p>A clear plan for the life you're building toward.</p>
          </div>
          <div className="app-header-account">
            <span className="app-header-email">{user.email}</span>
            <button type="button" className="sign-out-button" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
        <nav className="app-tabs">
          <button
            className={`app-tab ${tab === "home" ? "app-tab-active" : ""}`}
            onClick={() => setTab("home")}
          >
            Home
          </button>
          <button
            className={`app-tab ${tab === "investments" ? "app-tab-active" : ""}`}
            onClick={() => setTab("investments")}
          >
            Investments
          </button>
          <button
            className={`app-tab ${tab === "history" ? "app-tab-active" : ""}`}
            onClick={() => setTab("history")}
          >
            History
            {scenarios.length + investmentProfiles.length > 0
              ? ` (${scenarios.length + investmentProfiles.length})`
              : ""}
          </button>
          <button
            className={`app-tab ${tab === "chat" ? "app-tab-active" : ""}`}
            onClick={() => setTab("chat")}
          >
            Chat with AI
          </button>
        </nav>
        {dataError && <p className="data-error-banner">{dataError}</p>}
      </header>

      {tab === "home" && (
        <div className="app-body">
          <aside className="app-sidebar">
            <InputPanel inputs={inputs} onSubmit={handleSubmit} />
            {lastUpdated && (
              <p className="last-updated">
                Plan updated {lastUpdated.toLocaleTimeString()} — {inputs.state}, age{" "}
                {inputs.currentAge} → {inputs.targetAge}
              </p>
            )}
          </aside>

          <main className="app-main">
            <div className="page-toolbar">
              <button
                type="button"
                className="page-toolbar-save-button"
                onClick={() => setShowHomeSaveModal(true)}
              >
                Save plan
              </button>
            </div>
            <TrajectoryChart inputs={inputs} />
            <SolverCards inputs={inputs} />
            <TakeHomeCard inputs={inputs} />
            <MonteCarloChart inputs={inputs} />
            <AccountComparison inputs={inputs} />
          </main>

          <Modal
            isOpen={showHomeSaveModal}
            onClose={() => setShowHomeSaveModal(false)}
            title="Save this plan"
          >
            <SaveOrUpdateBar
              loadedId={loadedScenarioId}
              loadedName={loadedScenarioName}
              onSaveNew={handleSaveScenario}
              onUpdate={handleUpdateScenario}
              onDone={() => setShowHomeSaveModal(false)}
            />
          </Modal>
        </div>
      )}

      {tab === "investments" && (
        <InvestmentsPage
          profileToLoad={profileToLoad}
          onSaveNew={handleSaveInvestmentProfile}
          onUpdate={handleUpdateInvestmentProfile}
        />
      )}

      {tab === "history" && (
        <div className="app-body app-body-single">
          <HistoryPage
            loading={dataLoading}
            scenarios={scenarios}
            investmentProfiles={investmentProfiles}
            onLoadScenario={handleLoadScenario}
            onDeleteScenario={handleDeleteScenario}
            onLoadInvestmentProfile={handleLoadInvestmentProfile}
            onDeleteInvestmentProfile={handleDeleteInvestmentProfile}
          />
        </div>
      )}

      {tab === "chat" && (
        <ChatPage scenarios={scenarios} investmentProfiles={investmentProfiles} />
      )}
    </div>
  );
}

export default App;

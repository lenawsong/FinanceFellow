import { useState } from "react";
import { STATE_EFFECTIVE_TAX_RATE } from "../engine/taxData";
import type { CompoundingFrequency } from "../engine/compound";

export interface PlanInputs {
  currentAge: number;
  targetAge: number;
  currentBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  compoundingFrequency: CompoundingFrequency;
  targetBalance: number;
  salary: number;
  state: string;
}

/** String-keyed draft form of PlanInputs — every numeric field is a free-typing
 * string so the field can be blank mid-edit instead of snapping to 0. */
interface DraftInputs {
  currentAge: string;
  targetAge: string;
  currentBalance: string;
  monthlyContribution: string;
  annualReturnPercent: string;
  compoundingFrequency: CompoundingFrequency;
  targetBalance: string;
  salary: string;
  state: string;
}

function toDraft(inputs: PlanInputs): DraftInputs {
  return {
    currentAge: String(inputs.currentAge),
    targetAge: String(inputs.targetAge),
    currentBalance: String(inputs.currentBalance),
    monthlyContribution: String(inputs.monthlyContribution),
    annualReturnPercent: String(inputs.annualReturn * 100),
    compoundingFrequency: inputs.compoundingFrequency,
    targetBalance: String(inputs.targetBalance),
    salary: String(inputs.salary),
    state: inputs.state,
  };
}

interface InputPanelProps {
  inputs: PlanInputs;
  onSubmit: (inputs: PlanInputs) => void;
}

function Field({
  label,
  suffix,
  children,
}: {
  label: string;
  suffix?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="field-input-row">
        {children}
        {suffix ? <span className="field-suffix">{suffix}</span> : null}
      </span>
    </label>
  );
}

/** Parses a draft string field to a number, or null if it's blank/not a valid number.
 * Strips commas and currency symbols first, since typing "140,000" or "$1,500,000"
 * is the natural way to enter these values and Number() alone would reject them. */
function parseField(value: string): number | null {
  const cleaned = value.replace(/[,$\s]/g, "");
  if (cleaned.trim() === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function InputPanel({ inputs, onSubmit }: InputPanelProps) {
  const [draft, setDraft] = useState<DraftInputs>(() => toDraft(inputs));
  const [error, setError] = useState<string | null>(null);

  const setField = <K extends keyof DraftInputs>(key: K, value: DraftInputs[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const stateCodes = Object.keys(STATE_EFFECTIVE_TAX_RATE).sort();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const currentAge = parseField(draft.currentAge);
    const targetAge = parseField(draft.targetAge);
    const currentBalance = parseField(draft.currentBalance);
    const monthlyContribution = parseField(draft.monthlyContribution);
    const annualReturnPercent = parseField(draft.annualReturnPercent);
    const targetBalance = parseField(draft.targetBalance);
    const salary = parseField(draft.salary);

    const missing: string[] = [];
    if (currentAge === null) missing.push("Current age");
    if (targetAge === null) missing.push("Retirement / goal age");
    if (currentBalance === null) missing.push("Current invested balance");
    if (monthlyContribution === null) missing.push("Monthly contribution");
    if (annualReturnPercent === null) missing.push("Expected annual return");
    if (targetBalance === null) missing.push("Target net worth");
    if (salary === null) missing.push("Gross salary");

    if (missing.length > 0) {
      setError(`Check these fields: ${missing.join(", ")}.`);
      return;
    }
    // The checks above guarantee every value is non-null past this point,
    // but TypeScript can't infer that across the array push logic above,
    // so we assert non-null explicitly for the checks and payload below.
    if (currentAge! <= 0 || currentAge! > 120) {
      setError("Current age should be between 1 and 120.");
      return;
    }
    if (targetAge! <= currentAge! || targetAge! > 120) {
      setError("Retirement age must be greater than your current age.");
      return;
    }
    if (
      currentBalance! < 0 ||
      monthlyContribution! < 0 ||
      targetBalance! <= 0 ||
      salary! < 0
    ) {
      setError("Dollar amounts can't be negative.");
      return;
    }

    setError(null);
    onSubmit({
      currentAge: currentAge!,
      targetAge: targetAge!,
      currentBalance: currentBalance!,
      monthlyContribution: monthlyContribution!,
      annualReturn: annualReturnPercent! / 100,
      compoundingFrequency: draft.compoundingFrequency,
      targetBalance: targetBalance!,
      salary: salary!,
      state: draft.state,
    });
  };

  return (
    <form className="input-panel" onSubmit={handleSubmit}>
      <h2 className="panel-title">Your numbers</h2>
      <p className="panel-subtitle">Enter today, then update the plan.</p>

      <Field label="Current age" suffix="yrs">
        <input
          type="text"
          inputMode="numeric"
          value={draft.currentAge}
          onChange={(e) => setField("currentAge", e.target.value)}
        />
      </Field>

      <Field label="Retirement / goal age" suffix="yrs">
        <input
          type="text"
          inputMode="numeric"
          value={draft.targetAge}
          onChange={(e) => setField("targetAge", e.target.value)}
        />
      </Field>

      <Field label="Gross salary" suffix="/yr">
        <input
          type="text"
          inputMode="decimal"
          value={draft.salary}
          onChange={(e) => setField("salary", e.target.value)}
        />
      </Field>

      <Field label="State">
        <select
          value={draft.state}
          onChange={(e) => setField("state", e.target.value)}
        >
          {stateCodes.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Current invested balance" suffix="today">
        <input
          type="text"
          inputMode="decimal"
          value={draft.currentBalance}
          onChange={(e) => setField("currentBalance", e.target.value)}
        />
      </Field>

      <Field label="Monthly contribution" suffix="/mo">
        <input
          type="text"
          inputMode="decimal"
          value={draft.monthlyContribution}
          onChange={(e) => setField("monthlyContribution", e.target.value)}
        />
      </Field>

      <Field label="Expected annual return" suffix="%">
        <input
          type="text"
          inputMode="decimal"
          value={draft.annualReturnPercent}
          onChange={(e) => setField("annualReturnPercent", e.target.value)}
        />
      </Field>

      <Field label="Compounding frequency">
        <select
          value={draft.compoundingFrequency}
          onChange={(e) =>
            setField("compoundingFrequency", e.target.value as CompoundingFrequency)
          }
        >
          <option value="annually">Annually</option>
          <option value="semiannually">Semiannually</option>
          <option value="quarterly">Quarterly</option>
          <option value="monthly">Monthly</option>
          <option value="daily">Daily</option>
        </select>
      </Field>

      <div className="field-divider" />

      <Field label="Target net worth" suffix="goal">
        <input
          type="text"
          inputMode="decimal"
          value={draft.targetBalance}
          onChange={(e) => setField("targetBalance", e.target.value)}
        />
      </Field>

      {error ? <p className="field-error">{error}</p> : null}

      <button type="submit" className="submit-button">
        Recalculate
      </button>
    </form>
  );
}

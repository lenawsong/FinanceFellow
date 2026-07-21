import { supabase } from "./supabaseClient";
import type { PlanInputs } from "./components/InputPanel";
import type { RiskLevel, InvestmentStrategy, AssetAllocation } from "./engine/allocation";

export interface SavedScenario {
  id: string;
  name: string;
  savedAt: string; // created_at, ISO timestamp
  updatedAt: string;
  inputs: PlanInputs;
}

export interface SavedInvestmentProfile {
  id: string;
  name: string;
  savedAt: string;
  updatedAt: string;
  age: number;
  riskLevel: RiskLevel;
  strategy: InvestmentStrategy;
  allocation: AssetAllocation;
}

export type PlanType = "retirement" | "investment";

interface SavedPlanRow {
  id: string;
  type: PlanType;
  name: string;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("You must be signed in to save or load plans.");
  }
  return data.user.id;
}

async function fetchPlans(type: PlanType): Promise<SavedPlanRow[]> {
  const { data, error } = await supabase
    .from("saved_plans")
    .select("*")
    .eq("type", type)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as SavedPlanRow[];
}

async function insertPlan(
  type: PlanType,
  name: string,
  data: Record<string, unknown>
): Promise<SavedPlanRow> {
  const userId = await getCurrentUserId();
  const { data: row, error } = await supabase
    .from("saved_plans")
    .insert({ user_id: userId, type, name: name.trim() || "Untitled", data })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return row as SavedPlanRow;
}

async function updatePlan(
  id: string,
  name: string,
  data: Record<string, unknown>
): Promise<SavedPlanRow> {
  const { data: row, error } = await supabase
    .from("saved_plans")
    .update({ name: name.trim() || "Untitled", data })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return row as SavedPlanRow;
}

async function deletePlan(id: string): Promise<void> {
  const { error } = await supabase.from("saved_plans").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

function rowToScenario(row: SavedPlanRow): SavedScenario {
  return {
    id: row.id,
    name: row.name,
    savedAt: row.created_at,
    updatedAt: row.updated_at,
    inputs: row.data.inputs as PlanInputs,
  };
}

function rowToInvestmentProfile(row: SavedPlanRow): SavedInvestmentProfile {
  const d = row.data;
  return {
    id: row.id,
    name: row.name,
    savedAt: row.created_at,
    updatedAt: row.updated_at,
    age: d.age as number,
    riskLevel: d.riskLevel as RiskLevel,
    strategy: d.strategy as InvestmentStrategy,
    allocation: d.allocation as AssetAllocation,
  };
}

// --- Retirement (Home tab) plans ---

export async function loadScenarios(): Promise<SavedScenario[]> {
  const rows = await fetchPlans("retirement");
  return rows.map(rowToScenario);
}

export async function saveScenario(name: string, inputs: PlanInputs): Promise<SavedScenario[]> {
  await insertPlan("retirement", name, { inputs });
  return loadScenarios();
}

export async function updateScenario(
  id: string,
  name: string,
  inputs: PlanInputs
): Promise<SavedScenario[]> {
  await updatePlan(id, name, { inputs });
  return loadScenarios();
}

export async function deleteScenario(id: string): Promise<SavedScenario[]> {
  await deletePlan(id);
  return loadScenarios();
}

// --- Investment profiles (Investments tab) ---

export async function loadInvestmentProfiles(): Promise<SavedInvestmentProfile[]> {
  const rows = await fetchPlans("investment");
  return rows.map(rowToInvestmentProfile);
}

export async function saveInvestmentProfile(
  name: string,
  age: number,
  riskLevel: RiskLevel,
  strategy: InvestmentStrategy,
  allocation: AssetAllocation
): Promise<SavedInvestmentProfile[]> {
  await insertPlan("investment", name, { age, riskLevel, strategy, allocation });
  return loadInvestmentProfiles();
}

export async function updateInvestmentProfile(
  id: string,
  name: string,
  age: number,
  riskLevel: RiskLevel,
  strategy: InvestmentStrategy,
  allocation: AssetAllocation
): Promise<SavedInvestmentProfile[]> {
  await updatePlan(id, name, { age, riskLevel, strategy, allocation });
  return loadInvestmentProfiles();
}

export async function deleteInvestmentProfile(id: string): Promise<SavedInvestmentProfile[]> {
  await deletePlan(id);
  return loadInvestmentProfiles();
}

// --- Chat conversations & messages ---

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

/** Finds the existing conversation for a plan, or creates one if this is the first message. */
export async function getOrCreateConversation(
  planId: string,
  planType: PlanType
): Promise<string> {
  const userId = await getCurrentUserId();

  const { data: existing, error: findError } = await supabase
    .from("chat_conversations")
    .select("id")
    .eq("plan_id", planId)
    .eq("user_id", userId)
    .maybeSingle();

  if (findError) throw new Error(findError.message);
  if (existing) return existing.id as string;

  const { data: created, error: insertError } = await supabase
    .from("chat_conversations")
    .insert({ user_id: userId, plan_id: planId, plan_type: planType })
    .select("id")
    .single();

  if (insertError) throw new Error(insertError.message);
  return created.id as string;
}

export async function loadMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    role: row.role as "user" | "assistant",
    content: row.content as string,
    createdAt: row.created_at as string,
  }));
}

export async function insertMessage(
  conversationId: string,
  role: "user" | "assistant",
  content: string
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({ conversation_id: conversationId, role, content })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id as string,
    role: data.role as "user" | "assistant",
    content: data.content as string,
    createdAt: data.created_at as string,
  };
}

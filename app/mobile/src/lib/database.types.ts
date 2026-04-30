export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type TableDefinition<Row = any, Insert = any, Update = any> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type FunctionDefinition<Args = any, Returns = any> = {
  Args: Args;
  Returns: Returns;
};

type EmptySchema = {
  Tables: Record<string, TableDefinition>;
  Views: Record<string, never>;
  Functions: Record<string, FunctionDefinition>;
  Enums: Record<string, never>;
  CompositeTypes: Record<string, never>;
};

export type Database = {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, FunctionDefinition> & {
      ensure_active_draft: {
        Args: { p_preset_id: string; p_target_recipe_count: number };
        Returns: string;
      };
      get_onboarding_options: {
        Args: Record<string, never>;
        Returns: Array<{
          cuisine_options: string[] | null;
          dietary_options: string[] | null;
          goal_tag_options: string[] | null;
        }>;
      };
      ingest_agent_log: {
        Args: Record<string, unknown>;
        Returns: string;
      };
      report_runtime_issue: {
        Args: Record<string, unknown>;
        Returns: string;
      };
      upsert_current_preset: {
        Args: Record<string, unknown>;
        Returns: Array<{ preset_id: string; draft_id: string }>;
      };
    };
    Enums: {
      appetite_profile: "low" | "normal" | "high";
    };
    CompositeTypes: Record<string, never>;
  };
  billing: EmptySchema;
  catalog: EmptySchema;
  ops: EmptySchema;
  planner: EmptySchema;
};

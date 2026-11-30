// Generated from the Supabase schema (see supabase/migrations). Regenerate after schema changes.
export type AppRole = "owner" | "admin" | "employee";
export type AssetKind = "brief" | "branding" | "previous_work";
export type AttendanceStatus = "present" | "late" | "absent" | "leave";
export type DeliverableStatus =
  "pending" | "in_progress" | "in_review" | "done";
export type ProjectStatus = "active" | "postponed" | "completed" | "archived";
export type RequestKind =
  "request" | "issue" | "leave" | "raise" | "tools" | "complaint";
export type RequestStatus = "open" | "in_progress" | "resolved" | "rejected";
export type ReviewDecision = "approved" | "changes_requested";
export type TaskPriority = "low" | "medium" | "high";
export type TaskRepeat = "weekly" | "monthly";
export type TaskStatus =
  "todo" | "in_progress" | "in_review" | "changes_requested" | "done";

type Rel<C extends string, R extends string, K extends string> = {
  foreignKeyName: string;
  columns: C[];
  isOneToOne: false;
  referencedRelation: R;
  referencedColumns: K[];
};

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor: string | null;
          at: string;
          detail: { [key: string]: string | number | null };
          id: number;
          subject: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [Rel<"actor", "profiles", "id">];
      };
      admin_permissions: {
        Row: {
          permission: string;
          profile_id: string;
        };
        Insert: {
          permission: string;
          profile_id: string;
        };
        Update: {
          permission?: string;
          profile_id?: string;
        };
        Relationships: [Rel<"profile_id", "profiles", "id">];
      };
      announcements: {
        Row: {
          body: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          title: string;
        };
        Insert: {
          body?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          title: string;
        };
        Update: never;
        Relationships: [Rel<"created_by", "profiles", "id">];
      };
      attendance: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          check_in: string | null;
          check_out: string | null;
          excused: boolean;
          id: string;
          note: string | null;
          profile_id: string;
          status: AttendanceStatus;
          work_date: string;
        };
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          check_in?: string | null;
          check_out?: string | null;
          excused?: boolean;
          id?: string;
          note?: string | null;
          profile_id: string;
          status?: AttendanceStatus;
          work_date?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          check_in?: string | null;
          check_out?: string | null;
          excused?: boolean;
          id?: string;
          note?: string | null;
          profile_id?: string;
          status?: AttendanceStatus;
          work_date?: string;
        };
        Relationships: [
          Rel<"profile_id", "profiles", "id">,
          Rel<"approved_by", "profiles", "id">,
        ];
      };
      client_assets: {
        Row: {
          client_id: string;
          color: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: AssetKind;
          storage_path: string | null;
          title: string;
          url: string | null;
        };
        Insert: {
          client_id: string;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: AssetKind;
          storage_path?: string | null;
          title: string;
          url?: string | null;
        };
        Update: {
          client_id?: string;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: AssetKind;
          storage_path?: string | null;
          title?: string;
          url?: string | null;
        };
        Relationships: [
          Rel<"client_id", "clients", "id">,
          Rel<"created_by", "profiles", "id">,
        ];
      };
      client_private: {
        Row: {
          client_id: string;
          contact_name: string | null;
          contact_phone: string | null;
          notes: string | null;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_private_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: true;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          created_at: string;
          created_by: string | null;
          drive_url: string | null;
          id: string;
          logo_url: string | null;
          branding_url: string | null;
          name: string;
          strategy_url: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          drive_url?: string | null;
          id?: string;
          logo_url?: string | null;
          branding_url?: string | null;
          name: string;
          strategy_url?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          drive_url?: string | null;
          id?: string;
          logo_url?: string | null;
          branding_url?: string | null;
          name?: string;
          strategy_url?: string | null;
          updated_at?: string;
        };
        Relationships: [Rel<"created_by", "profiles", "id">];
      };
      deliverables: {
        Row: {
          created_at: string;
          due_date: string | null;
          id: string;
          project_id: string;
          status: DeliverableStatus;
          task_id: string | null;
          title: string;
        };
        Insert: {
          created_at?: string;
          due_date?: string | null;
          id?: string;
          project_id: string;
          status?: DeliverableStatus;
          task_id?: string | null;
          title: string;
        };
        Update: {
          created_at?: string;
          due_date?: string | null;
          id?: string;
          project_id?: string;
          status?: DeliverableStatus;
          task_id?: string | null;
          title?: string;
        };
        Relationships: [
          Rel<"project_id", "projects", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      deductions: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          id: string;
          profile_id: string;
          reason: string | null;
          work_date: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          profile_id: string;
          reason?: string | null;
          work_date?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          profile_id?: string;
          reason?: string | null;
          work_date?: string;
        };
        Relationships: [Rel<"profile_id", "profiles", "id">];
      };
      backup_runs: {
        Row: {
          id: number;
          ran_at: string;
          ok: boolean;
          run_url: string;
          size_bytes: number | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      user_devices: {
        Row: {
          id: string;
          profile_id: string;
          key_hash: string;
          label: string;
          created_at: string;
          last_seen_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [Rel<"profile_id", "profiles", "id">];
      };
      office_networks: {
        Row: {
          added_at: string;
          added_by: string | null;
          network: string;
        };
        Insert: never;
        Update: never;
        Relationships: [Rel<"added_by", "profiles", "id">];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          link: string | null;
          profile_id: string;
          read_at: string | null;
          title: string;
          type: string;
        };
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          link?: string | null;
          profile_id: string;
          read_at?: string | null;
          title: string;
          type: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          link?: string | null;
          profile_id?: string;
          read_at?: string | null;
          title?: string;
          type?: string;
        };
        Relationships: [Rel<"profile_id", "profiles", "id">];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          profile_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [Rel<"profile_id", "profiles", "id">];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          is_active: boolean;
          must_change_password: boolean;
          role: AppRole;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id: string;
          is_active?: boolean;
          must_change_password?: boolean;
          role?: AppRole;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          must_change_password?: boolean;
          role?: AppRole;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_members: {
        Row: {
          profile_id: string;
          project_id: string;
        };
        Insert: {
          profile_id: string;
          project_id: string;
        };
        Update: {
          profile_id?: string;
          project_id?: string;
        };
        Relationships: [
          Rel<"profile_id", "profiles", "id">,
          Rel<"project_id", "projects", "id">,
        ];
      };
      projects: {
        Row: {
          client_id: string;
          color: string | null;
          created_at: string;
          created_by: string | null;
          drive_url: string | null;
          due_date: string | null;
          id: string;
          is_sensitive: boolean;
          kind: string | null;
          name: string;
          scope: string | null;
          start_date: string;
          status: ProjectStatus;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          drive_url?: string | null;
          due_date?: string | null;
          id?: string;
          is_sensitive?: boolean;
          kind?: string | null;
          name: string;
          scope?: string | null;
          start_date?: string;
          status?: ProjectStatus;
          updated_at?: string;
        };
        Update: {
          client_id?: string;
          color?: string | null;
          created_at?: string;
          created_by?: string | null;
          drive_url?: string | null;
          due_date?: string | null;
          id?: string;
          is_sensitive?: boolean;
          kind?: string | null;
          name?: string;
          scope?: string | null;
          start_date?: string;
          status?: ProjectStatus;
          updated_at?: string;
        };
        Relationships: [
          Rel<"client_id", "clients", "id">,
          Rel<"created_by", "profiles", "id">,
        ];
      };
      requests: {
        Row: {
          assigned_to: string | null;
          client_id: string | null;
          priority: TaskPriority;
          task_id: string | null;
          body: string | null;
          created_at: string;
          created_by: string | null;
          ends_on: string | null;
          reply: string | null;
          starts_on: string | null;
          id: string;
          kind: RequestKind;
          project_id: string | null;
          status: RequestStatus;
          title: string;
          updated_at: string;
        };
        Insert: {
          assigned_to?: string | null;
          client_id?: string | null;
          priority?: TaskPriority;
          task_id?: string | null;
          body?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_on?: string | null;
          reply?: string | null;
          starts_on?: string | null;
          id?: string;
          kind: RequestKind;
          project_id?: string | null;
          status?: RequestStatus;
          title: string;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          client_id?: string | null;
          priority?: TaskPriority;
          task_id?: string | null;
          body?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_on?: string | null;
          reply?: string | null;
          starts_on?: string | null;
          id?: string;
          kind?: RequestKind;
          project_id?: string | null;
          status?: RequestStatus;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          Rel<"assigned_to", "profiles", "id">,
          Rel<"created_by", "profiles", "id">,
          Rel<"project_id", "projects", "id">,
          Rel<"client_id", "clients", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      review_phases: {
        Row: {
          name_ar: string;
          name_en: string;
          phase: number;
        };
        Insert: {
          name_ar: string;
          name_en: string;
          phase: number;
        };
        Update: {
          name_ar?: string;
          name_en?: string;
          phase?: number;
        };
        Relationships: [];
      };
      task_types: {
        Row: {
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          points: number;
          sort: number;
        };
        Insert: {
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          points: number;
          sort?: number;
        };
        Update: {
          is_active?: boolean;
          name_ar?: string;
          name_en?: string;
          points?: number;
          sort?: number;
        };
        Relationships: [];
      };
      score_rules: {
        Row: { key: string; value: number };
        Insert: never;
        Update: { value?: number };
        Relationships: [];
      };
      rank_levels: {
        Row: {
          id: string;
          min_points: number;
          name_ar: string;
          name_en: string;
        };
        Insert: {
          id?: string;
          min_points: number;
          name_ar: string;
          name_en: string;
        };
        Update: { min_points?: number; name_ar?: string; name_en?: string };
        Relationships: [];
      };
      score_events: {
        Row: {
          attendance_id: string | null;
          created_at: string;
          id: number;
          kind: string;
          points: number;
          profile_id: string;
          task_id: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          Rel<"profile_id", "profiles", "id">,
          Rel<"task_id", "tasks", "id">,
          Rel<"attendance_id", "attendance", "id">,
        ];
      };
      task_assignees: {
        Row: {
          profile_id: string;
          task_id: string;
        };
        Insert: {
          profile_id: string;
          task_id: string;
        };
        Update: {
          profile_id?: string;
          task_id?: string;
        };
        Relationships: [
          Rel<"profile_id", "profiles", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      task_links: {
        Row: {
          added_by: string | null;
          created_at: string;
          id: string;
          label: string;
          round: number;
          task_id: string;
          url: string;
        };
        Insert: {
          label: string;
          task_id: string;
          url: string;
        };
        Update: never;
        Relationships: [
          Rel<"task_id", "tasks", "id">,
          Rel<"added_by", "profiles", "id">,
        ];
      };
      task_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          id: string;
          task_id: string;
        };
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          id?: string;
          task_id: string;
        };
        Update: never;
        Relationships: [
          Rel<"author_id", "profiles", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      task_reviews: {
        Row: {
          cause: string | null;
          comment: string | null;
          created_at: string;
          decision: ReviewDecision;
          id: string;
          phase: number;
          reviewer_id: string | null;
          round: number;
          task_id: string;
        };
        Insert: {
          cause?: string | null;
          comment?: string | null;
          created_at?: string;
          decision: ReviewDecision;
          id?: string;
          phase: number;
          reviewer_id?: string | null;
          round: number;
          task_id: string;
        };
        Update: {
          comment?: string | null;
          created_at?: string;
          decision?: ReviewDecision;
          id?: string;
          phase?: number;
          reviewer_id?: string | null;
          round?: number;
          task_id?: string;
        };
        Relationships: [
          Rel<"phase", "review_phases", "phase">,
          Rel<"reviewer_id", "profiles", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      task_events: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          id: number;
          kind: string;
          new_value: string | null;
          old_value: string | null;
          profile_id: string | null;
          task_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "task_events_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          Rel<"task_id", "tasks", "id">,
        ];
      };
      task_status_log: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          id: number;
          status: TaskStatus;
          task_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          Rel<"changed_by", "profiles", "id">,
          Rel<"task_id", "tasks", "id">,
        ];
      };
      tasks: {
        Row: {
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          drive_url: string | null;
          task_type_id: string | null;
          due_date: string | null;
          id: string;
          position: number;
          priority: TaskPriority;
          project_id: string;
          review_phase: number;
          repeat: TaskRepeat | null;
          repeat_on: string | null;
          review_round: number;
          status: TaskStatus;
          title: string;
          updated_at: string;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          drive_url?: string | null;
          task_type_id?: string | null;
          due_date?: string | null;
          id?: string;
          position?: number;
          priority?: TaskPriority;
          project_id: string;
          repeat?: TaskRepeat | null;
          repeat_on?: string | null;
          review_phase?: number;
          review_round?: number;
          status?: TaskStatus;
          title: string;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          drive_url?: string | null;
          task_type_id?: string | null;
          due_date?: string | null;
          id?: string;
          position?: number;
          priority?: TaskPriority;
          project_id?: string;
          repeat?: TaskRepeat | null;
          repeat_on?: string | null;
          review_phase?: number;
          review_round?: number;
          status?: TaskStatus;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          Rel<"created_by", "profiles", "id">,
          Rel<"project_id", "projects", "id">,
          Rel<"review_phase", "review_phases", "phase">,
          Rel<"task_type_id", "task_types", "id">,
        ];
      };
      team_members: {
        Row: {
          is_leader: boolean;
          profile_id: string;
          team_id: string;
        };
        Insert: {
          is_leader?: boolean;
          profile_id: string;
          team_id: string;
        };
        Update: {
          is_leader?: boolean;
          profile_id?: string;
          team_id?: string;
        };
        Relationships: [
          Rel<"profile_id", "profiles", "id">,
          Rel<"team_id", "teams", "id">,
        ];
      };
      teams: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      save_push_subscription: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
        Returns: undefined;
      };
      remove_push_subscription: {
        Args: { p_endpoint: string };
        Returns: undefined;
      };
      claim_device: {
        Args: { p_key: string; p_label: string };
        Returns: boolean;
      };
      add_office_network: {
        Args: never;
        Returns: { network: string; added_at: string }[];
      };
      set_temp_password: {
        Args: { p_profile: string; p_password: string };
        Returns: undefined;
      };
      team_numbers: {
        Args: never;
        Returns: {
          team_id: string;
          team_name: string;
          open: number;
          overdue: number;
          done_month: number;
        }[];
      };
      team_work: {
        Args: never;
        Returns: {
          profile_id: string;
          team_id: string;
          is_leader: boolean;
          present_today: boolean;
          open_tasks: unknown;
          delivered_30: number;
          on_time_30: number;
          dated_30: number;
        }[];
      };
      score_board: {
        Args: never;
        Returns: {
          profile_id: string;
          full_name: string;
          role: AppRole;
          total: number;
          peak: number;
          rank_ar: string | null;
          rank_en: string | null;
          rank_min: number | null;
          next_ar: string | null;
          next_en: string | null;
          next_min: number | null;
        }[];
      };
      score_by_month: {
        Args: { p_profile: string };
        Returns: { month: string; points: number }[];
      };
      create_account: {
        Args: {
          p_email: string;
          p_password: string;
          p_full_name: string;
          p_role: AppRole;
        };
        Returns: string;
      };
      change_my_email: { Args: { p_email: string }; Returns: undefined };
      change_my_password: {
        Args: { p_old: string; p_new: string };
        Returns: undefined;
      };
      my_account_limits: {
        Args: never;
        Returns: { email_next: string | null; password_next: string | null }[];
      };
      dashboard_tasks_at: {
        Args: { at: string; day: string };
        Returns: {
          status: Partial<Record<TaskStatus, number>>;
          overdue: number;
          workload: { id: string; name: string; n: number }[];
        };
      };
    };
    Enums: {
      app_role: AppRole;
      asset_kind: AssetKind;
      attendance_status: AttendanceStatus;
      deliverable_status: DeliverableStatus;
      project_status: ProjectStatus;
      request_kind: RequestKind;
      request_status: RequestStatus;
      review_decision: ReviewDecision;
      task_priority: TaskPriority;
      task_repeat: TaskRepeat;
      task_status: TaskStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

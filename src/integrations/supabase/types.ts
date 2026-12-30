export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      api_credentials: {
        Row: {
          api_provider_id: string
          created_at: string | null
          credential_name: string
          credential_value: string
          id: string
          is_encrypted: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          api_provider_id: string
          created_at?: string | null
          credential_name: string
          credential_value: string
          id?: string
          is_encrypted?: boolean | null
          updated_at?: string | null
        }
        Update: {
          api_provider_id?: string
          created_at?: string | null
          credential_name?: string
          credential_value?: string
          id?: string
          is_encrypted?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_credentials_api_provider_id_fkey"
            columns: ["api_provider_id"]
            isOneToOne: false
            referencedRelation: "api_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      api_providers: {
        Row: {
          auth_header_name: string | null
          auth_header_prefix: string | null
          auth_type: string | null
          base_url: string
          category: string
          created_at: string | null
          display_name: string
          endpoint_path: string
          execution_order: number | null
          file_field_name: string | null
          http_method: string | null
          id: string
          is_enabled: boolean | null
          is_mandatory: boolean | null
          provider_name: string
          request_body_template: Json | null
          request_headers: Json | null
          request_mode: string
          response_data_mapping: Json | null
          response_message_path: string | null
          response_success_path: string | null
          response_success_value: string | null
          retry_count: number | null
          retry_delay_ms: number | null
          schedule_enabled: boolean | null
          schedule_frequency_days: number | null
          tenant_id: string | null
          timeout_seconds: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auth_header_name?: string | null
          auth_header_prefix?: string | null
          auth_type?: string | null
          base_url: string
          category?: string
          created_at?: string | null
          display_name: string
          endpoint_path: string
          execution_order?: number | null
          file_field_name?: string | null
          http_method?: string | null
          id?: string
          is_enabled?: boolean | null
          is_mandatory?: boolean | null
          provider_name: string
          request_body_template?: Json | null
          request_headers?: Json | null
          request_mode?: string
          response_data_mapping?: Json | null
          response_message_path?: string | null
          response_success_path?: string | null
          response_success_value?: string | null
          retry_count?: number | null
          retry_delay_ms?: number | null
          schedule_enabled?: boolean | null
          schedule_frequency_days?: number | null
          tenant_id?: string | null
          timeout_seconds?: number | null
          updated_at?: string | null
        }
        Update: {
          auth_header_name?: string | null
          auth_header_prefix?: string | null
          auth_type?: string | null
          base_url?: string
          category?: string
          created_at?: string | null
          display_name?: string
          endpoint_path?: string
          execution_order?: number | null
          file_field_name?: string | null
          http_method?: string | null
          id?: string
          is_enabled?: boolean | null
          is_mandatory?: boolean | null
          provider_name?: string
          request_body_template?: Json | null
          request_headers?: Json | null
          request_mode?: string
          response_data_mapping?: Json | null
          response_message_path?: string | null
          response_success_path?: string | null
          response_success_value?: string | null
          retry_count?: number | null
          retry_delay_ms?: number | null
          schedule_enabled?: boolean | null
          schedule_frequency_days?: number | null
          tenant_id?: string | null
          timeout_seconds?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_providers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_matrix_approvers: {
        Row: {
          added_at: string
          added_by: string | null
          approver_email: string | null
          approver_name: string | null
          id: string
          level_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          approver_email?: string | null
          approver_name?: string | null
          id?: string
          level_id: string
          user_id?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string | null
          approver_email?: string | null
          approver_name?: string | null
          id?: string
          level_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_matrix_approvers_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "approval_matrix_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_matrix_levels: {
        Row: {
          approval_mode: string
          created_at: string
          designation: string | null
          id: string
          is_active: boolean
          level_name: string
          level_number: number
          requires_msme: boolean
          stage: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_mode?: string
          created_at?: string
          designation?: string | null
          id?: string
          is_active?: boolean
          level_name: string
          level_number: number
          requires_msme?: boolean
          stage?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          approval_mode?: string
          created_at?: string
          designation?: string | null
          id?: string
          is_active?: boolean
          level_name?: string
          level_number?: number
          requires_msme?: boolean
          stage?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_matrix_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflow_steps: {
        Row: {
          auto_approve_after_days: number | null
          can_reject: boolean | null
          can_request_info: boolean | null
          created_at: string | null
          id: string
          is_mandatory: boolean | null
          notify_on_complete: boolean | null
          notify_on_pending: boolean | null
          required_role: Database["public"]["Enums"]["app_role"]
          step_name: string
          step_order: number
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          auto_approve_after_days?: number | null
          can_reject?: boolean | null
          can_request_info?: boolean | null
          created_at?: string | null
          id?: string
          is_mandatory?: boolean | null
          notify_on_complete?: boolean | null
          notify_on_pending?: boolean | null
          required_role: Database["public"]["Enums"]["app_role"]
          step_name: string
          step_order: number
          workflow_id: string
        }
        Update: {
          auto_approve_after_days?: number | null
          can_reject?: boolean | null
          can_request_info?: boolean | null
          created_at?: string | null
          id?: string
          is_mandatory?: boolean | null
          notify_on_complete?: boolean | null
          notify_on_pending?: boolean | null
          required_role?: Database["public"]["Enums"]["app_role"]
          step_name?: string
          step_order?: number
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflow_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflows: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          tenant_id: string
          updated_at: string | null
          workflow_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          tenant_id: string
          updated_at?: string | null
          workflow_name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          tenant_id?: string
          updated_at?: string | null
          workflow_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflows_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string | null
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
          vendor_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_approval_flows: {
        Row: {
          buyer_user_id: string
          ceo_office_user_id: string | null
          created_at: string
          created_by: string | null
          finance_1_user_id: string | null
          finance_2_user_id: string | null
          id: string
          scm_head_user_id: string | null
          scm_manager_user_id: string | null
          skip_ceo_office: boolean
          skip_finance_1: boolean
          skip_finance_2: boolean
          skip_scm_head: boolean
          skip_scm_manager: boolean
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_user_id: string
          ceo_office_user_id?: string | null
          created_at?: string
          created_by?: string | null
          finance_1_user_id?: string | null
          finance_2_user_id?: string | null
          id?: string
          scm_head_user_id?: string | null
          scm_manager_user_id?: string | null
          skip_ceo_office?: boolean
          skip_finance_1?: boolean
          skip_finance_2?: boolean
          skip_scm_head?: boolean
          skip_scm_manager?: boolean
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          buyer_user_id?: string
          ceo_office_user_id?: string | null
          created_at?: string
          created_by?: string | null
          finance_1_user_id?: string | null
          finance_2_user_id?: string | null
          id?: string
          scm_head_user_id?: string | null
          scm_manager_user_id?: string | null
          skip_ceo_office?: boolean
          skip_finance_1?: boolean
          skip_finance_2?: boolean
          skip_scm_head?: boolean
          skip_scm_manager?: boolean
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyer_approval_flows_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      buyer_scm_mappings: {
        Row: {
          buyer_user_id: string
          created_at: string
          created_by: string | null
          id: string
          include_scm_stages: boolean
          scm_manager_user_id: string
          skip_buyer_stage: boolean
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_user_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          include_scm_stages?: boolean
          scm_manager_user_id: string
          skip_buyer_stage?: boolean
          tenant_id: string
        }
        Update: {
          buyer_user_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          include_scm_stages?: boolean
          scm_manager_user_id?: string
          skip_buyer_stage?: boolean
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buyer_scm_mappings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_role_screen_permissions: {
        Row: {
          can_access: boolean
          created_at: string
          custom_role_id: string
          id: string
          screen_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_access?: boolean
          created_at?: string
          custom_role_id: string
          id?: string
          screen_key: string
          updated_at?: string
        }
        Update: {
          can_access?: boolean
          created_at?: string
          custom_role_id?: string
          id?: string
          screen_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_role_screen_permissions_custom_role_id_fkey"
            columns: ["custom_role_id"]
            isOneToOne: false
            referencedRelation: "custom_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_roles: {
        Row: {
          created_at: string
          created_by: string | null
          data_scope: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data_scope?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_scope?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      existing_vendor_approval_progress: {
        Row: {
          acted_at: string | null
          acted_by: string | null
          assigned_to: string | null
          comments: string | null
          created_at: string
          id: string
          level_number: number
          revalidation_id: string
          stage: string
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          acted_at?: string | null
          acted_by?: string | null
          assigned_to?: string | null
          comments?: string | null
          created_at?: string
          id?: string
          level_number: number
          revalidation_id: string
          stage: string
          started_at?: string | null
          status?: string
        }
        Update: {
          acted_at?: string | null
          acted_by?: string | null
          assigned_to?: string | null
          comments?: string | null
          created_at?: string
          id?: string
          level_number?: number
          revalidation_id?: string
          stage?: string
          started_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "existing_vendor_approval_progress_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_revalidations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "existing_vendor_approval_progress_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_review_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      existing_vendor_documents: {
        Row: {
          document_type: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          is_current: boolean
          mime_type: string | null
          revalidation_id: string
          uploaded_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          document_type: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          is_current?: boolean
          mime_type?: string | null
          revalidation_id: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          document_type?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          is_current?: boolean
          mime_type?: string | null
          revalidation_id?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "existing_vendor_documents_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_revalidations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "existing_vendor_documents_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_review_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      existing_vendor_revalidation_events: {
        Row: {
          acted_by: string | null
          action: string
          comments: string | null
          created_at: string
          details: NonNullable<Json>
          from_status: string | null
          id: string
          revalidation_id: string
          stage: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          acted_by?: string | null
          action: string
          comments?: string | null
          created_at?: string
          details?: NonNullable<Json>
          from_status?: string | null
          id?: string
          revalidation_id: string
          stage?: string | null
          to_status?: string | null
        }
        Update: {
          acted_by?: string | null
          action?: string
          comments?: string | null
          created_at?: string
          details?: NonNullable<Json>
          from_status?: string | null
          id?: string
          revalidation_id?: string
          stage?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "existing_vendor_revalidation_events_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_revalidations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "existing_vendor_revalidation_events_revalidation_id_fkey"
            columns: ["revalidation_id"]
            isOneToOne: false
            referencedRelation: "existing_vendor_review_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      existing_vendor_revalidations: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          acknowledged_snapshot: string | null
          acknowledgement_remark: string | null
          approval_mode: string
          bp_number: string | null
          buyer_user_id: string | null
          clarification_comments: string | null
          clarification_fields: string[]
          company_code: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          current_sap_snapshot: NonNullable<Json>
          current_stage: string | null
          dms_synced_at: string | null
          existing_vendor_code: string | null
          existing_vendor_name: string | null
          existing_vendor_ref_number: string | null
          field_acknowledgements: NonNullable<Json>
          id: string
          invitation_id: string
          kyc_api_results: NonNullable<Json>
          reconciled_at: string | null
          reconciliation_decisions: NonNullable<Json>
          reference_number: string | null
          reviewed_by: string | null
          sap_master_snapshot: NonNullable<Json>
          sap_vendor_code: string
          status: string
          submit_comments: string | null
          submit_ref_locked_at: string | null
          submitted_at: string | null
          synced_to_sap_at: string | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
          vendor_name: string | null
          vendor_submitted_data: NonNullable<Json>
          vendor_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_snapshot?: string | null
          acknowledgement_remark?: string | null
          approval_mode: string
          bp_number?: string | null
          buyer_user_id?: string | null
          clarification_comments?: string | null
          clarification_fields?: string[]
          company_code?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_sap_snapshot?: NonNullable<Json>
          current_stage?: string | null
          dms_synced_at?: string | null
          existing_vendor_code?: string | null
          existing_vendor_name?: string | null
          existing_vendor_ref_number?: string | null
          field_acknowledgements?: NonNullable<Json>
          id?: string
          invitation_id: string
          kyc_api_results?: NonNullable<Json>
          reconciled_at?: string | null
          reconciliation_decisions?: NonNullable<Json>
          reference_number?: string | null
          reviewed_by?: string | null
          sap_master_snapshot?: NonNullable<Json>
          sap_vendor_code: string
          status?: string
          submit_comments?: string | null
          submit_ref_locked_at?: string | null
          submitted_at?: string | null
          synced_to_sap_at?: string | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          vendor_name?: string | null
          vendor_submitted_data?: NonNullable<Json>
          vendor_user_id?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_snapshot?: string | null
          acknowledgement_remark?: string | null
          approval_mode?: string
          bp_number?: string | null
          buyer_user_id?: string | null
          clarification_comments?: string | null
          clarification_fields?: string[]
          company_code?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_sap_snapshot?: NonNullable<Json>
          current_stage?: string | null
          dms_synced_at?: string | null
          existing_vendor_code?: string | null
          existing_vendor_name?: string | null
          existing_vendor_ref_number?: string | null
          field_acknowledgements?: NonNullable<Json>
          id?: string
          invitation_id?: string
          kyc_api_results?: NonNullable<Json>
          reconciled_at?: string | null
          reconciliation_decisions?: NonNullable<Json>
          reference_number?: string | null
          reviewed_by?: string | null
          sap_master_snapshot?: NonNullable<Json>
          sap_vendor_code?: string
          status?: string
          submit_comments?: string | null
          submit_ref_locked_at?: string | null
          submitted_at?: string | null
          synced_to_sap_at?: string | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          vendor_name?: string | null
          vendor_submitted_data?: NonNullable<Json>
          vendor_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "existing_vendor_revalidations_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "vendor_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "existing_vendor_revalidations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      form_field_configs: {
        Row: {
          created_at: string | null
          default_value: string | null
          display_label: string
          display_order: number | null
          field_name: string
          field_type: string | null
          help_text: string | null
          id: string
          is_editable: boolean | null
          is_mandatory: boolean | null
          is_visible: boolean | null
          options: Json | null
          placeholder: string | null
          step_name: string
          tenant_id: string | null
          updated_at: string | null
          validation_message: string | null
          validation_regex: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          default_value?: string | null
          display_label: string
          display_order?: number | null
          field_name: string
          field_type?: string | null
          help_text?: string | null
          id?: string
          is_editable?: boolean | null
          is_mandatory?: boolean | null
          is_visible?: boolean | null
          options?: Json | null
          placeholder?: string | null
          step_name: string
          tenant_id?: string | null
          updated_at?: string | null
          validation_message?: string | null
          validation_regex?: string | null
        }
        Update: {
          created_at?: string | null
          default_value?: string | null
          display_label?: string
          display_order?: number | null
          field_name?: string
          field_type?: string | null
          help_text?: string | null
          id?: string
          is_editable?: boolean | null
          is_mandatory?: boolean | null
          is_visible?: boolean | null
          options?: Json | null
          placeholder?: string | null
          step_name?: string
          tenant_id?: string | null
          updated_at?: string | null
          validation_message?: string | null
          validation_regex?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_field_configs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      form_step_configs: {
        Row: {
          created_at: string
          id: string
          is_built_in: boolean
          is_visible: boolean
          step_description: string | null
          step_key: string
          step_label: string
          step_order: number
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_built_in?: boolean
          is_visible?: boolean
          step_description?: string | null
          step_key: string
          step_label: string
          step_order?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_built_in?: boolean
          is_visible?: boolean
          step_description?: string | null
          step_key?: string
          step_label?: string
          step_order?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_step_configs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invitation_email_events: {
        Row: {
          created_at: string
          email_id: string | null
          event_data: Json | null
          event_type: string
          id: string
          invitation_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_id?: string | null
          event_data?: Json | null
          event_type: string
          id?: string
          invitation_id?: string | null
        }
        Update: {
          created_at?: string
          email_id?: string | null
          event_data?: Json | null
          event_type?: string
          id?: string
          invitation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitation_email_events_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "vendor_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempt_status: string
          attempted_at: string
          email: string
          id: string
          ip: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_status: string
          attempted_at?: string
          email: string
          id?: string
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          attempt_status?: string
          attempted_at?: string
          email?: string
          id?: string
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      ocr_extractions: {
        Row: {
          confidence: number | null
          created_at: string
          document_type: string
          extracted_data: NonNullable<Json>
          id: string
          raw_text: string | null
          user_id: string | null
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          document_type: string
          extracted_data?: NonNullable<Json>
          id?: string
          raw_text?: string | null
          user_id?: string | null
          vendor_id?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          document_type?: string
          extracted_data?: NonNullable<Json>
          id?: string
          raw_text?: string | null
          user_id?: string | null
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ocr_extractions_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_config: {
        Row: {
          config_key: string
          config_value: NonNullable<Json>
          description: string | null
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          config_key: string
          config_value: NonNullable<Json>
          description?: string | null
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config_key?: string
          config_value?: NonNullable<Json>
          description?: string | null
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_login_attempt_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          last_login_attempt_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          last_login_attempt_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      role_screen_permissions: {
        Row: {
          can_access: boolean
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          screen_key: string
          tenant_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          can_access?: boolean
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          screen_key: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          can_access?: boolean
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          screen_key?: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "role_screen_permissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sap_api_configs: {
        Row: {
          api_type: string
          auth_type: string
          auto_sync_enabled: boolean
          base_url: string
          connection_mode: string
          create_endpoint: string | null
          created_at: string
          created_by: string | null
          deployment_mode: string
          description: string | null
          endpoint_path: string
          http_method: string
          id: string
          is_active: boolean
          key_field: string | null
          last_synced_at: string | null
          list_endpoint: string | null
          middleware_port: number | null
          middleware_url: string | null
          name: string
          next_sync_at: string | null
          proxy_secret: string | null
          sap_client: string | null
          schedule_cron: string | null
          timeout_ms: number
          update_endpoint: string | null
          update_method: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_type?: string
          auth_type?: string
          auto_sync_enabled?: boolean
          base_url?: string
          connection_mode?: string
          create_endpoint?: string | null
          created_at?: string
          created_by?: string | null
          deployment_mode?: string
          description?: string | null
          endpoint_path?: string
          http_method?: string
          id?: string
          is_active?: boolean
          key_field?: string | null
          last_synced_at?: string | null
          list_endpoint?: string | null
          middleware_port?: number | null
          middleware_url?: string | null
          name: string
          next_sync_at?: string | null
          proxy_secret?: string | null
          sap_client?: string | null
          schedule_cron?: string | null
          timeout_ms?: number
          update_endpoint?: string | null
          update_method?: string | null
          updated_at?: string
        }
        Update: {
          api_type?: string
          auth_type?: string
          auto_sync_enabled?: boolean
          base_url?: string
          connection_mode?: string
          create_endpoint?: string | null
          created_at?: string
          created_by?: string | null
          deployment_mode?: string
          description?: string | null
          endpoint_path?: string
          http_method?: string
          id?: string
          is_active?: boolean
          key_field?: string | null
          last_synced_at?: string | null
          list_endpoint?: string | null
          middleware_port?: number | null
          middleware_url?: string | null
          name?: string
          next_sync_at?: string | null
          proxy_secret?: string | null
          sap_client?: string | null
          schedule_cron?: string | null
          timeout_ms?: number
          update_endpoint?: string | null
          update_method?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sap_api_credentials: {
        Row: {
          config_id: string
          created_at: string
          extra_headers: NonNullable<Json>
          id: string
          password_encrypted: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          config_id: string
          created_at?: string
          extra_headers?: NonNullable<Json>
          id?: string
          password_encrypted?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          config_id?: string
          created_at?: string
          extra_headers?: NonNullable<Json>
          id?: string
          password_encrypted?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sap_api_credentials_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: true
            referencedRelation: "sap_api_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      sap_api_request_fields: {
        Row: {
          config_id: string
          created_at: string
          default_value: string | null
          field_name: string
          id: string
          order_index: number
          required: boolean
          source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config_id: string
          created_at?: string
          default_value?: string | null
          field_name: string
          id?: string
          order_index?: number
          required?: boolean
          source?: string | null
          updated_at?: string
        }
        Update: {
          config_id?: string
          created_at?: string
          default_value?: string | null
          field_name?: string
          id?: string
          order_index?: number
          required?: boolean
          source?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sap_api_request_fields_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "sap_api_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      sap_api_response_fields: {
        Row: {
          config_id: string
          created_at: string
          field_name: string
          id: string
          order_index: number
          target_column: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config_id: string
          created_at?: string
          field_name: string
          id?: string
          order_index?: number
          target_column?: string | null
          updated_at?: string
        }
        Update: {
          config_id?: string
          created_at?: string
          field_name?: string
          id?: string
          order_index?: number
          target_column?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sap_api_response_fields_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "sap_api_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      sap_default_fields: {
        Row: {
          akont: string
          bukrs: string
          cdi: string
          created_at: string
          fdgrv: string
          kalsk: string
          lebre: string
          partn_cat: string
          partn_grp: string
          taxtype: string
          tenant_id: string
          title: string
          updated_at: string
          ven_class: string
          vkorg: string
          waers: string
          webre: string
          zuawa: string
        }
        ComputedFields: never
        Insert: {
          akont?: string
          bukrs?: string
          cdi?: string
          created_at?: string
          fdgrv?: string
          kalsk?: string
          lebre?: string
          partn_cat?: string
          partn_grp?: string
          taxtype?: string
          tenant_id: string
          title?: string
          updated_at?: string
          ven_class?: string
          vkorg?: string
          waers?: string
          webre?: string
          zuawa?: string
        }
        Update: {
          akont?: string
          bukrs?: string
          cdi?: string
          created_at?: string
          fdgrv?: string
          kalsk?: string
          lebre?: string
          partn_cat?: string
          partn_grp?: string
          taxtype?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          ven_class?: string
          vkorg?: string
          waers?: string
          webre?: string
          zuawa?: string
        }
        Relationships: []
      }
      sap_master_data: {
        Row: {
          code: string
          created_at: string
          description: string | null
          extra: Json | null
          id: string
          last_synced_at: string | null
          master_type: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          extra?: Json | null
          id?: string
          last_synced_at?: string | null
          master_type: string
          source?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          extra?: Json | null
          id?: string
          last_synced_at?: string | null
          master_type?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      sap_payload_templates: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          template: NonNullable<Json>
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          template: NonNullable<Json>
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          template?: NonNullable<Json>
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sap_vendor_master_cache: {
        Row: {
          bp_number: string | null
          company_code: string | null
          created_at: string
          email: string | null
          gstin: string | null
          id: string
          last_synced_at: string | null
          master_data: NonNullable<Json>
          pan: string | null
          sap_vendor_code: string
          source: string
          tenant_id: string
          updated_at: string
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          bp_number?: string | null
          company_code?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          last_synced_at?: string | null
          master_data?: NonNullable<Json>
          pan?: string | null
          sap_vendor_code: string
          source?: string
          tenant_id: string
          updated_at?: string
          vendor_name?: string | null
        }
        Update: {
          bp_number?: string | null
          company_code?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          last_synced_at?: string | null
          master_data?: NonNullable<Json>
          pan?: string | null
          sap_vendor_code?: string
          source?: string
          tenant_id?: string
          updated_at?: string
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sap_vendor_master_cache_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_validations: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          last_run_at: string | null
          last_status: string | null
          next_run_at: string
          validation_type: string
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          last_status?: string | null
          next_run_at: string
          validation_type: string
          vendor_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          last_status?: string | null
          next_run_at?: string
          validation_type?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_validations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      smtp_email_configs: {
        Row: {
          app_password: string
          created_at: string
          created_by: string | null
          encryption: string
          from_name: string | null
          id: string
          is_active: boolean
          reply_to: string | null
          smtp_host: string
          smtp_port: number
          smtp_username: string
          updated_at: string
          user_email: string
        }
        ComputedFields: never
        Insert: {
          app_password: string
          created_at?: string
          created_by?: string | null
          encryption?: string
          from_name?: string | null
          id?: string
          is_active?: boolean
          reply_to?: string | null
          smtp_host: string
          smtp_port?: number
          smtp_username: string
          updated_at?: string
          user_email: string
        }
        Update: {
          app_password?: string
          created_at?: string
          created_by?: string | null
          encryption?: string
          from_name?: string | null
          id?: string
          is_active?: boolean
          reply_to?: string | null
          smtp_host?: string
          smtp_port?: number
          smtp_username?: string
          updated_at?: string
          user_email?: string
        }
        Relationships: []
      }
      tenant_branding: {
        Row: {
          accent_color: string | null
          company_name: string | null
          created_at: string | null
          footer_text: string | null
          help_email: string | null
          help_phone: string | null
          id: string
          logo_url: string | null
          primary_color: string | null
          privacy_url: string | null
          secondary_color: string | null
          tagline: string | null
          tenant_id: string
          terms_url: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          company_name?: string | null
          created_at?: string | null
          footer_text?: string | null
          help_email?: string | null
          help_phone?: string | null
          id?: string
          logo_url?: string | null
          primary_color?: string | null
          privacy_url?: string | null
          secondary_color?: string | null
          tagline?: string | null
          tenant_id: string
          terms_url?: string | null
          updated_at?: string | null
        }
        Update: {
          accent_color?: string | null
          company_name?: string | null
          created_at?: string | null
          footer_text?: string | null
          help_email?: string | null
          help_phone?: string | null
          id?: string
          logo_url?: string | null
          primary_color?: string | null
          privacy_url?: string | null
          secondary_color?: string | null
          tagline?: string | null
          tenant_id?: string
          terms_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_branding_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          code: string
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      user_custom_roles: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          custom_role_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          custom_role_id: string
          id?: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          custom_role_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_custom_roles_custom_role_id_fkey"
            columns: ["custom_role_id"]
            isOneToOne: false
            referencedRelation: "custom_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_tenants: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tenants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      validation_api_logs: {
        Row: {
          api_provider: string | null
          created_at: string
          error_message: string | null
          execution_time_ms: number | null
          id: string
          is_success: boolean
          request_payload: Json | null
          response_payload: Json | null
          response_status: number | null
          validation_type: string
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          api_provider?: string | null
          created_at?: string
          error_message?: string | null
          execution_time_ms?: number | null
          id?: string
          is_success?: boolean
          request_payload?: Json | null
          response_payload?: Json | null
          response_status?: number | null
          validation_type: string
          vendor_id?: string | null
        }
        Update: {
          api_provider?: string | null
          created_at?: string
          error_message?: string | null
          execution_time_ms?: number | null
          id?: string
          is_success?: boolean
          request_payload?: Json | null
          response_payload?: Json | null
          response_status?: number | null
          validation_type?: string
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "validation_api_logs_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      validation_configs: {
        Row: {
          api_endpoint: string | null
          api_provider: string | null
          created_at: string
          description: string | null
          display_name: string
          execution_stage: string
          id: string
          is_enabled: boolean
          is_mandatory: boolean
          matching_threshold: number | null
          priority_order: number | null
          retry_count: number | null
          schedule_frequency_days: number | null
          timeout_seconds: number | null
          updated_at: string
          validation_type: string
        }
        ComputedFields: never
        Insert: {
          api_endpoint?: string | null
          api_provider?: string | null
          created_at?: string
          description?: string | null
          display_name: string
          execution_stage?: string
          id?: string
          is_enabled?: boolean
          is_mandatory?: boolean
          matching_threshold?: number | null
          priority_order?: number | null
          retry_count?: number | null
          schedule_frequency_days?: number | null
          timeout_seconds?: number | null
          updated_at?: string
          validation_type: string
        }
        Update: {
          api_endpoint?: string | null
          api_provider?: string | null
          created_at?: string
          description?: string | null
          display_name?: string
          execution_stage?: string
          id?: string
          is_enabled?: boolean
          is_mandatory?: boolean
          matching_threshold?: number | null
          priority_order?: number | null
          retry_count?: number | null
          schedule_frequency_days?: number | null
          timeout_seconds?: number | null
          updated_at?: string
          validation_type?: string
        }
        Relationships: []
      }
      vendor_approval_history: {
        Row: {
          acted_at: string
          acted_by: string | null
          action: string
          comments: string | null
          created_at: string
          from_stage: string | null
          id: string
          level_number: number | null
          stage: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          acted_at?: string
          acted_by?: string | null
          action: string
          comments?: string | null
          created_at?: string
          from_stage?: string | null
          id?: string
          level_number?: number | null
          stage: string
          vendor_id: string
        }
        Update: {
          acted_at?: string
          acted_by?: string | null
          action?: string
          comments?: string | null
          created_at?: string
          from_stage?: string | null
          id?: string
          level_number?: number | null
          stage?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_approval_history_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_approval_progress: {
        Row: {
          acted_at: string | null
          acted_by: string | null
          comments: string | null
          completed_at: string | null
          created_at: string
          id: string
          level_id: string | null
          level_number: number
          rejection_at: string | null
          rejection_comments: string | null
          rejection_from_stage: string | null
          rejection_from_user: string | null
          stage: string | null
          started_at: string | null
          status: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          acted_at?: string | null
          acted_by?: string | null
          comments?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          level_id?: string | null
          level_number: number
          rejection_at?: string | null
          rejection_comments?: string | null
          rejection_from_stage?: string | null
          rejection_from_user?: string | null
          stage?: string | null
          started_at?: string | null
          status?: string
          vendor_id: string
        }
        Update: {
          acted_at?: string | null
          acted_by?: string | null
          comments?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          level_id?: string | null
          level_number?: number
          rejection_at?: string | null
          rejection_comments?: string | null
          rejection_from_stage?: string | null
          rejection_from_user?: string | null
          stage?: string | null
          started_at?: string | null
          status?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_approval_progress_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "approval_matrix_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_approval_progress_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_documents: {
        Row: {
          document_type: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          uploaded_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          document_type: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          uploaded_at?: string
          vendor_id: string
        }
        Update: {
          document_type?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          uploaded_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_documents_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_feedback: {
        Row: {
          comments: string | null
          created_at: string
          ease_of_use_rating: number | null
          id: string
          overall_rating: number
          support_rating: number | null
          user_id: string | null
          vendor_id: string | null
          would_recommend: boolean | null
        }
        ComputedFields: never
        Insert: {
          comments?: string | null
          created_at?: string
          ease_of_use_rating?: number | null
          id?: string
          overall_rating: number
          support_rating?: number | null
          user_id?: string | null
          vendor_id?: string | null
          would_recommend?: boolean | null
        }
        Update: {
          comments?: string | null
          created_at?: string
          ease_of_use_rating?: number | null
          id?: string
          overall_rating?: number
          support_rating?: number | null
          user_id?: string | null
          vendor_id?: string | null
          would_recommend?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_feedback_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_invitations: {
        Row: {
          access_count: number | null
          created_at: string
          created_by: string | null
          created_on_behalf: boolean
          email: string
          email_clicked_at: string | null
          email_opened_at: string | null
          email_sent_at: string | null
          expires_at: string
          id: string
          last_signin_sent_at: string | null
          onboarding_type: string
          original_created_by: string | null
          phone_number: string | null
          resend_email_id: string | null
          revalidation_approval_mode: string | null
          sap_vendor_code: string | null
          signin_sent_count: number
          tenant_id: string | null
          token: string
          used_at: string | null
          user_id: string | null
          vendor_id: string | null
          vendor_name: string | null
        }
        ComputedFields: never
        Insert: {
          access_count?: number | null
          created_at?: string
          created_by?: string | null
          created_on_behalf?: boolean
          email: string
          email_clicked_at?: string | null
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at: string
          id?: string
          last_signin_sent_at?: string | null
          onboarding_type?: string
          original_created_by?: string | null
          phone_number?: string | null
          resend_email_id?: string | null
          revalidation_approval_mode?: string | null
          sap_vendor_code?: string | null
          signin_sent_count?: number
          tenant_id?: string | null
          token: string
          used_at?: string | null
          user_id?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Update: {
          access_count?: number | null
          created_at?: string
          created_by?: string | null
          created_on_behalf?: boolean
          email?: string
          email_clicked_at?: string | null
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string
          id?: string
          last_signin_sent_at?: string | null
          onboarding_type?: string
          original_created_by?: string | null
          phone_number?: string | null
          resend_email_id?: string | null
          revalidation_approval_mode?: string | null
          sap_vendor_code?: string | null
          signin_sent_count?: number
          tenant_id?: string | null
          token?: string
          used_at?: string | null
          user_id?: string | null
          vendor_id?: string | null
          vendor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendor_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_reference_counters: {
        Row: {
          date: string
          last_seq: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          date: string
          last_seq?: number
          updated_at?: string
        }
        Update: {
          date?: string
          last_seq?: number
          updated_at?: string
        }
        Relationships: []
      }
      vendor_validations: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          message: string | null
          status: Database["public"]["Enums"]["validation_status"]
          validated_at: string
          validation_type: Database["public"]["Enums"]["validation_type"]
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          message?: string | null
          status?: Database["public"]["Enums"]["validation_status"]
          validated_at?: string
          validation_type: Database["public"]["Enums"]["validation_type"]
          vendor_id: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          message?: string | null
          status?: Database["public"]["Enums"]["validation_status"]
          validated_at?: string
          validation_type?: Database["public"]["Enums"]["validation_type"]
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_validations_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          account_holder_name: string | null
          account_holder_name_2: string | null
          account_number: string | null
          account_number_2: string | null
          account_type: string | null
          account_type_2: string | null
          authorized_distributor_address: string | null
          authorized_distributor_name: string | null
          bank_address: string | null
          bank_address_2: string | null
          bank_branch_name: string | null
          bank_name: string | null
          bank_name_2: string | null
          bank_verification_status: string | null
          branch_address: string | null
          branch_address_line2: string | null
          branch_address_line3: string | null
          branch_address_line4: string | null
          branch_city: string | null
          branch_contact_designation: string | null
          branch_contact_email: string | null
          branch_contact_fax: string | null
          branch_contact_name: string | null
          branch_contact_phone: string | null
          branch_country: string | null
          branch_email: string | null
          branch_name: string | null
          branch_name_2: string | null
          branch_pincode: string | null
          branch_state: string | null
          branch_website: string | null
          certifications: Json | null
          communication_address: string | null
          communication_city: string | null
          communication_pincode: string | null
          communication_state: string | null
          created_at: string
          credit_period_expected: number | null
          custom_field_values: NonNullable<Json>
          customer_service_designation: string | null
          customer_service_email: string | null
          customer_service_name: string | null
          customer_service_phone: string | null
          dg_capacity: string | null
          dms_synced_at: string | null
          enlistments: Json | null
          entity_type: string | null
          environmental_issues: string | null
          equipment_availability: string | null
          esi_number: string | null
          finance_comments: string | null
          finance_reviewed_at: string | null
          finance_reviewed_by: string | null
          firm_registration_no: string | null
          gst_additional_places: Json | null
          gst_business_nature: string[] | null
          gst_constitution_of_business: string | null
          gst_declaration_reason: string | null
          gst_jurisdiction_centre: string | null
          gst_jurisdiction_state: string | null
          gst_principal_place_of_business: string | null
          gst_registration_date: string | null
          gst_status: string | null
          gst_taxpayer_type: string | null
          gst_verification_status: string | null
          gstin: string | null
          health_issues: string | null
          id: string
          identification_source: string | null
          identification_sources: string[]
          iec_no: string | null
          ifsc_code: string | null
          ifsc_code_2: string | null
          industry_type: string | null
          inspection_testing: string | null
          international_data: Json | null
          invitation_id: string | null
          is_gst_registered: boolean | null
          is_msme_registered: boolean | null
          labour_permit_no: string | null
          last_rejected_at: string | null
          last_rejected_by: string | null
          last_rejection_comments: string | null
          last_rejection_stage: string | null
          lead_time_required: string | null
          legal_name: string | null
          machinery_availability: string | null
          major_customer1: string | null
          major_customer2: string | null
          major_customer3: string | null
          manpower: string | null
          manufacturing_address: string | null
          manufacturing_address_line2: string | null
          manufacturing_address_line3: string | null
          manufacturing_address_line4: string | null
          manufacturing_city: string | null
          manufacturing_email: string | null
          manufacturing_fax: string | null
          manufacturing_phone: string | null
          manufacturing_pincode: string | null
          manufacturing_state: string | null
          material_group_vendor: string | null
          material_group_vendors: string[]
          memberships: Json | null
          micr_2: string | null
          micr_code: string | null
          msme_category: string | null
          msme_classification_year: string | null
          msme_enterprise_name: string | null
          msme_major_activity: string | null
          msme_number: string | null
          msme_verification_status: string | null
          name_match_verification_status: string | null
          nearest_airport: string | null
          nearest_bus_station: string | null
          nearest_port: string | null
          nearest_railway: string | null
          operational_network: string | null
          organization_type: string | null
          ownership_type: string | null
          pan: string | null
          pan_aadhaar_linked: boolean | null
          pan_comprehensive_verified_at: string | null
          pan_holder_name: string | null
          pan_status: string | null
          pan_verification_status: string | null
          pennydrop_init: boolean | null
          pennydrop_status: Json | null
          pennydrop_verification_status: string | null
          pf_number: string | null
          power_supply: string | null
          primary_contact_name: string | null
          primary_designation: string | null
          primary_email: string | null
          primary_email_2: string | null
          primary_phone: string | null
          primary_phone_2: string | null
          product_categories: string[] | null
          product_types: string[] | null
          product_types_other: string | null
          production_capacity: string | null
          production_contact_name: string | null
          production_designation: string | null
          production_email: string | null
          production_facilities: string[] | null
          production_phone: string | null
          purchase_comments: string | null
          purchase_reviewed_at: string | null
          purchase_reviewed_by: string | null
          quality_issues: string | null
          raw_materials_used: string | null
          reference_number: string | null
          registered_address: string | null
          registered_address_line2: string | null
          registered_address_line3: string | null
          registered_address_line4: string | null
          registered_city: string | null
          registered_contact_1: string | null
          registered_contact_2: string | null
          registered_email: string | null
          registered_email_2: string | null
          registered_fax: string | null
          registered_phone: string | null
          registered_pincode: string | null
          registered_state: string | null
          registered_website: string | null
          relative_name: string | null
          safety_issues: string | null
          same_as_registered: boolean | null
          sap_duplicate_details: string | null
          sap_reference_no: string | null
          sap_synced_at: string | null
          sap_vendor_code: string | null
          secondary_contact_name: string | null
          secondary_designation: string | null
          secondary_email: string | null
          secondary_phone: string | null
          self_declared: boolean | null
          state: string | null
          status: Database["public"]["Enums"]["vendor_status"]
          store_capacity: string | null
          submit_ref_locked_at: string | null
          submitted_at: string | null
          supply_capacity: string | null
          swift_iban_code: string | null
          tenant_id: string | null
          terms_accepted: boolean | null
          tier_category: string[]
          trade_name: string | null
          turnover_year1: number | null
          turnover_year2: number | null
          turnover_year3: number | null
          updated_at: string
          user_id: string | null
          vendor_cashflow: string[]
          vendor_categories: string[]
          vendor_category: string | null
          vendor_location: string | null
          vendor_locations: string[]
          vendor_submit_comments: string | null
          vendor_type: string
          water_supply: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder_name?: string | null
          account_holder_name_2?: string | null
          account_number?: string | null
          account_number_2?: string | null
          account_type?: string | null
          account_type_2?: string | null
          authorized_distributor_address?: string | null
          authorized_distributor_name?: string | null
          bank_address?: string | null
          bank_address_2?: string | null
          bank_branch_name?: string | null
          bank_name?: string | null
          bank_name_2?: string | null
          bank_verification_status?: string | null
          branch_address?: string | null
          branch_address_line2?: string | null
          branch_address_line3?: string | null
          branch_address_line4?: string | null
          branch_city?: string | null
          branch_contact_designation?: string | null
          branch_contact_email?: string | null
          branch_contact_fax?: string | null
          branch_contact_name?: string | null
          branch_contact_phone?: string | null
          branch_country?: string | null
          branch_email?: string | null
          branch_name?: string | null
          branch_name_2?: string | null
          branch_pincode?: string | null
          branch_state?: string | null
          branch_website?: string | null
          certifications?: Json | null
          communication_address?: string | null
          communication_city?: string | null
          communication_pincode?: string | null
          communication_state?: string | null
          created_at?: string
          credit_period_expected?: number | null
          custom_field_values?: NonNullable<Json>
          customer_service_designation?: string | null
          customer_service_email?: string | null
          customer_service_name?: string | null
          customer_service_phone?: string | null
          dg_capacity?: string | null
          dms_synced_at?: string | null
          enlistments?: Json | null
          entity_type?: string | null
          environmental_issues?: string | null
          equipment_availability?: string | null
          esi_number?: string | null
          finance_comments?: string | null
          finance_reviewed_at?: string | null
          finance_reviewed_by?: string | null
          firm_registration_no?: string | null
          gst_additional_places?: Json | null
          gst_business_nature?: string[] | null
          gst_constitution_of_business?: string | null
          gst_declaration_reason?: string | null
          gst_jurisdiction_centre?: string | null
          gst_jurisdiction_state?: string | null
          gst_principal_place_of_business?: string | null
          gst_registration_date?: string | null
          gst_status?: string | null
          gst_taxpayer_type?: string | null
          gst_verification_status?: string | null
          gstin?: string | null
          health_issues?: string | null
          id?: string
          identification_source?: string | null
          identification_sources?: string[]
          iec_no?: string | null
          ifsc_code?: string | null
          ifsc_code_2?: string | null
          industry_type?: string | null
          inspection_testing?: string | null
          international_data?: Json | null
          invitation_id?: string | null
          is_gst_registered?: boolean | null
          is_msme_registered?: boolean | null
          labour_permit_no?: string | null
          last_rejected_at?: string | null
          last_rejected_by?: string | null
          last_rejection_comments?: string | null
          last_rejection_stage?: string | null
          lead_time_required?: string | null
          legal_name?: string | null
          machinery_availability?: string | null
          major_customer1?: string | null
          major_customer2?: string | null
          major_customer3?: string | null
          manpower?: string | null
          manufacturing_address?: string | null
          manufacturing_address_line2?: string | null
          manufacturing_address_line3?: string | null
          manufacturing_address_line4?: string | null
          manufacturing_city?: string | null
          manufacturing_email?: string | null
          manufacturing_fax?: string | null
          manufacturing_phone?: string | null
          manufacturing_pincode?: string | null
          manufacturing_state?: string | null
          material_group_vendor?: string | null
          material_group_vendors?: string[]
          memberships?: Json | null
          micr_2?: string | null
          micr_code?: string | null
          msme_category?: string | null
          msme_classification_year?: string | null
          msme_enterprise_name?: string | null
          msme_major_activity?: string | null
          msme_number?: string | null
          msme_verification_status?: string | null
          name_match_verification_status?: string | null
          nearest_airport?: string | null
          nearest_bus_station?: string | null
          nearest_port?: string | null
          nearest_railway?: string | null
          operational_network?: string | null
          organization_type?: string | null
          ownership_type?: string | null
          pan?: string | null
          pan_aadhaar_linked?: boolean | null
          pan_comprehensive_verified_at?: string | null
          pan_holder_name?: string | null
          pan_status?: string | null
          pan_verification_status?: string | null
          pennydrop_init?: boolean | null
          pennydrop_status?: Json | null
          pennydrop_verification_status?: string | null
          pf_number?: string | null
          power_supply?: string | null
          primary_contact_name?: string | null
          primary_designation?: string | null
          primary_email?: string | null
          primary_email_2?: string | null
          primary_phone?: string | null
          primary_phone_2?: string | null
          product_categories?: string[] | null
          product_types?: string[] | null
          product_types_other?: string | null
          production_capacity?: string | null
          production_contact_name?: string | null
          production_designation?: string | null
          production_email?: string | null
          production_facilities?: string[] | null
          production_phone?: string | null
          purchase_comments?: string | null
          purchase_reviewed_at?: string | null
          purchase_reviewed_by?: string | null
          quality_issues?: string | null
          raw_materials_used?: string | null
          reference_number?: string | null
          registered_address?: string | null
          registered_address_line2?: string | null
          registered_address_line3?: string | null
          registered_address_line4?: string | null
          registered_city?: string | null
          registered_contact_1?: string | null
          registered_contact_2?: string | null
          registered_email?: string | null
          registered_email_2?: string | null
          registered_fax?: string | null
          registered_phone?: string | null
          registered_pincode?: string | null
          registered_state?: string | null
          registered_website?: string | null
          relative_name?: string | null
          safety_issues?: string | null
          same_as_registered?: boolean | null
          sap_duplicate_details?: string | null
          sap_reference_no?: string | null
          sap_synced_at?: string | null
          sap_vendor_code?: string | null
          secondary_contact_name?: string | null
          secondary_designation?: string | null
          secondary_email?: string | null
          secondary_phone?: string | null
          self_declared?: boolean | null
          state?: string | null
          status?: Database["public"]["Enums"]["vendor_status"]
          store_capacity?: string | null
          submit_ref_locked_at?: string | null
          submitted_at?: string | null
          supply_capacity?: string | null
          swift_iban_code?: string | null
          tenant_id?: string | null
          terms_accepted?: boolean | null
          tier_category?: string[]
          trade_name?: string | null
          turnover_year1?: number | null
          turnover_year2?: number | null
          turnover_year3?: number | null
          updated_at?: string
          user_id?: string | null
          vendor_cashflow?: string[]
          vendor_categories?: string[]
          vendor_category?: string | null
          vendor_location?: string | null
          vendor_locations?: string[]
          vendor_submit_comments?: string | null
          vendor_type?: string
          water_supply?: string | null
        }
        Update: {
          account_holder_name?: string | null
          account_holder_name_2?: string | null
          account_number?: string | null
          account_number_2?: string | null
          account_type?: string | null
          account_type_2?: string | null
          authorized_distributor_address?: string | null
          authorized_distributor_name?: string | null
          bank_address?: string | null
          bank_address_2?: string | null
          bank_branch_name?: string | null
          bank_name?: string | null
          bank_name_2?: string | null
          bank_verification_status?: string | null
          branch_address?: string | null
          branch_address_line2?: string | null
          branch_address_line3?: string | null
          branch_address_line4?: string | null
          branch_city?: string | null
          branch_contact_designation?: string | null
          branch_contact_email?: string | null
          branch_contact_fax?: string | null
          branch_contact_name?: string | null
          branch_contact_phone?: string | null
          branch_country?: string | null
          branch_email?: string | null
          branch_name?: string | null
          branch_name_2?: string | null
          branch_pincode?: string | null
          branch_state?: string | null
          branch_website?: string | null
          certifications?: Json | null
          communication_address?: string | null
          communication_city?: string | null
          communication_pincode?: string | null
          communication_state?: string | null
          created_at?: string
          credit_period_expected?: number | null
          custom_field_values?: NonNullable<Json>
          customer_service_designation?: string | null
          customer_service_email?: string | null
          customer_service_name?: string | null
          customer_service_phone?: string | null
          dg_capacity?: string | null
          dms_synced_at?: string | null
          enlistments?: Json | null
          entity_type?: string | null
          environmental_issues?: string | null
          equipment_availability?: string | null
          esi_number?: string | null
          finance_comments?: string | null
          finance_reviewed_at?: string | null
          finance_reviewed_by?: string | null
          firm_registration_no?: string | null
          gst_additional_places?: Json | null
          gst_business_nature?: string[] | null
          gst_constitution_of_business?: string | null
          gst_declaration_reason?: string | null
          gst_jurisdiction_centre?: string | null
          gst_jurisdiction_state?: string | null
          gst_principal_place_of_business?: string | null
          gst_registration_date?: string | null
          gst_status?: string | null
          gst_taxpayer_type?: string | null
          gst_verification_status?: string | null
          gstin?: string | null
          health_issues?: string | null
          id?: string
          identification_source?: string | null
          identification_sources?: string[]
          iec_no?: string | null
          ifsc_code?: string | null
          ifsc_code_2?: string | null
          industry_type?: string | null
          inspection_testing?: string | null
          international_data?: Json | null
          invitation_id?: string | null
          is_gst_registered?: boolean | null
          is_msme_registered?: boolean | null
          labour_permit_no?: string | null
          last_rejected_at?: string | null
          last_rejected_by?: string | null
          last_rejection_comments?: string | null
          last_rejection_stage?: string | null
          lead_time_required?: string | null
          legal_name?: string | null
          machinery_availability?: string | null
          major_customer1?: string | null
          major_customer2?: string | null
          major_customer3?: string | null
          manpower?: string | null
          manufacturing_address?: string | null
          manufacturing_address_line2?: string | null
          manufacturing_address_line3?: string | null
          manufacturing_address_line4?: string | null
          manufacturing_city?: string | null
          manufacturing_email?: string | null
          manufacturing_fax?: string | null
          manufacturing_phone?: string | null
          manufacturing_pincode?: string | null
          manufacturing_state?: string | null
          material_group_vendor?: string | null
          material_group_vendors?: string[]
          memberships?: Json | null
          micr_2?: string | null
          micr_code?: string | null
          msme_category?: string | null
          msme_classification_year?: string | null
          msme_enterprise_name?: string | null
          msme_major_activity?: string | null
          msme_number?: string | null
          msme_verification_status?: string | null
          name_match_verification_status?: string | null
          nearest_airport?: string | null
          nearest_bus_station?: string | null
          nearest_port?: string | null
          nearest_railway?: string | null
          operational_network?: string | null
          organization_type?: string | null
          ownership_type?: string | null
          pan?: string | null
          pan_aadhaar_linked?: boolean | null
          pan_comprehensive_verified_at?: string | null
          pan_holder_name?: string | null
          pan_status?: string | null
          pan_verification_status?: string | null
          pennydrop_init?: boolean | null
          pennydrop_status?: Json | null
          pennydrop_verification_status?: string | null
          pf_number?: string | null
          power_supply?: string | null
          primary_contact_name?: string | null
          primary_designation?: string | null
          primary_email?: string | null
          primary_email_2?: string | null
          primary_phone?: string | null
          primary_phone_2?: string | null
          product_categories?: string[] | null
          product_types?: string[] | null
          product_types_other?: string | null
          production_capacity?: string | null
          production_contact_name?: string | null
          production_designation?: string | null
          production_email?: string | null
          production_facilities?: string[] | null
          production_phone?: string | null
          purchase_comments?: string | null
          purchase_reviewed_at?: string | null
          purchase_reviewed_by?: string | null
          quality_issues?: string | null
          raw_materials_used?: string | null
          reference_number?: string | null
          registered_address?: string | null
          registered_address_line2?: string | null
          registered_address_line3?: string | null
          registered_address_line4?: string | null
          registered_city?: string | null
          registered_contact_1?: string | null
          registered_contact_2?: string | null
          registered_email?: string | null
          registered_email_2?: string | null
          registered_fax?: string | null
          registered_phone?: string | null
          registered_pincode?: string | null
          registered_state?: string | null
          registered_website?: string | null
          relative_name?: string | null
          safety_issues?: string | null
          same_as_registered?: boolean | null
          sap_duplicate_details?: string | null
          sap_reference_no?: string | null
          sap_synced_at?: string | null
          sap_vendor_code?: string | null
          secondary_contact_name?: string | null
          secondary_designation?: string | null
          secondary_email?: string | null
          secondary_phone?: string | null
          self_declared?: boolean | null
          state?: string | null
          status?: Database["public"]["Enums"]["vendor_status"]
          store_capacity?: string | null
          submit_ref_locked_at?: string | null
          submitted_at?: string | null
          supply_capacity?: string | null
          swift_iban_code?: string | null
          tenant_id?: string | null
          terms_accepted?: boolean | null
          tier_category?: string[]
          trade_name?: string | null
          turnover_year1?: number | null
          turnover_year2?: number | null
          turnover_year3?: number | null
          updated_at?: string
          user_id?: string | null
          vendor_cashflow?: string[]
          vendor_categories?: string[]
          vendor_category?: string | null
          vendor_location?: string | null
          vendor_locations?: string[]
          vendor_submit_comments?: string | null
          vendor_type?: string
          water_supply?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendors_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "vendor_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      existing_vendor_review_summary: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          acknowledgement_remark: string | null
          acknowledgement_status: string | null
          bp_number: string | null
          buyer_company: string | null
          created_at: string | null
          dms_status: string | null
          dms_synced_at: string | null
          existing_vendor_code: string | null
          existing_vendor_name: string | null
          existing_vendor_ref_number: string | null
          id: string | null
          kyc_verification_status: string | null
          overall_status: string | null
          reference_number: string | null
          sap_vendor_code: string | null
          status: string | null
          submitted_at: string | null
          tenant_id: string | null
          updated_at: string | null
          vendor_name: string | null
          verification_status: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "existing_vendor_revalidations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      acknowledge_existing_vendor: {
        Args: { _expected_updated_at: string; _id: string; _remark: string }
        Returns: Json
      }
      acknowledge_existing_vendor_field: {
        Args: {
          _expected_updated_at: string
          _field: string
          _id: string
          _remark: string
        }
        Returns: Json
      }
      approver_visible_vendor_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      buyer_visible_vendor_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      can_access_screen: {
        Args: { _screen_key: string; _tenant_id?: string; _user_id: string }
        Returns: boolean
      }
      can_edit_existing_vendor_documents: {
        Args: { _revalidation_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_existing_vendor_revalidation: {
        Args: { _revalidation_id: string; _user_id: string }
        Returns: boolean
      }
      check_my_smtp_configured: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      check_user_active: {
        Args: { _email: string }
        Returns: {
          status: string
          user_id: string
        }[]
      }
      claim_invitation: {
        Args: { _token: string; _vendor_id?: string }
        Returns: {
          email: string
          id: string
          used_at: string
          vendor_id: string
        }[]
      }
      dashboard_can_read_vendor: {
        Args: { _user_id: string; _vendor_id: string }
        Returns: boolean
      }
      dashboard_reader_scope: { Args: { _user_id: string }; Returns: string }
      existing_vendor_comparison_normalize: {
        Args: { field: string; value: string }
        Returns: string
      }
      existing_vendor_comparison_value: {
        Args: { field: string; source: Json }
        Returns: string
      }
      existing_vendor_data_verified: {
        Args: {
          acknowledged_at: string
          acknowledged_snapshot: string
          acknowledgements: Json
          review_identity: string
        }
        Returns: boolean
      }
      existing_vendor_evidence_value: {
        Args: { entry: Json; keys: string[] }
        Returns: string
      }
      existing_vendor_field_comparison: {
        Args: { field: string; sap: Json; submitted: Json }
        Returns: string
      }
      existing_vendor_json_text: { Args: { value: Json }; Returns: string }
      existing_vendor_missing_review_fields: {
        Args: { acknowledgements: Json; review_identity: string }
        Returns: string[]
      }
      existing_vendor_normalized_identifier: {
        Args: { value: string }
        Returns: string
      }
      existing_vendor_record_data_verified: {
        Args: { _id: string }
        Returns: boolean
      }
      existing_vendor_review_fields: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      existing_vendor_review_identity: {
        Args: { kyc: Json; sap: Json; submitted: Json }
        Returns: string
      }
      existing_vendor_verification_status: {
        Args: { results: Json; submitted: Json }
        Returns: string
      }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          email: string
          expires_at: string
          id: string
          phone_number: string
          tenant_id: string
          used_at: string
          vendor_name: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_custom_role: {
        Args: { _name: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_screen_permission: {
        Args: { _screen_key: string; _user_id: string }
        Returns: boolean
      }
      is_admin_like: { Args: { _user_id: string }; Returns: boolean }
      is_cross_tenant_reviewer: { Args: { _user_id: string }; Returns: boolean }
      is_sap_team: { Args: { _user_id: string }; Returns: boolean }
      list_smtp_configs: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          created_by: string
          encryption: string
          from_name: string
          has_password: boolean
          id: string
          is_active: boolean
          reply_to: string
          smtp_host: string
          smtp_port: number
          smtp_username: string
          updated_at: string
          user_email: string
        }[]
      }
      record_invitation_access: {
        Args: { _token: string }
        Returns: {
          access_count: number
          email: string
          expires_at: string
          id: string
          phone_number: string
          tenant_id: string
          used_at: string
          vendor_name: string
        }[]
      }
      scm_manager_can_see_vendor: {
        Args: { _user_id: string; _vendor_id: string }
        Returns: boolean
      }
      seed_vendor_approval_progress: {
        Args: { _vendor_id: string }
        Returns: {
          levels_created: number
          vendor_status: string
        }[]
      }
      user_belongs_to_tenant: {
        Args: { _tenant_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_see_vendor: {
        Args: { _user_id: string; _vendor_id: string }
        Returns: boolean
      }
      user_tenant_ids: { Args: { _user_id: string }; Returns: string[] }
    }
    Enums: {
      app_role:
        | "vendor"
        | "finance"
        | "purchase"
        | "admin"
        | "sharvi_admin"
        | "customer_admin"
        | "approver"
      validation_status: "pending" | "passed" | "failed" | "skipped"
      validation_type: "gst" | "pan" | "bank" | "msme" | "name_match"
      vendor_status:
        | "draft"
        | "submitted"
        | "validation_pending"
        | "validation_failed"
        | "finance_review"
        | "finance_approved"
        | "finance_rejected"
        | "purchase_review"
        | "purchase_approved"
        | "purchase_rejected"
        | "sap_synced"
        | "scm_manager_review"
        | "scm_manager_rejected"
        | "scm_head_review"
        | "scm_head_rejected"
        | "finance_1_review"
        | "finance_1_rejected"
        | "finance_2_review"
        | "finance_2_rejected"
        | "ceo_office_review"
        | "ceo_office_rejected"
        | "pending_sap_sync"
        | "dms_sync_pending"
        | "dms_synced"
        | "returned_to_buyer"
        | "returned_to_vendor"
        | "buyer_review"
        | "sap_team_rejected"
        | "sap_team_closed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "vendor",
        "finance",
        "purchase",
        "admin",
        "sharvi_admin",
        "customer_admin",
        "approver",
      ],
      validation_status: ["pending", "passed", "failed", "skipped"],
      validation_type: ["gst", "pan", "bank", "msme", "name_match"],
      vendor_status: [
        "draft",
        "submitted",
        "validation_pending",
        "validation_failed",
        "finance_review",
        "finance_approved",
        "finance_rejected",
        "purchase_review",
        "purchase_approved",
        "purchase_rejected",
        "sap_synced",
        "scm_manager_review",
        "scm_manager_rejected",
        "scm_head_review",
        "scm_head_rejected",
        "finance_1_review",
        "finance_1_rejected",
        "finance_2_review",
        "finance_2_rejected",
        "ceo_office_review",
        "ceo_office_rejected",
        "pending_sap_sync",
        "dms_sync_pending",
        "dms_synced",
        "returned_to_buyer",
        "returned_to_vendor",
        "buyer_review",
        "sap_team_rejected",
        "sap_team_closed",
      ],
    },
  },
} as const

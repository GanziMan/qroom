
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "appliance_labels": {
                  Row: {
                    "action_en": string | null,"appliance_id": string,"box": NonNullable<Json>,"confidence": number | null,"created_at": string,"function_en": string | null,"i18n": NonNullable<Json>,"id": string,"idx": number,"is_host_added": boolean,"is_verified": boolean,"kind": string,"legible": boolean,"photo_index": number,"risk": string,"shape": string,"text_original": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_en"?: string | null,"appliance_id": string,"box": NonNullable<Json>,"confidence"?: number | null,"created_at"?: string,"function_en"?: string | null,"i18n"?: NonNullable<Json>,"id"?: string,"idx": number,"is_host_added"?: boolean,"is_verified"?: boolean,"kind"?: string,"legible"?: boolean,"photo_index"?: number,"risk"?: string,"shape"?: string,"text_original"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "action_en"?: string | null,"appliance_id"?: string,"box"?: NonNullable<Json>,"confidence"?: number | null,"created_at"?: string,"function_en"?: string | null,"i18n"?: NonNullable<Json>,"id"?: string,"idx"?: number,"is_host_added"?: boolean,"is_verified"?: boolean,"kind"?: string,"legible"?: boolean,"photo_index"?: number,"risk"?: string,"shape"?: string,"text_original"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appliance_labels_appliance_id_fkey"
      columns: ["appliance_id"]
isOneToOne: false
      referencedRelation: "appliances"
      referencedColumns: ["id"]
    }
                  ]
                },"appliances": {
                  Row: {
                    "analysis": Json | null,"analysis_attempt": number,"analysis_model": string | null,"analyzed_at": string | null,"approved_at": string | null,"brand": string | null,"closeup_hint": string | null,"created_at": string,"detected_lang": string | null,"device_name_en": string | null,"device_type": string | null,"error": string | null,"icon": string | null,"id": string,"is_published": boolean,"is_trial": boolean,"model": string | null,"name": string,"photo_height": number | null,"photo_paths": (string)[],"photo_width": number | null,"pins_path": string | null,"primary_photo_index": number,"property_id": string,"qr_code": string | null,"status": string,"steps": NonNullable<Json>,"summary_i18n": NonNullable<Json>,"updated_at": string,"user_id": string,"verification": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "analysis"?: Json | null,"analysis_attempt"?: number,"analysis_model"?: string | null,"analyzed_at"?: string | null,"approved_at"?: string | null,"brand"?: string | null,"closeup_hint"?: string | null,"created_at"?: string,"detected_lang"?: string | null,"device_name_en"?: string | null,"device_type"?: string | null,"error"?: string | null,"icon"?: string | null,"id"?: string,"is_published"?: boolean,"is_trial"?: boolean,"model"?: string | null,"name": string,"photo_height"?: number | null,"photo_paths"?: (string)[],"photo_width"?: number | null,"pins_path"?: string | null,"primary_photo_index"?: number,"property_id": string,"qr_code"?: string | null,"status"?: string,"steps"?: NonNullable<Json>,"summary_i18n"?: NonNullable<Json>,"updated_at"?: string,"user_id": string,"verification"?: Json | null
                  }
                  Update: {
                    "analysis"?: Json | null,"analysis_attempt"?: number,"analysis_model"?: string | null,"analyzed_at"?: string | null,"approved_at"?: string | null,"brand"?: string | null,"closeup_hint"?: string | null,"created_at"?: string,"detected_lang"?: string | null,"device_name_en"?: string | null,"device_type"?: string | null,"error"?: string | null,"icon"?: string | null,"id"?: string,"is_published"?: boolean,"is_trial"?: boolean,"model"?: string | null,"name"?: string,"photo_height"?: number | null,"photo_paths"?: (string)[],"photo_width"?: number | null,"pins_path"?: string | null,"primary_photo_index"?: number,"property_id"?: string,"qr_code"?: string | null,"status"?: string,"steps"?: NonNullable<Json>,"summary_i18n"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"verification"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "appliances_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_access": {
                  Row: {
                    "checkin_date": string | null,"checkout_date": string | null,"created_at": string,"expires_at": string | null,"guest_name": string | null,"id": string,"property_id": string,"revoked": boolean,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checkin_date"?: string | null,"checkout_date"?: string | null,"created_at"?: string,"expires_at"?: string | null,"guest_name"?: string | null,"id"?: string,"property_id": string,"revoked"?: boolean,"token"?: string,"user_id": string
                  }
                  Update: {
                    "checkin_date"?: string | null,"checkout_date"?: string | null,"created_at"?: string,"expires_at"?: string | null,"guest_name"?: string | null,"id"?: string,"property_id"?: string,"revoked"?: boolean,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_access_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"credit_ledger": {
                  Row: {
                    "balance_after": number | null,"created_at": string,"delta": number,"id": string,"idempotency_key": string | null,"reason": string,"ref_id": string | null,"ref_type": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_after"?: number | null,"created_at"?: string,"delta": number,"id"?: string,"idempotency_key"?: string | null,"reason": string,"ref_id"?: string | null,"ref_type"?: string | null,"user_id": string
                  }
                  Update: {
                    "balance_after"?: number | null,"created_at"?: string,"delta"?: number,"id"?: string,"idempotency_key"?: string | null,"reason"?: string,"ref_id"?: string | null,"ref_type"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"credit_wallets": {
                  Row: {
                    "balance": number,"lifetime_granted": number,"lifetime_used": number,"reserved": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "balance"?: number,"lifetime_granted"?: number,"lifetime_used"?: number,"reserved"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "balance"?: number,"lifetime_granted"?: number,"lifetime_used"?: number,"reserved"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"guide_sections": {
                  Row: {
                    "body": string | null,"created_at": string,"icon": string | null,"id": string,"is_private": boolean,"is_visible": boolean,"items": NonNullable<Json>,"kind": string,"property_id": string,"sort_order": number,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"icon"?: string | null,"id"?: string,"is_private"?: boolean,"is_visible"?: boolean,"items"?: NonNullable<Json>,"kind": string,"property_id": string,"sort_order"?: number,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"icon"?: string | null,"id"?: string,"is_private"?: boolean,"is_visible"?: boolean,"items"?: NonNullable<Json>,"kind"?: string,"property_id"?: string,"sort_order"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guide_sections_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "appliance_id": string | null,"attempts": number,"cost_usd": number,"created_at": string,"error": string | null,"finished_at": string | null,"id": string,"input_tokens": number,"max_attempts": number,"output_tokens": number,"payload": NonNullable<Json>,"property_id": string | null,"scheduled_at": string,"started_at": string | null,"status": string,"type": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "appliance_id"?: string | null,"attempts"?: number,"cost_usd"?: number,"created_at"?: string,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"input_tokens"?: number,"max_attempts"?: number,"output_tokens"?: number,"payload"?: NonNullable<Json>,"property_id"?: string | null,"scheduled_at"?: string,"started_at"?: string | null,"status"?: string,"type": string,"user_id"?: string | null
                  }
                  Update: {
                    "appliance_id"?: string | null,"attempts"?: number,"cost_usd"?: number,"created_at"?: string,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"input_tokens"?: number,"max_attempts"?: number,"output_tokens"?: number,"payload"?: NonNullable<Json>,"property_id"?: string | null,"scheduled_at"?: string,"started_at"?: string | null,"status"?: string,"type"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number | null,"created_at": string,"credits_granted": number,"currency": string | null,"id": string,"product_id": string | null,"product_key": string | null,"product_type": string | null,"provider": string,"provider_checkout_id": string | null,"provider_customer_id": string | null,"provider_order_id": string | null,"provider_subscription_id": string | null,"raw_payload": Json | null,"refunded_at": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number | null,"created_at"?: string,"credits_granted"?: number,"currency"?: string | null,"id"?: string,"product_id"?: string | null,"product_key"?: string | null,"product_type"?: string | null,"provider"?: string,"provider_checkout_id"?: string | null,"provider_customer_id"?: string | null,"provider_order_id"?: string | null,"provider_subscription_id"?: string | null,"raw_payload"?: Json | null,"refunded_at"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number | null,"created_at"?: string,"credits_granted"?: number,"currency"?: string | null,"id"?: string,"product_id"?: string | null,"product_key"?: string | null,"product_type"?: string | null,"provider"?: string,"provider_checkout_id"?: string | null,"provider_customer_id"?: string | null,"provider_order_id"?: string | null,"provider_subscription_id"?: string | null,"raw_payload"?: Json | null,"refunded_at"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"print_exports": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"lang": string | null,"meta": Json | null,"property_id": string,"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"lang"?: string | null,"meta"?: Json | null,"property_id": string,"storage_path": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"lang"?: string | null,"meta"?: Json | null,"property_id"?: string,"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "print_exports_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string | null,"full_name": string | null,"id": string,"locale": string | null,"marketing_opt_in": boolean,"plan": string,"plan_expires_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"locale"?: string | null,"marketing_opt_in"?: boolean,"plan"?: string,"plan_expires_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"locale"?: string | null,"marketing_opt_in"?: boolean,"plan"?: string,"plan_expires_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"properties": {
                  Row: {
                    "accent_color": string | null,"cover_path": string | null,"created_at": string,"default_guest_lang": string,"guide_code": string,"guide_draft": Json | null,"host_lang": string,"id": string,"languages": (string)[],"listing_source": Json | null,"listing_url": string | null,"name": string,"property_type": string | null,"published_at": string | null,"questions_for_host": NonNullable<Json>,"status": string,"timezone": string,"town": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"cover_path"?: string | null,"created_at"?: string,"default_guest_lang"?: string,"guide_code"?: string,"guide_draft"?: Json | null,"host_lang"?: string,"id"?: string,"languages"?: (string)[],"listing_source"?: Json | null,"listing_url"?: string | null,"name": string,"property_type"?: string | null,"published_at"?: string | null,"questions_for_host"?: NonNullable<Json>,"status"?: string,"timezone"?: string,"town"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "accent_color"?: string | null,"cover_path"?: string | null,"created_at"?: string,"default_guest_lang"?: string,"guide_code"?: string,"guide_draft"?: Json | null,"host_lang"?: string,"id"?: string,"languages"?: (string)[],"listing_source"?: Json | null,"listing_url"?: string | null,"name"?: string,"property_type"?: string | null,"published_at"?: string | null,"questions_for_host"?: NonNullable<Json>,"status"?: string,"timezone"?: string,"town"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qr_codes": {
                  Row: {
                    "appliance_id": string | null,"code": string,"created_at": string,"id": string,"is_active": boolean,"kind": string,"label": string | null,"last_scanned_at": string | null,"property_id": string,"scans_count": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appliance_id"?: string | null,"code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": string,"label"?: string | null,"last_scanned_at"?: string | null,"property_id": string,"scans_count"?: number,"user_id": string
                  }
                  Update: {
                    "appliance_id"?: string | null,"code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: string,"label"?: string | null,"last_scanned_at"?: string | null,"property_id"?: string,"scans_count"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_codes_appliance_id_fkey"
      columns: ["appliance_id"]
isOneToOne: false
      referencedRelation: "appliances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_codes_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    }
                  ]
                },"qr_scans": {
                  Row: {
                    "appliance_id": string | null,"country": string | null,"device_type": string | null,"id": number,"ip_hash": string | null,"lang": string | null,"property_id": string,"qr_code_id": string,"referrer": string | null,"scanned_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appliance_id"?: string | null,"country"?: string | null,"device_type"?: string | null,"id"?: never,"ip_hash"?: string | null,"lang"?: string | null,"property_id": string,"qr_code_id": string,"referrer"?: string | null,"scanned_at"?: string
                  }
                  Update: {
                    "appliance_id"?: string | null,"country"?: string | null,"device_type"?: string | null,"id"?: never,"ip_hash"?: string | null,"lang"?: string | null,"property_id"?: string,"qr_code_id"?: string,"referrer"?: string | null,"scanned_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_scans_appliance_id_fkey"
      columns: ["appliance_id"]
isOneToOne: false
      referencedRelation: "appliances"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_scans_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "qr_scans_qr_code_id_fkey"
      columns: ["qr_code_id"]
isOneToOne: false
      referencedRelation: "qr_codes"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"section_translations": {
                  Row: {
                    "body": string | null,"id": string,"is_edited": boolean,"items": Json | null,"lang": string,"model": string | null,"property_id": string,"section_id": string,"source_hash": string | null,"status": string,"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"id"?: string,"is_edited"?: boolean,"items"?: Json | null,"lang": string,"model"?: string | null,"property_id": string,"section_id": string,"source_hash"?: string | null,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"id"?: string,"is_edited"?: boolean,"items"?: Json | null,"lang"?: string,"model"?: string | null,"property_id"?: string,"section_id"?: string,"source_hash"?: string | null,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "section_translations_property_id_fkey"
      columns: ["property_id"]
isOneToOne: false
      referencedRelation: "properties"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "section_translations_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "guide_sections"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean | null,"current_period_end": string | null,"current_period_start": string | null,"id": string,"product_id": string | null,"product_key": string | null,"provider": string | null,"provider_subscription_id": string | null,"status": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean | null,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"product_id"?: string | null,"product_key"?: string | null,"provider"?: string | null,"provider_subscription_id"?: string | null,"status"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean | null,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"product_id"?: string | null,"product_key"?: string | null,"provider"?: string | null,"provider_subscription_id"?: string | null,"status"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trial_claims": {
                  Row: {
                    "created_at": string,"id": string,"ip_hash": string | null,"kind": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"ip_hash"?: string | null,"kind"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"ip_hash"?: string | null,"kind"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"event_id": string,"event_type": string | null,"id": string,"payload": Json | null,"processed_at": string | null,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"event_type"?: string | null,"id"?: string,"payload"?: Json | null,"processed_at"?: string | null,"provider": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"event_type"?: string | null,"id"?: string,"payload"?: Json | null,"processed_at"?: string | null,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adopt_anonymous_data":
{ Args: { "p_anon": string,"p_user": string }; Returns: number
                           },
"approve_appliance":
{ Args: { "p_appliance": string,"p_pins_path": string,"p_user": string }; Returns: {
              "qr_code": string,"result": string
            }[]
                           },
"begin_job":
{ Args: { "p_job": string }; Returns: boolean
                           },
"begin_webhook":
{ Args: { "p_event_id": string,"p_payload": Json,"p_provider": string,"p_type": string }; Returns: boolean
                           },
"charge_trial_appliance":
{ Args: { "p_appliance": string,"p_user": string }; Returns: boolean
                           },
"claim_trial_analysis":
{ Args: { "p_global_daily_max": number,"p_ip_daily_max": number,"p_ip_hash": string,"p_user": string }; Returns: string
                           },
"cleanup_rows":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"enqueue_property_translation":
{ Args: { "p_lang": string,"p_property": string }; Returns: string
                           },
"enqueue_translation":
{ Args: { "p_appliance": string,"p_lang": string }; Returns: string
                           },
"ensure_guide_qr":
{ Args: { "p_property": string,"p_user": string }; Returns: string
                           },
"fail_appliance_analysis":
{ Args: { "p_closeup_hint"?: string,"p_cost"?: number,"p_error": string,"p_input_tokens"?: number,"p_job": string,"p_output_tokens"?: number,"p_retry"?: boolean }; Returns: undefined
                           },
"fail_job":
{ Args: { "p_error": string,"p_job": string }; Returns: undefined
                           },
"finalize_credits":
{ Args: { "p_amount": number,"p_key": string,"p_ref_id": string,"p_ref_type": string,"p_user": string }; Returns: undefined
                           },
"finish_webhook":
{ Args: { "p_event_id": string,"p_provider": string }; Returns: undefined
                           },
"grant_credits":
{ Args: { "p_amount": number,"p_key": string,"p_reason": string,"p_ref_id": string,"p_ref_type": string,"p_user": string }; Returns: undefined
                           },
"has_renewing_subscription":
{ Args: { "p_user": string }; Returns: boolean
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"log_scan":
{ Args: { "p_code": string,"p_count": boolean,"p_country": string,"p_device": string,"p_ip_hash": string,"p_lang": string,"p_referrer": string }; Returns: {
              "appliance_code": string,"default_lang": string,"guide_code": string,"is_active": boolean,"kind": string,"languages": (string)[]
            }[]
                           },
"plan_rank":
{ Args: { "p_plan": string }; Returns: number
                           },
"property_is_writable":
{ Args: { "p_max": number,"p_property": string,"p_user": string }; Returns: boolean
                           },
"random_code":
{ Args: { "p_len"?: number }; Returns: string
                           },
"recompute_plan":
{ Args: { "p_user": string }; Returns: string
                           },
"record_order_refund":
{ Args: { "p_full": boolean,"p_order_id": string }; Returns: string
                           },
"record_paid_order":
{ Args: { "p_amount_cents": number,"p_billing_reason": string,"p_checkout_id": string,"p_credits": number,"p_currency": string,"p_customer_id": string,"p_order_id": string,"p_payload": Json,"p_product_id": string,"p_product_key": string,"p_product_type": string,"p_subscription_id": string,"p_user": string }; Returns: string
                           },
"record_subscription":
{ Args: { "p_cancel_at_period_end": boolean,"p_period_end": string,"p_period_start": string,"p_product_id": string,"p_product_key": string,"p_status": string,"p_subscription_id": string,"p_user": string }; Returns: string
                           },
"refund_credits":
{ Args: { "p_amount": number,"p_key": string,"p_ref_id": string,"p_ref_type": string,"p_user": string }; Returns: undefined
                           },
"reserve_credits":
{ Args: { "p_amount": number,"p_key": string,"p_ref_id": string,"p_ref_type": string,"p_user": string }; Returns: boolean
                           },
"revoke_credits":
{ Args: { "p_amount": number,"p_key": string,"p_ref_id": string,"p_ref_type": string,"p_user": string }; Returns: undefined
                           },
"rotate_qr":
{ Args: { "p_code": string,"p_user": string }; Returns: string
                           },
"save_appliance_analysis":
{ Args: { "p_job": string,"p_result": Json }; Returns: undefined
                           },
"save_appliance_review":
{ Args: { "p_appliance": string,"p_labels": Json,"p_name": string,"p_steps": Json,"p_user": string }; Returns: string
                           },
"save_appliance_translation":
{ Args: { "p_cost": number,"p_input_tokens": number,"p_job": string,"p_labels": Json,"p_lang": string,"p_output_tokens": number,"p_steps": Json,"p_summary": Json }; Returns: undefined
                           },
"save_section_translations":
{ Args: { "p_cost": number,"p_input_tokens": number,"p_job": string,"p_lang": string,"p_model": string,"p_output_tokens": number,"p_sections": Json }; Returns: undefined
                           },
"stale_anonymous_users":
{ Args: { "p_days": number,"p_limit": number }; Returns: string[]
                           },
"start_appliance_analysis":
{ Args: { "p_appliance": string,"p_global_daily_max"?: number,"p_ip_daily_max"?: number,"p_ip_hash"?: string,"p_mode": string,"p_user": string }; Returns: {
              "job_id": string,"result": string
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const

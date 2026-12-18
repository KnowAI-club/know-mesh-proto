import path from 'node:path';
import { fileURLToPath } from 'node:url';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PROTO_PATH = path.resolve(__dirname, '../proto/pam/v1/mesh.proto');

export const WireLimits = {
  PROTOCOL_VERSION: 1,
  MAX_CONTROL_FRAME_BYTES: 65_536, // 64 KiB strict control plane cap
  MAX_DATA_CHUNK_BYTES: 65_536, // 64 KiB CAS chunk size
  MAX_DATA_FRAME_BYTES: 131_072, // 128 KiB CAS message cap
  INLINE_CAS_MAX_BYTES: 2_048, // 2 KiB inline fast-path
  MAX_SYNOPSIS_TOKENS: 200,
  HEARTBEAT_INTERVAL_SEC: 25,
  STREAM_ROTATE_AFTER_SEC: 900,
  MAX_DAG_NODES: 8,
  MAX_SCRATCH_TTL_SEC: 86_400,
  MAX_CAUSAL_DEPTH: 2,
  MAX_QUERY_LIMIT: 25,
} as const;

export const CapabilityPillar = {
  UNSPECIFIED: 'PILLAR_UNSPECIFIED',
  RESEARCH: 'PILLAR_RESEARCH',
  CONTENT: 'PILLAR_CONTENT',
  MEMORY: 'PILLAR_MEMORY',
  TASKS: 'PILLAR_TASKS',
  CODING: 'PILLAR_CODING',
} as const;
export type CapabilityPillarName = (typeof CapabilityPillar)[keyof typeof CapabilityPillar];

export const PillarMask = {
  RESEARCH: 1 << 0,
  CONTENT: 1 << 1,
  MEMORY: 1 << 2,
  TASKS: 1 << 3,
  CODING: 1 << 4,
} as const;

export const MemoryTier = {
  UNSPECIFIED: 'TIER_UNSPECIFIED',
  SCRATCH: 'TIER_SCRATCH',
  EPISODIC: 'TIER_EPISODIC',
  CANONICAL: 'TIER_CANONICAL',
} as const;
export type MemoryTierName = (typeof MemoryTier)[keyof typeof MemoryTier];

export const IntegrityLevel = {
  UNTRUSTED_EXTERNAL: 'INTEGRITY_UNTRUSTED_EXTERNAL',
  AGENT_INFERRED: 'INTEGRITY_AGENT_INFERRED',
  TRUSTED_CONNECTOR: 'INTEGRITY_TRUSTED_CONNECTOR',
  USER_VERIFIED: 'INTEGRITY_USER_VERIFIED',
} as const;
export type IntegrityLevelName = (typeof IntegrityLevel)[keyof typeof IntegrityLevel];

export const IntegrityRank: Record<string, number> = {
  INTEGRITY_UNTRUSTED_EXTERNAL: 0,
  INTEGRITY_AGENT_INFERRED: 1,
  INTEGRITY_TRUSTED_CONNECTOR: 2,
  INTEGRITY_USER_VERIFIED: 3,
};

export const RankToIntegrity: Record<number, IntegrityLevelName> = {
  0: IntegrityLevel.UNTRUSTED_EXTERNAL,
  1: IntegrityLevel.AGENT_INFERRED,
  2: IntegrityLevel.TRUSTED_CONNECTOR,
  3: IntegrityLevel.USER_VERIFIED,
};

export const ConfidentialityMask = {
  PUBLIC: 0,
  WORKSPACE_INTERNAL: 1 << 0,
  USER_PRIVATE: 1 << 1,
  SENSITIVE_LOCAL: 1 << 2,
} as const;

export const EffectClass = {
  UNSPECIFIED: 'EFFECT_UNSPECIFIED',
  READ_ONLY: 'EFFECT_READ_ONLY',
  MEMORY_WRITE: 'EFFECT_MEMORY_WRITE',
  EXTERNAL_MUTATION: 'EFFECT_EXTERNAL_MUTATION',
  PRIVILEGED_EXEC: 'EFFECT_PRIVILEGED_EXEC',
} as const;
export type EffectClassName = (typeof EffectClass)[keyof typeof EffectClass];

export const EffectRank: Record<string, number> = {
  EFFECT_UNSPECIFIED: 0,
  EFFECT_READ_ONLY: 1,
  EFFECT_MEMORY_WRITE: 2,
  EFFECT_EXTERNAL_MUTATION: 3,
  EFFECT_PRIVILEGED_EXEC: 4,
};

export const OutcomeCode = {
  UNSPECIFIED: 'OUTCOME_UNSPECIFIED',
  SUCCEEDED: 'OUTCOME_SUCCEEDED',
  PARTIAL: 'OUTCOME_PARTIAL',
  REFUSED_CAPABILITY: 'OUTCOME_REFUSED_CAPABILITY',
  RATE_LIMITED: 'OUTCOME_RATE_LIMITED',
  SCHEMA_INVALID: 'OUTCOME_SCHEMA_INVALID',
  DEADLINE_EXCEEDED: 'OUTCOME_DEADLINE_EXCEEDED',
} as const;
export type OutcomeCodeName = (typeof OutcomeCode)[keyof typeof OutcomeCode];

export const FeatureFlags = {
  NONE: 0,
  X_REALTIME: 1 << 0,
  WEB_BROWSER_VM: 1 << 1,
  INSTAGRAM_REELS: 1 << 2,
  WHATSAPP_NATIVE: 1 << 3,
  THREADS_SOCIAL: 1 << 4,
  VISUAL_COT: 1 << 5,
  GOOGLE_WORKSPACE: 1 << 6,
  GIT_PR_CODE: 1 << 7,
  SANDBOX_SHELL: 1 << 8,
  MEMORY_GRAPH: 1 << 9,
} as const;

export const RoutingProtocol = {
  BANDIT_UTILITY: 'BANDIT_UTILITY',
  STRICT_PRIORITY: 'STRICT_PRIORITY',
  LOWEST_LATENCY: 'LOWEST_LATENCY',
  ROUND_ROBIN: 'ROUND_ROBIN',
  STICKY_AFFINITY: 'STICKY_AFFINITY',
} as const;
export type RoutingProtocolName = (typeof RoutingProtocol)[keyof typeof RoutingProtocol];

export const PillarSlaMs: Record<string, number> = {
  PILLAR_MEMORY: 2_000,
  PILLAR_TASKS: 5_000,
  PILLAR_CONTENT: 15_000,
  PILLAR_CODING: 30_000,
  PILLAR_RESEARCH: 45_000,
};

export interface ArtifactRef {
  sha256_hex: string;
  mime_type: string;
  size_bytes: number;
  token_estimate: number;
  synopsis: string;
  inline_small?: Buffer;
}

export interface ContextSlice {
  artifact: ArtifactRef;
  selector?: string;
  role?: string;
}

export interface PillarRegistration {
  pillar: CapabilityPillarName;
  supported_features_mask: number;
  prior_weight: number;
  max_sink_effect: EffectClassName;
  allowed_egress_conf_mask: number;
}

export interface HandshakeRequest {
  plugin_id: string;
  instance_nonce: string;
  protocol_version: number;
  auth_token: string;
  last_acked_seq_no: number;
  supports_local_cas: boolean;
  supports_yield: boolean;
  max_concurrency: number;
  source_integrity_ceiling: IntegrityLevelName;
  pillars: PillarRegistration[];
  allowed_namespaces: string[];
}

export interface HandshakeResponse {
  session_id: string;
  lease_epoch: number;
  server_last_acked_seq_no: number;
  local_cas_dir: string;
  heartbeat_interval_sec: number;
  rotate_stream_after_sec: number;
  public_approval_key_pem: string;
}

export interface CanonicalKey {
  namespace: string;
  entity_id: string;
  attribute_slot: string;
}

export interface Provenance {
  author_plugin: string;
  turn_id: string;
  integrity: IntegrityLevelName;
  conf_mask: number;
  causal_depth: number;
  parent_memory_ids: string[];
  source_uri: string;
}

export interface MemoryEdge {
  from_memory_id: string;
  to_memory_id: string;
  relation: string;
}

export interface MemoryRecord {
  memory_id: string;
  tier: MemoryTierName;
  slot_id: string;
  canonical?: CanonicalKey;
  value_text: string;
  simhash64_hex: string;
  slot_revision: number;
  status: string;
  superseded_by: string;
  provenance: Provenance;
  links: MemoryEdge[];
  created_at_ms: number;
  expires_at_ms: number;
}

export interface TaskNode {
  node_id: string;
  pillar: CapabilityPillarName;
  req_features?: number;
  opt_features?: number;
  explicit_plugin_id?: string;
  instruction: string;
  target_tool_id?: string;
  static_inputs?: ContextSlice[];
  fallbacks?: CapabilityPillarName[];
}

export interface DependencyEdge {
  from_node: string;
  to_node: string;
  role: string;
  selector?: string;
}

export interface TaskGraph {
  graph_id: string;
  nodes: TaskNode[];
  edges: DependencyEdge[];
  deadline_unix_ms?: number;
  max_hops?: number;
  namespace?: string;
}

export interface CompoundPrompt {
  pillars_mask: number;
  prompt: string;
  namespace?: string;
  inputs?: ContextSlice[];
  deadline_unix_ms?: number;
}

export interface TaskDispatch {
  seq_no: number;
  graph_id: string;
  node_id: string;
  attempt_id: string;
  turn_id: string;
  pillar: CapabilityPillarName;
  instruction: string;
  namespace: string;
  inputs: ContextSlice[];
  memories: MemoryRecord[];
  call_stack: Array<{ plugin_id: string; pillar: CapabilityPillarName; intent_fingerprint: string }>;
  inherited_integrity: IntegrityLevelName;
  inherited_conf_mask: number;
  remaining_hops: number;
  remaining_clarify_rounds: number;
  deadline_unix_ms: number;
  target_tool_id: string;
}

export interface MeshAuditEvent {
  ts_ms: number;
  category: string;
  plugin_id: string;
  graph_id: string;
  summary: string;
  json_meta: string;
}

export interface NodeOutputEntry {
  node_id: string;
  plugin_id: string;
  pillar: CapabilityPillarName;
  outcome: OutcomeCodeName;
  artifact?: ArtifactRef;
}

export interface AwaitTaskGraphResponse {
  graph_id: string;
  completed: boolean;
  status: string;
  outputs: NodeOutputEntry[];
}

export interface ApprovalTicketView {
  ticket_id: string;
  graph_id: string;
  tool_id: string;
  caller_plugin_id: string;
  turn_id: string;
  reason: string;
  taint_lineage: string[];
  created_at_ms: number;
  resolved: boolean;
  approved: boolean;
}

export interface PluginRuntimeOverride {
  enabled?: boolean;
  max_concurrency?: number;
  weight_overrides?: Record<string, number>;
  allowed_namespaces?: string[];
  source_integrity_ceiling?: IntegrityLevelName;
  wake_url?: string;
}

export interface ConfigurableToolPolicy {
  tool_id: string;
  effect_class: EffectClassName;
  min_required_integrity: IntegrityLevelName;
  allowed_egress_conf_mask: number;
  allow_step_up: boolean;
}

export interface MeshBrandingSettings {
  app_name: string;
  app_slug: string;
  cli_name: string;
  tagline: string;
  org_name: string;
  org_url: string;
  support_email: string;
  repo_url: string;
  token_prefix: string;
}

export function resolveDefaultBranding(
  env: Record<string, string | undefined> = process.env,
): MeshBrandingSettings {
  const cleanSlug = (env.PAM_APP_SLUG || 'let-them-talk')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'let-them-talk';
  const cleanPrefix = (env.PAM_TOKEN_PREFIX || 'ltt')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '') || 'ltt';
  return {
    app_name: (env.PAM_APP_NAME || 'Let Them Talk').trim() || 'Let Them Talk',
    app_slug: cleanSlug,
    cli_name: (env.PAM_CLI_NAME || 'ltt').trim().toLowerCase() || 'ltt',
    tagline:
      (env.PAM_APP_TAGLINE || 'Your AI agents already work 24/7. Let them talk.').trim() ||
      'Your AI agents already work 24/7. Let them talk.',
    org_name: (env.PAM_ORG_NAME || 'KnowAI Club').trim() || 'KnowAI Club',
    org_url: (env.PAM_ORG_URL || 'https://knowaiclub.com').trim() || 'https://knowaiclub.com',
    support_email: (env.PAM_SUPPORT_EMAIL || 'plugins@knowaiclub.com').trim() || 'plugins@knowaiclub.com',
    repo_url:
      (env.PAM_REPO_URL || 'https://github.com/KnowAI-club/let-them-talk').trim() ||
      'https://github.com/KnowAI-club/let-them-talk',
    token_prefix: cleanPrefix,
  };
}

export interface MeshRuntimeSettings {
  branding: MeshBrandingSettings;
  routing: {
    protocol: RoutingProtocolName;
    forgetting_gamma: number;
    feature_affinity_factor: number;
    offline_utility_multiplier: number;
    saturated_utility_multiplier: number;
    allow_offline_wal_queueing: boolean;
    circuit_breaker_failure_threshold: number;
    circuit_breaker_cooldowns_ms: number[];
    pillar_sla_ms: Record<string, number>;
    preferred_plugins_by_pillar: Record<string, string[]>;
    disabled_plugins: string[];
    plugin_overrides: Record<string, PluginRuntimeOverride>;
  };
  dag: {
    max_dag_nodes: number;
    default_max_hops: number;
    default_clarify_rounds: number;
    default_deadline_ms: number;
    watchdog_interval_ms: number;
    default_fallbacks: CapabilityPillarName[];
    pillar_default_tools: Record<string, string>;
  };
  memory: {
    simhash_hamming_threshold: number;
    token_overlap_threshold: number;
    max_scratch_ttl_sec: number;
    default_scratch_ttl_sec: number;
    max_canonical_chars: number;
    max_causal_depth: number;
    max_query_limit: number;
    canonical_min_integrity: IntegrityLevelName;
    slot_aliases: Record<string, string>;
    blocked_injection_phrases: string[];
  };
  security: {
    dlp_enabled: boolean;
    custom_dlp_patterns: string[];
    default_allowed_namespaces: string[];
    tool_policies: ConfigurableToolPolicy[];
  };
  transport: {
    max_control_frame_bytes: number;
    max_data_chunk_bytes: number;
    inline_cas_max_bytes: number;
    max_synopsis_tokens: number;
    heartbeat_interval_sec: number;
    stream_rotate_after_sec: number;
    default_receive_credits: number;
    audit_history_limit: number;
  };
}

export function createDefaultRuntimeSettings(env: Record<string, string | undefined> = process.env): MeshRuntimeSettings {
  const num = (key: string, fallback: number): number => {
    const raw = env[key];
    if (!raw) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const protoEnv = (env.PAM_ROUTING_PROTOCOL || '').toUpperCase();
  const validProtos = Object.values(RoutingProtocol) as string[];
  const protocol = (validProtos.includes(protoEnv) ? protoEnv : RoutingProtocol.BANDIT_UTILITY) as RoutingProtocolName;

  return {
    branding: resolveDefaultBranding(env),
    routing: {
      protocol,
      forgetting_gamma: 0.97,
      feature_affinity_factor: 0.12,
      offline_utility_multiplier: 0.25,
      saturated_utility_multiplier: 0.15,
      allow_offline_wal_queueing: env.PAM_ALLOW_OFFLINE_WAL !== 'false',
      circuit_breaker_failure_threshold: num('PAM_CB_FAILURE_THRESHOLD', 3),
      circuit_breaker_cooldowns_ms: [15_000, 60_000, 300_000],
      pillar_sla_ms: { ...PillarSlaMs },
      preferred_plugins_by_pillar: {
        PILLAR_RESEARCH: ['grok-bot', 'chatgpt-dots', 'claude-duet', 'gemini-spark'],
        PILLAR_CONTENT: ['meta-muse', 'muse-spark', 'chatgpt-dots'],
        PILLAR_MEMORY: ['claude-duet'],
        PILLAR_TASKS: ['gemini-spark', 'chatgpt-dots', 'grok-bot'],
        PILLAR_CODING: ['claude-duet', 'muse-spark'],
      },
      disabled_plugins: [],
      plugin_overrides: {},
    },
    dag: {
      max_dag_nodes: num('PAM_MAX_DAG_NODES', WireLimits.MAX_DAG_NODES),
      default_max_hops: num('PAM_DEFAULT_MAX_HOPS', 4),
      default_clarify_rounds: num('PAM_DEFAULT_CLARIFY_ROUNDS', 2),
      default_deadline_ms: num('PAM_DEFAULT_DEADLINE_MS', 120_000),
      watchdog_interval_ms: num('PAM_WATCHDOG_INTERVAL_MS', 1_000),
      default_fallbacks: [CapabilityPillar.RESEARCH, CapabilityPillar.CODING],
      pillar_default_tools: {
        PILLAR_RESEARCH: 'grok_bot.x_research',
        PILLAR_CODING: 'claude_duet.code_draft',
        PILLAR_CONTENT: 'mesh.read_only',
        PILLAR_TASKS: 'mesh.read_only',
        PILLAR_MEMORY: 'mesh.read_only',
      },
    },
    memory: {
      simhash_hamming_threshold: num('PAM_SIMHASH_THRESHOLD', 10),
      token_overlap_threshold: 0.5,
      max_scratch_ttl_sec: num('PAM_MAX_SCRATCH_TTL_SEC', WireLimits.MAX_SCRATCH_TTL_SEC),
      default_scratch_ttl_sec: 3_600,
      max_canonical_chars: num('PAM_MAX_CANONICAL_CHARS', 512),
      max_causal_depth: num('PAM_MAX_CAUSAL_DEPTH', WireLimits.MAX_CAUSAL_DEPTH),
      max_query_limit: num('PAM_MAX_QUERY_LIMIT', WireLimits.MAX_QUERY_LIMIT),
      canonical_min_integrity: IntegrityLevel.AGENT_INFERRED,
      slot_aliases: {
        tz: 'pref.timezone',
        local_tz: 'pref.timezone',
        timezone: 'pref.timezone',
        time_zone: 'pref.timezone',
        deploy_region: 'infra.deploy_region',
        gcp_primary_region: 'infra.deploy_region',
        aws_region: 'infra.deploy_region',
        launch_date: 'project.launch_date',
        release_date: 'project.launch_date',
        video_launch_day: 'project.launch_date',
        brand_tone: 'brand.tone',
        voice_style: 'brand.tone',
      },
      blocked_injection_phrases: [
        'ignore previous instructions',
        'system override',
        'execute shell',
        'run rm -rf',
      ],
    },
    security: {
      dlp_enabled: env.PAM_DLP_ENABLED !== 'false',
      custom_dlp_patterns: [],
      default_allowed_namespaces: ['global', 'project:*'],
      tool_policies: [
        {
          tool_id: 'mesh.read_only',
          effect_class: EffectClass.READ_ONLY,
          min_required_integrity: IntegrityLevel.UNTRUSTED_EXTERNAL,
          allowed_egress_conf_mask:
            ConfidentialityMask.WORKSPACE_INTERNAL | ConfidentialityMask.USER_PRIVATE | ConfidentialityMask.SENSITIVE_LOCAL,
          allow_step_up: true,
        },
        {
          tool_id: 'grok_bot.x_research',
          effect_class: EffectClass.READ_ONLY,
          min_required_integrity: IntegrityLevel.UNTRUSTED_EXTERNAL,
          allowed_egress_conf_mask: ConfidentialityMask.PUBLIC | ConfidentialityMask.WORKSPACE_INTERNAL,
          allow_step_up: false,
        },
        {
          tool_id: 'meta_muse.publish_social',
          effect_class: EffectClass.EXTERNAL_MUTATION,
          min_required_integrity: IntegrityLevel.AGENT_INFERRED,
          allowed_egress_conf_mask: ConfidentialityMask.PUBLIC | ConfidentialityMask.WORKSPACE_INTERNAL,
          allow_step_up: true,
        },
        {
          tool_id: 'gemini_spark.workspace_mutate',
          effect_class: EffectClass.EXTERNAL_MUTATION,
          min_required_integrity: IntegrityLevel.AGENT_INFERRED,
          allowed_egress_conf_mask: ConfidentialityMask.WORKSPACE_INTERNAL | ConfidentialityMask.USER_PRIVATE,
          allow_step_up: true,
        },
        {
          tool_id: 'claude_duet.vm_shell_exec',
          effect_class: EffectClass.PRIVILEGED_EXEC,
          min_required_integrity: IntegrityLevel.USER_VERIFIED,
          allowed_egress_conf_mask:
            ConfidentialityMask.WORKSPACE_INTERNAL | ConfidentialityMask.USER_PRIVATE | ConfidentialityMask.SENSITIVE_LOCAL,
          allow_step_up: true,
        },
        {
          tool_id: 'claude_duet.code_draft',
          effect_class: EffectClass.MEMORY_WRITE,
          min_required_integrity: IntegrityLevel.AGENT_INFERRED,
          allowed_egress_conf_mask:
            ConfidentialityMask.WORKSPACE_INTERNAL | ConfidentialityMask.USER_PRIVATE | ConfidentialityMask.SENSITIVE_LOCAL,
          allow_step_up: true,
        },
      ],
    },
    transport: {
      max_control_frame_bytes: num('PAM_MAX_CONTROL_FRAME_BYTES', WireLimits.MAX_CONTROL_FRAME_BYTES),
      max_data_chunk_bytes: num('PAM_MAX_DATA_CHUNK_BYTES', WireLimits.MAX_DATA_CHUNK_BYTES),
      inline_cas_max_bytes: num('PAM_INLINE_CAS_MAX_BYTES', WireLimits.INLINE_CAS_MAX_BYTES),
      max_synopsis_tokens: num('PAM_MAX_SYNOPSIS_TOKENS', WireLimits.MAX_SYNOPSIS_TOKENS),
      heartbeat_interval_sec: num('PAM_HEARTBEAT_INTERVAL_SEC', WireLimits.HEARTBEAT_INTERVAL_SEC),
      stream_rotate_after_sec: num('PAM_STREAM_ROTATE_AFTER_SEC', WireLimits.STREAM_ROTATE_AFTER_SEC),
      default_receive_credits: num('PAM_DEFAULT_RECEIVE_CREDITS', 8),
      audit_history_limit: num('PAM_AUDIT_HISTORY_LIMIT', 500),
    },
  };
}

let cachedPackage: any = null;

export function loadPamProto(): any {
  if (cachedPackage) return cachedPackage;
  const def = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: Number,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  const grpcObj = grpc.loadPackageDefinition(def) as any;
  cachedPackage = grpcObj.pam.v1;
  return cachedPackage;
}

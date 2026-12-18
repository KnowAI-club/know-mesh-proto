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

<div align="center">

<img src="./assets/logo.svg" width="80" height="80" alt="@let-them-talk/proto" />

# `@let-them-talk/proto`

**Canonical Protobuf v2.0 Wire ABI, Runtime Settings Schema & Zero-`protoc` gRPC Loader for Let Them Talk.**

[![Release: v1.1.0](https://img.shields.io/badge/Release-v1.1.0-brightgreen.svg)](https://github.com/KnowAI-club/let-them-talk-proto/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Protobuf: v2.0 (proto3)](https://img.shields.io/badge/Protobuf-v2.0%20(proto3)-6e56cf.svg)](./proto/pam/v1/mesh.proto)
[![Loader: Zero-protoc](https://img.shields.io/badge/Loader-Zero--protoc-0ea5e9.svg)](./src/index.ts)
[![Node: >=22.18](https://img.shields.io/badge/Node-%3E%3D22.18-339933.svg)](./package.json)

</div>

---

## Role in the Let Them Talk Ecosystem

`@let-them-talk/proto` (`KnowAI-club/let-them-talk-proto`) is the **single source of truth** for every wire contract, enum, bitmask, transport limit, and runtime settings schema across the **Let Them Talk** 24/7 personal agent mesh. Zero REST APIs exist on the internal spine — every Control Server, Plugin Driver, CLI, and Cloud Ingress Adapter speaks strictly typed HTTP/2 gRPC loaded directly at runtime via `@grpc/proto-loader` (requiring **zero `protoc` binary installation**).

| Repository | Relationship |
| :--- | :--- |
| **[`KnowAI-club/let-them-talk`](https://github.com/KnowAI-club/let-them-talk)** | Parent umbrella repo (mounts this package at `packages/proto`) |
| **[`KnowAI-club/let-them-talk-core`](https://github.com/KnowAI-club/let-them-talk-core)** | Implements `ControlPlaneService`, `ArtifactCasService`, and `MemoryGovernanceService` |
| **[`KnowAI-club/let-them-talk-plugins`](https://github.com/KnowAI-club/let-them-talk-plugins)** | Consumes this ABI in `PamPluginDriver`, `CloudIngressServer`, and all 6 official agent bundles |
| **[`KnowAI-club/let-them-talk-claude-plugin`](https://github.com/KnowAI-club/let-them-talk-claude-plugin)** | Official Anthropic Claude Directory plugin |
| **[`KnowAI-club/let-them-talk-gemini-extension`](https://github.com/KnowAI-club/let-them-talk-gemini-extension)** | Official Google Gemini CLI extension |

---

## Architecture: The 3 Pure-gRPC Services (`package pam.v1`)

```mermaid
flowchart LR
  Client["PamPluginDriver / CLI / Mission Control UI"]

  subgraph Spine["pam.v1 Pure-gRPC Wire Contract (proto/pam/v1/mesh.proto)"]
    S1["ControlPlaneService — Handshake, OpenControlStream, SubmitTaskGraph, AwaitTaskGraph, ReportArtifactFeedback (<= 64 KiB frames)"]
    S2["ArtifactCasService — UploadArtifact, DownloadArtifact (Independent HTTP/2 64 KiB SHA-256 Chunked Streams)"]
    S3["MemoryGovernanceService — PutMemory, QueryMemory, LinkMemory, ResolveMemoryConflict, InspectRoutes, Approval Tickets, Runtime Settings, WatchMeshEvents"]
  end

  Server["ControlPlaneServer (SQLite WAL + FTS5 + CAS Vault + DIFC Engine)"]

  Client <-->|"HTTP/2 Control Spine"| S1
  Client <-->|"HTTP/2 Binary Data Plane"| S2
  Client <-->|"HTTP/2 Memory, Routing & Governance"| S3
  S1 & S2 & S3 <--> Server
```

---

## Complete gRPC Service & RPC Reference

### 1. `pam.v1.ControlPlaneService`

| RPC | Mode | Request | Response | Summary |
| :--- | :--- | :--- | :--- | :--- |
| `Handshake` | Unary | `HandshakeRequest` | `HandshakeResponse` | Validates `protocol_version == 1` & HMAC/Bearer `auth_token`; atomically increments `lease_epoch` in SQLite to fence zombie streams; registers pillars, capabilities & namespaces; returns `local_cas_dir` when co-located. |
| `OpenControlStream` | Bi-Di Stream | `stream PluginControlFrame` | `stream ServerControlFrame` | Persistent full-duplex HTTP/2 spine. Fences every incoming frame by `lease_epoch`, replays unacked SQLite `outbound_wal` dispatches (`seq_no > last_acked_seq_no`), and carries `TaskDispatch`, `TaskYield`, `TaskResume`, `TaskComplete`, `TaskProgress`, `DataHeartbeat`, and `CursorAck`. |
| `SubmitTaskGraph` | Unary | `SubmitTaskGraphRequest` | `SubmitTaskGraphResponse` | Accepts an explicit `TaskGraph` or multi-pillar `CompoundPrompt`. Runs Kahn's acyclicity check, decomposes compound prompts into 1-pillar-per-node DAGs, enforces DIFC gates (minting `approval_ticket_id` on step-up), and schedules root nodes. |
| `AwaitTaskGraph` | Unary | `AwaitTaskGraphRequest` | `AwaitTaskGraphResponse` | Blocks up to `timeout_ms` (`≤ 120000`) until all nodes settle; returns `completed`, `status` (`RUNNING \| COMPLETED \| FAILED \| NOT_FOUND`), and terminal `NodeOutputEntry` artifacts. |
| `ReportArtifactFeedback` | Unary | `ArtifactFeedbackRequest` | `Ack` | Consumer agent NACK (`accepted = false`) back-propagating quality penalties to the upstream producer's Beta-Bernoulli posterior and 3-strike circuit breaker. |

### 2. `pam.v1.ArtifactCasService`

| RPC | Mode | Request | Response | Summary |
| :--- | :--- | :--- | :--- | :--- |
| `UploadArtifact` | Client Stream | `stream ArtifactChunk` | `ArtifactRef` | Streams `≤ 64 KiB` binary chunks, computes incremental SHA-256, verifies optional expected digest, commits atomically (`tmp → fsync → rename`) into the CAS vault, and returns the 32-byte hex `ArtifactRef`. |
| `DownloadArtifact` | Server Stream | `DownloadArtifactRequest` | `stream ArtifactChunk` | Streams an artifact blob in `64 KiB` chunks from `offset`. If `selector` (`L10-L40` or `$.json.path`) is provided, extracts the projected `ContextSlice` server-side before streaming. |

### 3. `pam.v1.MemoryGovernanceService`

| RPC | Mode | Request | Response | Summary |
| :--- | :--- | :--- | :--- | :--- |
| `PutMemory` | Unary | `PutMemoryRequest` | `PutMemoryResponse` | Writes `TIER_SCRATCH`, `TIER_EPISODIC`, or `TIER_CANONICAL` with namespace RBAC, `causal_depth ≤ 2`, DLP redaction, non-escalating DIFC taint inheritance, `expected_slot_revision` CAS, slot alias normalization, and FTS5 + 64-bit SimHash conflict quarantine. |
| `QueryMemory` | Unary | `QueryMemoryRequest` | `QueryMemoryResponse` | Searches requested tiers via sanitized FTS5 `MATCH` (excluding `TIER_SCRATCH`), updates the caller's server-side `TurnContext` taint lattice, and returns `resulting_turn_integrity` + `resulting_turn_conf_mask`. |
| `LinkMemory` | Unary | `LinkMemoryRequest` | `Ack` | Inserts directed causal graph edges (`DEPENDS_ON`, `PART_OF`, `CONFLICT_WITH`, `DERIVED_FROM`) in `memory_links`. |
| `ResolveMemoryConflict` | Unary | `ResolveConflictRequest` | `MemoryRecord` | Atomically promotes `winning_memory_id` (`CONFLICTED` / `PROPOSED` → `ACTIVE`), supersedes `losing_memory_id`, and inserts a `RESOLVED_OVER` edge. |
| `InspectRoutes` | Unary | `InspectRoutesRequest` | `InspectRoutesResponse` | Dry-runs the active routing protocol for `(pillar, req_features, opt_features)` and returns candidate scores (`utility_score`, `beta_quality_mean`, `estimated_wait_ms`, `circuit_open`, `online`, `inflight`). |
| `ListApprovalTickets` | Unary | `ListTicketsRequest` | `ListTicketsResponse` | Lists SQLite-persisted Ed25519 DIFC step-up approval tickets (including `taint_lineage[]`) across restarts. |
| `GrantStepUpApproval` | Unary | `StepUpApprovalDecision` | `Ack` | Verifies an Ed25519 signature over `ticket_id` and immediately resumes the paused high-effect task graph. |
| `GetRuntimeSettings` | Unary | `GetSettingsRequest` | `RuntimeSettingsPayload` | Returns the SQLite-persisted `MeshRuntimeSettings` JSON, monotonic `revision`, `updated_at_ms`, and `updated_by`. |
| `UpdateRuntimeSettings` | Unary | `UpdateSettingsRequest` | `RuntimeSettingsPayload` | Validates, merges (`merge = true`) or replaces `MeshRuntimeSettings` in SQLite, and hot-reloads all subsystems with zero restart. |
| `ResetRuntimeSettings` | Unary | `ResetSettingsRequest` | `RuntimeSettingsPayload` | Resets `MeshRuntimeSettings` to environment/default values and hot-reloads immediately. |
| `WatchMeshEvents` | Server Stream | `WatchFilter` | `stream MeshAuditEvent` | Live server-streaming audit feed (`TRANSPORT`, `ROUTER`, `DAG`, `MEMORY`, `DIFC`, `APPROVAL`, `SETTINGS`). |

---

## Bitmasks, Enums & Lattice Constants

### Capability Pillars (`CapabilityPillar`, `PillarMask`, `PillarSlaMs`)

| Pillar Enum | `PillarMask` Bit | Decimal | Default `PillarSlaMs` |
| :--- | :--- | :--- | :--- |
| `PILLAR_RESEARCH` | `1 << 0` | `1` | `45,000 ms` |
| `PILLAR_CONTENT` | `1 << 1` | `2` | `15,000 ms` |
| `PILLAR_MEMORY` | `1 << 2` | `4` | `2,000 ms` |
| `PILLAR_TASKS` | `1 << 3` | `8` | `5,000 ms` |
| `PILLAR_CODING` | `1 << 4` | `16` | `30,000 ms` |

### Standardized Feature Flags (`FeatureFlags`)

| Flag | Bit | Flag | Bit |
| :--- | :--- | :--- | :--- |
| `NONE` | `0` | `VISUAL_COT` | `1 << 5` (`32`) |
| `X_REALTIME` | `1 << 0` (`1`) | `GOOGLE_WORKSPACE` | `1 << 6` (`64`) |
| `WEB_BROWSER_VM` | `1 << 1` (`2`) | `GIT_PR_CODE` | `1 << 7` (`128`) |
| `INSTAGRAM_REELS` | `1 << 2` (`4`) | `SANDBOX_SHELL` | `1 << 8` (`256`) |
| `WHATSAPP_NATIVE` | `1 << 3` (`8`) | `MEMORY_GRAPH` | `1 << 9` (`512`) |
| `THREADS_SOCIAL` | `1 << 4` (`16`) | | |

### DIFC Integrity (`IntegrityLevel` / `IntegrityRank`) & Confidentiality (`ConfidentialityMask`)

| Biba Integrity Level | Rank | Description |
| :--- | :--- | :--- |
| `INTEGRITY_UNTRUSTED_EXTERNAL` | `0` | Live web, X posts, inbound emails/webhooks |
| `INTEGRITY_AGENT_INFERRED` | `1` | Derived by an agent from clean context |
| `INTEGRITY_TRUSTED_CONNECTOR` | `2` | Deterministic workspace or system telemetry |
| `INTEGRITY_USER_VERIFIED` | `3` | Direct human prompt or Ed25519 step-up approval signature |

| Bell-LaPadula Confidentiality Mask | Bit | Value |
| :--- | :--- | :--- |
| `PUBLIC` | `0` | `0` |
| `WORKSPACE_INTERNAL` | `1 << 0` | `1` |
| `USER_PRIVATE` | `1 << 1` | `2` |
| `SENSITIVE_LOCAL` | `1 << 2` | `4` |

### Hot-Swappable Routing Protocols (`RoutingProtocol`)

| Enum Value | Behavior |
| :--- | :--- |
| `BANDIT_UTILITY` | Discounted Beta-Bernoulli quality posterior × feature affinity × Little's Law queueing delay *(default)* |
| `STRICT_PRIORITY` | Follows `preferred_plugins_by_pillar[pillar]` in strict order, skipping offline/disabled/circuit-open plugins |
| `LOWEST_LATENCY` | Ranks eligible plugins by lowest EWMA latency and estimated wait time |
| `ROUND_ROBIN` | Cycles deterministically across eligible plugins per pillar |
| `STICKY_AFFINITY` | Pins each pillar to the last healthy plugin that succeeded until offline, saturated, or circuit-open |

---

## TypeScript Usage Example

```ts
import grpc from '@grpc/grpc-js';
import {
  loadPamProto,
  CapabilityPillar,
  RoutingProtocol,
  WireLimits,
  resolveDefaultBranding,
} from '@let-them-talk/proto';

// 1. Load pam.v1 gRPC services directly at runtime (zero protoc required)
const pam = loadPamProto();

// 2. Connect to MemoryGovernanceService with canonical wire caps
const client = new pam.MemoryGovernanceService(
  '127.0.0.1:50051',
  grpc.credentials.createInsecure(),
  {
    'grpc.max_send_message_length': WireLimits.MAX_DATA_FRAME_BYTES,
    'grpc.max_receive_message_length': WireLimits.MAX_DATA_FRAME_BYTES,
  },
);

// 3. Resolve white-label branding from environment
const branding = resolveDefaultBranding();
console.log(`Connected to ${branding.app_name} (${branding.app_slug})`);

// 4. Inspect routes for a capability pillar
client.InspectRoutes(
  { pillar: CapabilityPillar.CODING, req_features: 0, opt_features: 0 },
  (err: Error | null, res: unknown) => {
    if (err) throw err;
    console.log('Active candidates:', res);
  },
);

// 5. Hot-swap routing protocol live with zero restart
client.UpdateRuntimeSettings(
  {
    settings_json: JSON.stringify({ routing: { protocol: RoutingProtocol.STRICT_PRIORITY } }),
    actor: 'sdk-example',
    merge: true,
  },
  (err: Error | null, res: unknown) => {
    if (err) throw err;
    console.log('Updated settings revision:', res);
  },
);
```

---

## Wire Frame Caps & Transport Invariants (`WireLimits`)

Both `ControlPlaneServer` and `PamPluginDriver` enforce strict channel message length caps (`grpc.max_send_message_length` and `grpc.max_receive_message_length` set to `WireLimits.MAX_DATA_FRAME_BYTES` = `131,072` bytes) alongside these protocol invariants:

| Constant (`WireLimits`) | Value | Enforcement & Purpose |
| :--- | :--- | :--- |
| `PROTOCOL_VERSION` | `1` | Checked during `Handshake`; rejects ABI-incompatible plugin binaries immediately. |
| `MAX_CONTROL_FRAME_BYTES` | `65,536` (`64 KiB`) | Strict control-plane frame cap preventing Head-of-Line blocking and SQLite WAL bloat. |
| `MAX_DATA_CHUNK_BYTES` | `65,536` (`64 KiB`) | Chunk size for `ArtifactCasService` streaming uploads/downloads across remote containers. |
| `MAX_DATA_FRAME_BYTES` | `131,072` (`128 KiB`) | Hard `grpc.max_send_message_length` / `grpc.max_receive_message_length` channel cap. |
| `INLINE_CAS_MAX_BYTES` | `2,048` (`2 KiB`) | Fast-path inline threshold in `ArtifactRef.inline_small` to skip extra CAS round-trips. |
| `MAX_SYNOPSIS_TOKENS` | `200` | Bounded digest size in `ArtifactRef.synopsis` preventing unbounded transcript growth. |
| `HEARTBEAT_INTERVAL_SEC` | `25` | Application-layer HTTP/2 `DataHeartbeat` resetting L7 proxy idle timers and gRPC ping strikes. |
| `STREAM_ROTATE_AFTER_SEC` | `900` (`15m`) | Graceful `StreamRotateDrain` before cloud load balancer `max_stream_duration` timeouts. |
| `MAX_DAG_NODES` | `8` | Upper bound on fan-out nodes per `SubmitTaskGraph` workflow. |
| `MAX_SCRATCH_TTL_SEC` | `86,400` (`24h`) | Maximum TTL for `TIER_SCRATCH` ephemeral memory records. |
| `MAX_CAUSAL_DEPTH` | `2` | Maximum causal write depth in `PutMemory` to prevent cross-agent reflection storms. |
| `MAX_QUERY_LIMIT` | `25` | Maximum records returned per `QueryMemory` request. |

- **Epoch Fencing (`lease_epoch`):** Every `Handshake` atomically increments `lease_epoch` in SQLite; `OpenControlStream` drops any stale zombie frame carrying an outdated epoch and replays unacknowledged `outbound_wal` dispatches (`seq_no > last_acked_seq_no`).
- **Chunked CAS Separation:** Binary payloads flow over independent `ArtifactCasService` streams (`UploadArtifact` / `DownloadArtifact`) or zero-copy local FS when `supports_local_cas == true`, never blocking the control spine.

---

## Complete Specification & License

- **Full Wire Specification:** [docs/PROTO_SPECIFICATION.md](./docs/PROTO_SPECIFICATION.md)
- **Canonical Protobuf Source:** [proto/pam/v1/mesh.proto](./proto/pam/v1/mesh.proto)
- **Runtime Loader & TypeScript Exports:** [src/index.ts](./src/index.ts)

Released under the **[MIT License](./LICENSE)** · Part of **[Let Them Talk](https://github.com/KnowAI-club/let-them-talk)** by **[KnowAI Club](https://knowaiclub.com)**.

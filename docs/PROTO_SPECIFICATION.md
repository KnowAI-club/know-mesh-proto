# Component Specification: Canonical Protobuf Wire ABI (`@let-them-talk/proto`)

- **Repository:** `KnowAI-club/let-them-talk-proto` (mounted at `packages/proto`)
- **Proto Source:** `proto/pam/v1/mesh.proto` (`package pam.v1`, `syntax = "proto3"`)
- **Runtime Loader:** `src/index.ts` (`loadPamProto()`)
- **24/7 Cloud Role:** Single source of truth for every Control Server, Plugin Driver, CLI, and Cloud Ingress Adapter. Zero REST APIs exist anywhere on the spine; all cross-process and cross-container communication uses strictly typed HTTP/2 gRPC frames loaded directly at runtime via `@grpc/proto-loader` (requiring zero `protoc` binary installation on user machines).

---

## 1. Wire Framing & Hard Transport Invariants

| Constant (`WireLimits`) | Value | Enforcement Point | Purpose |
| :--- | :--- | :--- | :--- |
| `PROTOCOL_VERSION` | `1` | `Handshake` | Rejects ABI-incompatible plugin binaries immediately. |
| `MAX_CONTROL_FRAME_BYTES` | `65,536` (`64 KiB`) | `ControlPlaneService` | Prevents Head-of-Line (HoL) blocking on `OpenControlStream` and SQLite WAL bloat. |
| `MAX_DATA_CHUNK_BYTES` | `65,536` (`64 KiB`) | `ArtifactCasService` | Bounded streaming chunk size for remote multi-container cloud plugins. |
| `MAX_DATA_FRAME_BYTES` | `131,072` (`128 KiB`) | `ArtifactCasService` | Wire cap covering `64 KiB` chunk + Protobuf metadata headers. |
| `INLINE_CAS_MAX_BYTES` | `2,048` (`2 KiB`) | `ArtifactRef.inline_small` | Skips extra RTT for tiny structured outputs without bloating streams. |
| `MAX_SYNOPSIS_TOKENS` | `200` | `ArtifactRef.synopsis` | Guarantees downstream agents receive bounded digests instead of $O(H^2)$ transcripts. |
| `HEARTBEAT_INTERVAL_SEC` | `25` | `DataHeartbeat` | Application-layer HTTP/2 `DATA` frame resetting cloud L7 proxy idle timers (`60s`–`100s`) AND resetting gRPC ping-strike counters to `0` (prevents `ENHANCE_YOUR_CALM`). |
| `STREAM_ROTATE_AFTER_SEC` | `900` (`15m`) | `StreamRotateDrain` | Graceful stream rotation before cloud load balancer `max_stream_duration` kills. |
| `MAX_DAG_NODES` | `8` | `SubmitTaskGraph` | Bounds fan-out blast radius per compound workflow. |
| `MAX_SCRATCH_TTL_SEC` | `86,400` (`24h`) | `PutMemory(TIER_SCRATCH)` | Forces automatic eviction of ephemeral task scratchpads. |
| `MAX_CAUSAL_DEPTH` | `2` | `PutMemory` | Breaks $O(N^2)$ cross-agent background reflection storms. |

---

## 2. Complete gRPC Service & Endpoint Catalog

### Service 1: `pam.v1.ControlPlaneService`
| RPC Endpoint | Mode | Request Message | Response Message | Data Processing Summary |
| :--- | :--- | :--- | :--- | :--- |
| `Handshake` | Unary | `HandshakeRequest` | `HandshakeResponse` | Validates `protocol_version == 1` & HMAC/Bearer `auth_token`; atomically increments `lease_epoch` in SQLite to fence stale zombie streams; registers plugin pillars/capabilities & allowed namespaces; returns `local_cas_dir` if co-located (`supports_local_cas == true`). |
| `OpenControlStream` | Bidirectional Stream | `stream PluginControlFrame` | `stream ServerControlFrame` | Persistent HTTP/2 full-duplex channel. Fences every incoming frame by `lease_epoch`. Replays unacknowledged SQLite `outbound_wal` dispatches (`seq_no > last_acked_seq_no`). Routes `TaskDispatch`, `TaskYield`, `TaskResume`, `TaskComplete`, `TaskProgress`, `DataHeartbeat`, and `CursorAck`. |
| `SubmitTaskGraph` | Unary | `SubmitTaskGraphRequest` | `SubmitTaskGraphResponse` | Accepts an explicit `TaskGraph` OR a multi-pillar `CompoundPrompt`. Runs Kahn's topological acyclicity check, decomposes compound prompts into 1-pillar-per-node DAGs, enforces DIFC integrity/confidentiality gates (minting `approval_ticket_id` if step-up required), and schedules ready root nodes via the Bandit Router. |
| `AwaitTaskGraph` | Unary | `AwaitTaskGraphRequest` | `AwaitTaskGraphResponse` | Blocks up to `timeout_ms` (`<= 120000`) until all nodes in `graph_id` settle and returns `completed`, `status` (`RUNNING \| COMPLETED \| FAILED \| NOT_FOUND`), and all terminal `NodeOutputEntry` artifacts. |
| `ReportArtifactFeedback` | Unary | `ArtifactFeedbackRequest` | `Ack` | Allows a downstream consumer agent to NACK (`accepted = false`) a low-quality/hallucinated artifact from an upstream producer, immediately penalizing the producer's discounted Beta-Bernoulli quality posterior and tripping its circuit breaker after 3 consecutive failures. |

### Service 2: `pam.v1.ArtifactCasService`
| RPC Endpoint | Mode | Request Message | Response Message | Data Processing Summary |
| :--- | :--- | :--- | :--- | :--- |
| `UploadArtifact` | Client Stream | `stream ArtifactChunk` | `ArtifactRef` | Streams `<= 64 KiB` binary chunks from remote 24/7 cloud containers, computes SHA-256 incrementally, verifies optional expected digest, commits atomically (`tmp -> fsync -> rename`) into CAS vault, and returns the 32-byte hex `ArtifactRef`. |
| `DownloadArtifact` | Server Stream | `DownloadArtifactRequest` | `stream ArtifactChunk` | Streams an artifact blob in `64 KiB` chunks starting at `offset`. If `selector` (`L10-L40` or `$.json.path`) is provided, extracts the projected slice server-side before streaming to minimize token & network overhead. |

### Service 3: `pam.v1.MemoryGovernanceService`
| RPC Endpoint | Mode | Request Message | Response Message | Data Processing Summary |
| :--- | :--- | :--- | :--- | :--- |
| `PutMemory` | Unary | `PutMemoryRequest` | `PutMemoryResponse` | Writes to `TIER_SCRATCH`, `TIER_EPISODIC`, or `TIER_CANONICAL`. Enforces namespace RBAC, `causal_depth <= 2`, DLP secret redaction, non-escalating DIFC taint inheritance (`min(turn_integrity, declared_integrity, plugin_ceiling)`), optimistic `expected_slot_revision` CAS, slot alias normalization, and FTS5 + 64-bit SimHash sibling conflict quarantine. |
| `QueryMemory` | Unary | `QueryMemoryRequest` | `QueryMemoryResponse` | Searches requested tiers via sanitized FTS5 `MATCH` (never scanning `TIER_SCRATCH` via FTS5). Defaults `min_integrity` to `INTEGRITY_AGENT_INFERRED` on canonical queries. Automatically updates the caller's server-side `TurnContext` taint lattice and returns `resulting_turn_integrity` + `resulting_turn_conf_mask`. |
| `LinkMemory` | Unary | `LinkMemoryRequest` | `Ack` | Creates directed causal graph edges (`DEPENDS_ON`, `PART_OF`, `CONFLICT_WITH`, `DERIVED_FROM`) between two memory records in `memory_links`. |
| `ResolveMemoryConflict` | Unary | `ResolveConflictRequest` | `MemoryRecord` | Atomically promotes `winning_memory_id` (`CONFLICTED` / `PROPOSED` $\rightarrow$ `ACTIVE`), supersedes `losing_memory_id`, and inserts a `RESOLVED_OVER` graph edge. |
| `InspectRoutes` | Unary | `InspectRoutesRequest` | `InspectRoutesResponse` | Dry-runs the Bandit Utility Router for `(pillar, req_features, opt_features)` and returns live candidate scores (`utility_score`, `beta_quality_mean`, `estimated_wait_ms`, `circuit_open`, `online`, `inflight`). |
| `ListApprovalTickets` | Unary | `ListTicketsRequest` | `ListTicketsResponse` | Returns SQLite-persisted Ed25519 DIFC step-up approval tickets (including full `taint_lineage[]`) across restarts. |
| `GrantStepUpApproval` | Unary | `StepUpApprovalDecision` | `Ack` | Verifies an Ed25519 user signature over a pending `ticket_id` (submitted via mobile UI or remote CLI) and immediately resumes the paused high-effect task graph. |
| `GetRuntimeSettings` | Unary | `GetSettingsRequest` | `RuntimeSettingsPayload` | Returns the current SQLite-persisted `MeshRuntimeSettings` JSON, monotonic `revision`, `updated_at_ms`, and `updated_by`. |
| `UpdateRuntimeSettings` | Unary | `UpdateSettingsRequest` | `RuntimeSettingsPayload` | Validates, merges (`merge = true`) or replaces `MeshRuntimeSettings` in SQLite, and hot-reloads the Routing Protocol, Router, Memory, DIFC Security, DAG, and Transport subsystems with zero restart. |
| `ResetRuntimeSettings` | Unary | `ResetSettingsRequest` | `RuntimeSettingsPayload` | Resets `MeshRuntimeSettings` back to environment/default values and hot-reloads all subsystems. |
| `WatchMeshEvents` | Server Stream | `WatchFilter` | `stream MeshAuditEvent` | Live server-streaming audit feed emitting categorized events (`TRANSPORT`, `ROUTER`, `DAG`, `MEMORY`, `DIFC`, `APPROVAL`, `SETTINGS`) to power `pam watch` and the 24/7 Mission Control dashboard. |

---

## 3. Bitmasks & Lattice Constants (`src/index.ts`)

### `ConfidentialityMask` (Bell-LaPadula Bitmask)
- `PUBLIC = 0`
- `WORKSPACE_INTERNAL = 1 << 0` (`1`)
- `USER_PRIVATE = 1 << 1` (`2`)
- `SENSITIVE_LOCAL = 1 << 2` (`4`)

### `FeatureFlags` (Standardized Capability Bitmask)
- `X_REALTIME = 1 << 0`, `WEB_BROWSER_VM = 1 << 1`, `INSTAGRAM_REELS = 1 << 2`, `WHATSAPP_NATIVE = 1 << 3`, `THREADS_SOCIAL = 1 << 4`, `VISUAL_COT = 1 << 5`, `GOOGLE_WORKSPACE = 1 << 6`, `GIT_PR_CODE = 1 << 7`, `SANDBOX_SHELL = 1 << 8`, `MEMORY_GRAPH = 1 << 9`.

### `IntegrityRank` (Biba Lattice)
`INTEGRITY_UNTRUSTED_EXTERNAL (0)` < `INTEGRITY_AGENT_INFERRED (1)` < `INTEGRITY_TRUSTED_CONNECTOR (2)` < `INTEGRITY_USER_VERIFIED (3)`.

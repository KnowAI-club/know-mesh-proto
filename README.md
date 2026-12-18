# `@let-them-talk/proto` (`KnowAI-club/let-them-talk-proto`)

Canonical **Architecture v2.0 Protobuf Wire Contract** and zero-`protoc` runtime loader for **Let Them Talk** (`KnowAI-club/let-them-talk`).

## Included Services
1. `pam.v1.ControlPlaneService` — Epoch-fenced `Handshake`, full-duplex `OpenControlStream`, Pillar-DAG `SubmitTaskGraph`, and `ReportArtifactFeedback`.
2. `pam.v1.ArtifactCasService` — Independent HTTP/2 chunked Content-Addressed Store data plane (`UploadArtifact` / `DownloadArtifact`).
3. `pam.v1.MemoryGovernanceService` — Built-in 3-Tier Shared Memory (`PutMemory`, `QueryMemory`, `LinkMemory`), `InspectRoutes`, Ed25519 `GrantStepUpApproval`, and `WatchMeshEvents`.

## Complete API & Wire Documentation
See [docs/PROTO_SPECIFICATION.md](./docs/PROTO_SPECIFICATION.md) for every endpoint, message schema, byte cap, bitmask, and processing rule.

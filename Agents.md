# Agents & Workflow Orchestration

This repo implements a small "agentic" system for working with visual AI providers
(Runway, Luma Dream Machine) inside a Meteor application.

## Concepts

### Workflow

A workflow is a directed graph of nodes that define how inputs flow through different
provider calls and transformations.

Each workflow has:

- `id`
- `meta` (UI label, description, input schema, aspect ratio hints)
- `nodes[]` (ordered list for now; can be generalized to a DAG later)

Example workflows:

- `real-estate-image-to-video`
- `real-estate-image-to-multi-angle`
- `closet-image-to-staged-and-video`

### Node

A node is a single step in a workflow. It does one thing:

- Build prompts
- Call Runway or Luma APIs
- Edit or re-frame an image
- Animate between images

Each node has:

- `id`
- `type` (e.g. `prompt-builder`, `image-gen`, `image-edit`, `image-to-video`, `image-pair-to-video`)
- `inputs` (expressions referencing workflow input or previous node outputs)
- `config` (model, aspect ratio, duration, provider, etc.)

### Node Runners

A node runner is the implementation of a node type. It is effectively a small
agent with a very narrow responsibility.

Examples:

- `prompt-builder`: formats text prompts
- `image-gen`: text → image with Runway
- `image-edit`: image → modified image (e.g. add clothes to closet)
- `image-to-video`: image → animated video (Runway or Luma)
- `image-pair-to-video`: (image1, image2) → transition video (Luma keyframes)

### Engine Agent (Orchestrator)

The workflow engine is the orchestrator agent:

- Resolves node inputs (`"$input.field"`, `"nodeId.outputKey"`)
- Executes nodes in order
- Passes outputs along
- Records usage and outputs

It does not know provider details; it just dispatches to the correct node runner.

### Usage Agent

The usage agent is responsible for tracking and estimating cost:

- Receives metadata for each provider call:
  - `provider`, `model`, `endpoint`, input length, duration, resolution
- Applies a pricing model to estimate:
  - Tokens/credits
  - Approximate USD cost
- Exposes aggregated stats per workflow run

This enables:

- "Estimated cost before running this workflow"
- "Actual usage and cost" after completion

### Output Agent

The output agent tracks generated media in Mongo:

- Stores each image/video output with:
  - `workflowId`, `runId`, `nodeId`
  - `url`, `kind` (`image` or `video`)
  - `likedAt`, `deletedAt`
- Provides:
  - "Heart" and "unheart" operations
  - Soft delete
  - "List favorites" for a given user

The UI is built on top of this agent to allow:

- Browsing results of a run
- Curating a "favorites" gallery

## Extending the System

To add a new capability:

1. Define a new node type and runner (e.g. `video-upscale`, `thumbnail-extract`).
2. Attach pricing rules for the new provider/model.
3. Extend workflow definitions and UI metadata as needed.
4. Register the node type in the engine.

To add a new provider:

1. Create a client wrapper under `imports/api/providers`.
2. Add node types / runners that call this provider.
3. Add model capabilities (aspect ratios, resolutions).
4. Add pricing rules for usage tracking.

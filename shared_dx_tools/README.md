# Shared Developer Experience (DX) Tools

This directory contains advanced tooling for developing and debugging the application's Data Models.

## 1. Trace Models (`trace_models.js`)
**Purpose:** Visualization & Debugging.
A "flight recorder" for your data. It wraps your objects in Proxies to log every creation, property change, and deletion.

**Use when:**
- You are unsure why a property is changing.
- You want to see the exact sequence of events in a lifecycle.
- You need to debug storage issues.

**Run:**
```sh
bun run trace_models.js
```

## 2. Model Workbench (`workbench.ts`)
**Purpose:** Validation & Stress Testing.
A rigid testing suite that ensures your models are robust.

**Features:**
- **Schema Validation:** Ensures factories produce objects with required fields.
- **Chaos Fuzzer:** Randomly applies behaviors to test stability.
- **Persistence Gauntlet:** Checks if objects can be saved and loaded without data loss.

**Use when:**
- You create a new model type.
- You add a new behavior.
- You want to ensure your serialization logic (JSON) is correct.

**Run:**
```sh
bun run workbench.ts
```

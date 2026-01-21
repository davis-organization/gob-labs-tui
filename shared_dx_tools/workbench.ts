import { startProject } from "./src/models/factories.js";
import { addPriority } from "./src/models/behaviors.js";

// === CONFIGURATION ===
const COLORS = {
    reset: "\x1b[0m",
    pass: "\x1b[32m",
    fail: "\x1b[31m",
    info: "\x1b[36m",
    warn: "\x1b[33m",
    bold: "\x1b[1m"
};

let hasFailures = false;

const LOG = (color, label, message) => {
    if (color === COLORS.fail) hasFailures = true;
    console.log(`${color}[${label}]${COLORS.reset} ${message}`);
};

// === 1. SCHEMA VALIDATOR ===
const SCHEMAS = {
    project: ["id", "title", "todos", "tier"]
};

const validateSchema = (object, type) => {
    const requiredKeys = SCHEMAS[type];
    if (!requiredKeys) {
        LOG(COLORS.warn, "SCHEMA", `No schema defined for type: ${type}`);
        return true;
    }

    const missing = requiredKeys.filter(key => !(key in object));
    if (missing.length > 0) {
        LOG(COLORS.fail, "SCHEMA", `Missing keys for ${type}: ${missing.join(", ")}`);
        return false;
    }
    LOG(COLORS.pass, "SCHEMA", `Object matches '${type}' schema.`);
    return true;
};

// === 2. PERSISTENCE GAUNTLET ===
const runPersistenceGauntlet = (original) => {
    LOG(COLORS.info, "GAUNTLET", "Running Persistence Gauntlet...");
    
    // 1. Serialize
    let serialized;
    try {
        serialized = JSON.stringify(original);
    } catch (e) {
        LOG(COLORS.fail, "GAUNTLET", `Serialization failed: ${e.message}`);
        return false;
    }

    // 2. Deserialize
    let resurrected;
    try {
        resurrected = JSON.parse(serialized);
    } catch (e) {
        LOG(COLORS.fail, "GAUNTLET", `Deserialization failed: ${e.message}`);
        return false;
    }

    // 3. Deep Comparison (Naive)
    const originalKeys = Object.keys(original); // Uses public enumerable keys
    // Note: If toJSON is present, JSON.stringify uses it, so 'serialized' only has what toJSON returns.
    // We compare 'resurrected' against the *serialized* version of intention, 
    // OR we check if 'resurrected' has the same keys as 'original' (which is what we want to ensure data isn't lost).
    
    const resurrectedKeys = Object.keys(resurrected);
    const missingKeys = originalKeys.filter(k => !resurrectedKeys.includes(k));

    if (missingKeys.length > 0) {
        LOG(COLORS.fail, "GAUNTLET", `Data Loss Detected! Keys lost: ${missingKeys.join(", ")}`);
        LOG(COLORS.fail, "GAUNTLET", "Hint: Check the 'toJSON' method on your model.");
        return false;
    }

    // Check values
    for (const key of originalKeys) {
        // Simple equality check (works for primitives, not nested objects/arrays for deep equality, but good enough for top-level)
        if (JSON.stringify(original[key]) !== JSON.stringify(resurrected[key])) {
             LOG(COLORS.fail, "GAUNTLET", `Value mismatch for key '${key}'.`);
             return false;
        }
    }

    LOG(COLORS.pass, "GAUNTLET", "Object survived serialization intact.");
    return true;
};

// === 3. CHAOS FUZZER ===
const runChaosFuzz = (object, iterations = 10) => {
    LOG(COLORS.info, "FUZZER", `Starting Chaos Fuzz (${iterations} iterations)...`);
    
    const behaviors = [
        (o) => addPriority(o, "Low"),
        (o) => addPriority(o, "Medium"),
        (o) => addPriority(o, "High"),
        (o) => addPriority(o, "Critical"),
        // Add more behaviors here as they are implemented
    ];

    try {
        for (let i = 0; i < iterations; i++) {
            const randomBehavior = behaviors[Math.floor(Math.random() * behaviors.length)];
            randomBehavior(object);
        }
        LOG(COLORS.pass, "FUZZER", "Object survived the chaos.");
        return true;
    } catch (e) {
        LOG(COLORS.fail, "FUZZER", `Object crashed during fuzzing: ${e.message}`);
        return false;
    }
};

// === MAIN EXECUTION ===
console.log(`${COLORS.bold}\n=== MODEL WORKBENCH v1.0 ===\n${COLORS.reset}`);

// 1. Setup
const project = startProject("Test Project");
LOG(COLORS.info, "SETUP", "Created 'Test Project'");

// 2. Schema Check
validateSchema(project, "project");

// 3. Fuzzing
runChaosFuzz(project, 20);

// 4. Persistence Check (The ultimate test)
runPersistenceGauntlet(project);

console.log(`${COLORS.bold}\n=== WORKBENCH COMPLETE ===\n${COLORS.reset}`);

if (hasFailures) {
    process.exit(1);
}

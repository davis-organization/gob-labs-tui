import { spawnSync } from "bun";

const COLORS = {
    reset: "\x1b[0m",
    blue: "\x1b[34m",
    cyan: "\x1b[36m",
    magenta: "\x1b[35m",
    yellow: "\x1b[33m",
    bold: "\x1b[1m",
    success: "\x1b[32m",
    failure: "\x1b[31m"
};

// 0. Parse Arguments
const isVerbose = process.argv.includes("--verbose");

const runCommand = (name, command, args) => {
    console.log(`${COLORS.bold}${COLORS.magenta}▶ RUNNING: ${name}${COLORS.reset}`);
    console.log(`${COLORS.blue}---------------------------------------------------${COLORS.reset}`);
    
    // Pass verbose flag to child processes via ENV
    const env = { ...process.env, VERBOSE: isVerbose ? "true" : "false" };

    const result = spawnSync([command, ...args], {
        stdout: "inherit",
        stderr: "inherit",
        env: env
    });

    console.log(`${COLORS.blue}---------------------------------------------------${COLORS.reset}\n`);
    return result.success;
};

console.log(`${COLORS.bold}${COLORS.cyan}
╔══════════════════════════════════════════════════════╗
║             MODEL DX VALIDATION WORKFLOW             ║
╚══════════════════════════════════════════════════════╝${COLORS.reset}`);
if (isVerbose) console.log(`${COLORS.yellow}⚠ Running in VERBOSE mode${COLORS.reset}\n`);
else console.log("\n");

// 1. Run Trace Models
const traceSuccess = runCommand("Model Lifecycle Tracer", "bun", ["run", "trace_models.js"]);

// 2. Run Workbench
const workbenchSuccess = runCommand("Model Workbench (Schema & Stability)", "bun", ["run", "workbench.ts"]);

// 3. Final Report
console.log(`${COLORS.bold}${COLORS.cyan}═══════════════ FINAL VALIDATION REPORT ═══════════════${COLORS.reset}`);

const reportStatus = (label, success) => {
    const status = success 
        ? `${COLORS.success}✔ PASSED${COLORS.reset}` 
        : `${COLORS.failure}✖ FAILED / WARNINGS${COLORS.reset}`;
    console.log(`${label.padEnd(40)} [ ${status} ]`);
};

reportStatus("Model Lifecycle Tracer", traceSuccess);
reportStatus("Model Workbench (Persistence & Stability)", workbenchSuccess);

console.log(`${COLORS.cyan}═══════════════════════════════════════════════════════${COLORS.reset}\n`);

if (isVerbose && (!traceSuccess || !workbenchSuccess)) {
    console.log(`${COLORS.bold}${COLORS.yellow}--- EXTENDED DIAGNOSTICS ---${COLORS.reset}`);
    if (!workbenchSuccess) {
         console.log(`${COLORS.failure}• Persistence Gauntlet Failure:${COLORS.reset}`);
         console.log(`  This usually means 'JSON.stringify(obj)' is missing properties.`);
         console.log(`  1. Open ${COLORS.bold}src/models/todo.js${COLORS.reset}`);
         console.log(`  2. Check the ${COLORS.bold}toJSON()${COLORS.reset} method.`);
         console.log(`  3. Ensure it returns ALL properties (id, tier, todos, priority, etc).`);
    }
    console.log("");
}

if (!traceSuccess || !workbenchSuccess) {
    console.log(`${COLORS.failure}${COLORS.bold}ATTENTION:${COLORS.reset} Issues were detected in the model layer.`);
    if (!isVerbose) console.log(`Run with ${COLORS.bold}--verbose${COLORS.reset} for troubleshooting tips.`);
    process.exit(1);
} else {
    console.log(`${COLORS.success}${COLORS.bold}SUCCESS:${COLORS.reset} All model validations passed perfectly!\n`);
}


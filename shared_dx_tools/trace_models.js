import { startProject } from "./src/models/factories.js";
import { addPriority } from "./src/models/behaviors.js";
import StorageService from "./src/services/storage.js";

// --- MOCK LOCALSTORAGE ---
const mockStore = {};
global.localStorage = {
	getItem: (key) => mockStore[key] || null,
	setItem: (key, value) => {
		mockStore[key] = value;
	},
	removeItem: (key) => {
		delete mockStore[key];
	},
};

// --- TRACER UTILITY ---

const getCaller = () => {
	const err = new Error();
	const stack = err.stack.split("\n");
	const callerLine = stack[3] || stack[2] || "Unknown";
	return callerLine.trim();
};

const timestamp = () => {
	return new Date().toISOString();
};

const logEvent = (type, message, data = null) => {
	console.log(`[${timestamp()}] \x1b[36m${type.toUpperCase()}\x1b[0m`);
	console.log(`  \x1b[33mSource:\x1b[0m ${getCaller()}`);
	console.log(`  \x1b[32mMessage:\x1b[0m ${message}`);
	if (data) {
		// Use Bun.inspect to show the full object structure, ignoring custom toJSON
		// to reveal the *actual* state in memory.
		console.log(`  \x1b[90mData:\x1b[0m`, Bun.inspect(data, { colors: true, depth: null }));
	}
	console.log("---------------------------------------------------");
};

let hasFailures = false;

const assert = (condition, description) => {
	if (condition) {
		console.log(`\x1b[32m✔ PASS:\x1b[0m ${description}`);
	} else {
		console.error(`\x1b[31m✖ FAIL:\x1b[0m ${description}`);
		hasFailures = true;
		// Don't exit immediately to allow seeing all failures
	}
};

// 1. Proxy Handler
const createtrackedObject = (target, objectLabel) => {
	return new Proxy(target, {
		get(obj, prop, receiver) {
			const value = Reflect.get(obj, prop, obj);
			if (typeof value === "function") {
				return value.bind(obj);
			}
			return value;
		},
		set(obj, prop, value) {
			logEvent("MODIFY", `Property '${prop}' set on ${objectLabel}`, {
				oldValue: obj[prop],
				newValue: value,
			});
			return Reflect.set(obj, prop, value);
		},
		deleteProperty(obj, prop) {
			logEvent("DELETE", `Property '${prop}' deleted from ${objectLabel}`);
			return Reflect.deleteProperty(obj, prop);
		},
	});
};

// 2. Instrument Factories
const instrumentedStartProject = (title) => {
	logEvent("CREATION", `Factory 'startProject' called with title: '${title}'`);
	const rawProject = startProject(title);
	const trackedProject = createtrackedObject(rawProject, `Project('${title}')`);
	logEvent("STATE", "Object Created", trackedProject);
	return trackedProject;
};

// 3. Instrument Behaviors
const instrumentedAddPriority = (obj, level) => {
	logEvent("BEHAVIOR", `Applying 'addPriority' with level: '${level}'`);
	return addPriority(obj, level);
};

// 4. Instrument Storage
class InstrumentedStorage extends StorageService {
	save(data) {
		logEvent("STORAGE", "Saving data to localStorage", data);
		super.save(data);
	}
	load() {
		logEvent("STORAGE", "Loading data from localStorage");
		const data = super.load();
		logEvent("STORAGE", "Data loaded", data);
		return data;
	}
}

// --- TEST SCENARIO ---

console.log("\n\x1b[1m=== STARTING IMPROVED TRACING TEST ===\x1b[0m\n");

const storage = new InstrumentedStorage("debug-test-key");
const appData = [];

// 1. Creation
const myProject = instrumentedStartProject("Debug The App");
appData.push(myProject);

assert(myProject.title === "Debug The App", "Project has correct title");
assert(myProject.tier === "project", "Project has 'tier' property");
assert(Array.isArray(myProject.todos), "Project has 'todos' array");

// 2. Modification
myProject.tier = "epic-project";
assert(myProject.tier === "epic-project", "Project tier updated manually");

// 3. Behavior
instrumentedAddPriority(myProject, "Critical");
assert(myProject.priority === "Critical", "Behavior added 'priority' property");

// 4. Verification & Persistence
logEvent("INSPECTION", "Current Project State (In Memory)", myProject);

storage.save(appData);
const loadedData = storage.load();

console.log("\n\x1b[1m=== VERIFYING PERSISTENCE ===\x1b[0m");

// NOTE: These assertions will likely fail if the Model.toJSON() bug exists.
if (loadedData && loadedData.length > 0) {
	const loadedProject = loadedData[0];
	
	assert(loadedProject.title === "Debug The App", "Loaded title matches");
	
	// Check if other properties survived the JSON round-trip
	const hasTier = Object.prototype.hasOwnProperty.call(loadedProject, "tier");
	assert(hasTier, "Loaded object retains 'tier' property");
	
	const hasPriority = Object.prototype.hasOwnProperty.call(loadedProject, "priority");
	assert(hasPriority, "Loaded object retains 'priority' property");

    if (!hasTier || !hasPriority) {
        console.log("\n\x1b[33m[!] DIAGNOSIS:\x1b[0m Data loss detected during storage. Check 'toJSON' method in models.");
    }
} else {
	assert(false, "Data failed to load from storage");
}

console.log("\n\x1b[1m=== TEST COMPLETE ===\x1b[0m\n");

if (hasFailures) {
	process.exit(1);
}
import { spawn } from "bun";

// --- CONSTANTS & CONFIG ---
const CTRL_C = "\u0003";
const ESC = "\u001B";
const CLEAR_SCREEN = `${ESC}[2J${ESC}[0;0H`;
const HIDE_CURSOR = `${ESC}[?25l`;
const SHOW_CURSOR = `${ESC}[?25h`;

// 256-Color Palette (Retro Dungeon Theme)
const COLORS = {
    reset: `${ESC}[0m`,
    stone: `${ESC}[38;5;243m`,       // Grey
    moss: `${ESC}[38;5;108m`,        // Muted Green
    torch: `${ESC}[38;5;130m`,       // Dim Orange/Brown
    blood: `${ESC}[38;5;124m`,       // Dark Red
    potion: `${ESC}[38;5;74m`,       // Muted Blue
    gold: `${ESC}[38;5;178m`,        // Gold/Yellow
    shadow: `${ESC}[38;5;236m`,      // Very Dark Grey (bg)
    highlightBg: `${ESC}[48;5;238m`, // Dark Grey bg
    white: `${ESC}[38;5;255m`,
    purple: `${ESC}[38;5;141m`,
};

// --- ART ASSETS ---
const ART = {
    oracle: [
        "      .           .      ",
        "    /' \         /`\    ",
        "   /   | .---. |   \   ",
        "  |    |/  _  \|    |  ",
        "  |    |\  e  /|    |  ",
        "   \   | '---' |   /   ",
        "    \./         \./    ",
        "           |             ",
        "       --  o  --         ",
        "           |             "
    ],
    workbench: [
        "      ________           ",
        "     / ______ \          ",
        "    / /      \ \         ",
        "   | |        | |  (o)   ",
        "   | | GOB    | |  /|\  ",
        "   | |  LABS  | |  / \  ",
        "   | |________| |        ",
        "    \__________/         ",
        "   [__]      [__]        ",
        "                         "
    ],
    dragon: [
        "                \||/     ",
        "                |  @___oo",
        "      /\  /\   / (__,,,,|",
        "     ) /^\) ^\/ _)       ",
        "     )   /^\/   _)       ",
        "     )   _ /  / _)       ",
        " /\  )/\/ ||  | )_)      ",
        "<  >      |(,,) )__)     ",
        " ||      /    \)___)\    ",
        " | \____(      )___) )___"
    ],
    exit: [
        "      .  .      .        ",
        "      |__|      |        ",
        "      |  |______|        ",
        "      |  |  __  |        ",
        "      |  | |  | |        ",
        "      |  | |__| |        ",
        "    __|__|______|__      ",
        "      |  |      |        ",
        "                     ",
        "                     "
    ]
};

// --- STATE ---
let isRunning = false;
let outputBuffer: string[] = [];
let maxOutputLines = 10;
let selectedMenuIndex = 0;
let viewMode: "menu" | "report" = "menu"; // 'menu' or 'report'
let lastRunSuccess = false;

const menuItems = [
    {
        label: "Consult the Oracle", 
        sub: "(Trace Lifecycle)",
        desc: "Reveal the hidden spirit of your data objects.",
        cmd: ["bun", "run", "trace_models.js"],
        art: ART.oracle,
        color: COLORS.potion
    },
    {
        label: "Enter Proving Grounds", 
        sub: "(Workbench)",
        desc: "Subject your models to chaos and rigid trials.",
        cmd: ["bun", "run", "workbench.ts"],
        art: ART.workbench,
        color: COLORS.moss
    },
    {
        label: "Face the Dragon", 
        sub: "(Full Suite)",
        desc: "Brave the gauntlet. Only the worthy survive.",
        cmd: ["bun", "run", "run_dx_suite.ts"],
        art: ART.dragon,
        color: COLORS.blood
    },
    {
        label: "Retreat to Safety", 
        sub: "(Exit)",
        desc: "Flee the dungeon and return to the light.",
        cmd: null,
        art: ART.exit,
        color: COLORS.stone
    }
];

let statusMessage = "The dungeon is quiet...";
let statusColor = COLORS.stone;

// --- UTILS ---

const playSound = (type: "move" | "select" | "error" | "success") => {
    if (process.platform !== "darwin") return;
    const sounds = {
        move: "/System/Library/Sounds/Tink.aiff",
        select: "/System/Library/Sounds/Bottle.aiff",
        error: "/System/Library/Sounds/Basso.aiff",
        success: "/System/Library/Sounds/Hero.aiff"
    };
    try {
        spawn(["afplay", "-v", "0.3", sounds[type]], { stdout: "ignore", stderr: "ignore" });
    } catch (e) {}
};

// --- UI DRAWING ---

const drawBox = (title: string, width: number, height: number, contentLines: string[], color: string = COLORS.stone) => {
    const innerWidth = width - 4;
    process.stdout.write(`${color}╔${"═".repeat(innerWidth + 2)}╗${COLORS.reset}\n`);
    const titleText = ` ${title} `;
    process.stdout.write(`${color}║${COLORS.white}${titleText.padEnd(innerWidth + 2, " ")}${color}║${COLORS.reset}\n`);
    process.stdout.write(`${color}╠${"═".repeat(innerWidth + 2)}╣${COLORS.reset}\n`);

    for (let i = 0; i < height; i++) {
        let line = contentLines[i] || "";
        const cleanLine = line.replace(/\x1B\[[0-9;]*[mK]/g, "");
        const padding = innerWidth - cleanLine.length;
        const lineContent = padding < 0 ? line.substring(0, innerWidth - 3) + "..." : line + " ".repeat(padding);
        process.stdout.write(`${color}║ ${COLORS.reset}${lineContent}${color} ║${COLORS.reset}\n`);
    }
    process.stdout.write(`${color}╚${"═".repeat(innerWidth + 2)}╝${COLORS.reset}\n`);
};

const renderReport = () => {
    process.stdout.write(CLEAR_SCREEN);
    process.stdout.write(`${COLORS.gold}📜 THE CHRONICLES OF EXECUTION (Full Report)${COLORS.reset}\n`);
    process.stdout.write(`${COLORS.stone}────────────────────────────────────────────────${COLORS.reset}\n`);
    
    const viewLines = outputBuffer.slice(-40);
    viewLines.forEach(line => process.stdout.write(`${line}\n`));
    
    process.stdout.write(`\n${COLORS.highlightBg} [ESC/Q] Close Scroll ${COLORS.reset}`);
};

const renderMenu = () => {
    process.stdout.write(CLEAR_SCREEN);
    process.stdout.write(HIDE_CURSOR);
    
    const currentItem = menuItems[selectedMenuIndex];
    const themeColor = currentItem.color;

    process.stdout.write(`${COLORS.stone}      THE CODE DUNGEON      ${COLORS.reset}\n\n`);

    const artLines = currentItem.art;
    const menuHeight = menuItems.length * 2 + 2; 
    const height = Math.max(artLines.length, menuHeight);

    for (let i = 0; i < height; i++) {
        let artLine = "";
        if (i < artLines.length) {
            artLine = artLines[i];
        } else {
            artLine = " ".repeat(25);
        }
        
        let menuLine = "";
        if (i < menuItems.length) {
            const item = menuItems[i];
            const isSelected = i === selectedMenuIndex;
            const marker = isSelected ? "➤" : " ";
            const label = item.label.padEnd(21);
            if (isSelected) {
                menuLine = `${themeColor}${marker} ${COLORS.highlightBg}${COLORS.white}${label}${COLORS.reset}`;
            } else {
                menuLine = `${COLORS.stone}  ${label}${COLORS.reset}`;
            }
        } else if (i === menuItems.length) {
             menuLine = `${COLORS.stone}──────────────────────────${COLORS.reset}`;
        } else if (i === menuItems.length + 1) {
             menuLine = `${themeColor}${currentItem.desc.substring(0, 30)}${COLORS.reset}`;
        }

        process.stdout.write(`  ${themeColor}${artLine}   ${menuLine}\n`);
    }

    process.stdout.write("\n");

    process.stdout.write(`  ${COLORS.stone}STATUS: ${statusColor}${statusMessage}${COLORS.reset}`);
    if (outputBuffer.length > 0 && !isRunning) {
        process.stdout.write(`  ${COLORS.white}[V] View Full Report${COLORS.reset}`);
    }
    process.stdout.write("\n");

    const miniLog = outputBuffer.slice(-maxOutputLines).map(l => l.replace(/\x1B\[[0-9;]*[mK]/g, "")); 
    drawBox("SCROLL OF TRUTH", 60, maxOutputLines, miniLog, COLORS.stone);
    
    process.stdout.write(`\n  ${COLORS.stone}[↑/↓] Move  [ENTER] Act  [Q] Exit${COLORS.reset}`);
};

const render = () => {
    if (viewMode === "report") {
        renderReport();
    } else {
        renderMenu();
    }
};

// --- LOGIC ---

const addToOutput = (text: string) => {
    const lines = text.split("\n");
    for (const line of lines) {
        if (line.trim() !== "") {
            outputBuffer.push(line);
        }
    }
    if (outputBuffer.length > 500) {
        outputBuffer = outputBuffer.slice(-500);
    }
    render();
};

const runSelectedCommand = async () => {
    const item = menuItems[selectedMenuIndex];
    if (!item.cmd) {
        playSound("select");
        process.stdout.write(SHOW_CURSOR);
        process.exit(0);
    }

    playSound("select");
    isRunning = true;
    statusMessage = "Casting spell...";
    statusColor = COLORS.potion;
    outputBuffer = []; 
    render();

    try {
        const proc = spawn(item.cmd, {
            stdout: "pipe",
            stderr: "pipe",
            env: { ...process.env, VERBOSE: "true", FORCE_COLOR: "1" } 
        });

        const reader = proc.stdout.getReader();
        const errReader = proc.stderr.getReader();

        const readStream = async (r: ReadableStreamDefaultReader<Uint8Array>) => {
            while (true) {
                const { done, value } = await r.read();
                if (done) break;
                addToOutput(new TextDecoder().decode(value));
            }
        };

        await Promise.all([readStream(reader), readStream(errReader)]);
        
        const exitCode = await proc.exited;
        
        if (exitCode === 0) {
            statusMessage = "✔ VICTORY!";
            statusColor = COLORS.gold;
            lastRunSuccess = true;
            playSound("success");
        } else {
            statusMessage = "✖ DEFEAT!";
            statusColor = COLORS.blood;
            lastRunSuccess = false;
            playSound("error");
        }

    } catch (e) {
        addToOutput(`Magic failed: ${e}`);
        statusMessage = "CURSED";
        statusColor = COLORS.blood;
        playSound("error");
    } finally {
        isRunning = false;
        render();
    }
};

// --- INPUT HANDLING ---
const startInputListener = () => {
    const readline = require("readline");
    readline.emitKeypressEvents(process.stdin);
    if (process.stdin.isTTY) process.stdin.setRawMode(true);

    process.stdin.on("keypress", async (str, key) => {
        if (key.ctrl && key.name === "c") {
            process.stdout.write(SHOW_CURSOR);
            process.exit();
        }

        if (viewMode === "report") {
            if (key.name === "q" || key.name === "escape" || key.name === "v") {
                viewMode = "menu";
                render();
            }
            return;
        }

        if (isRunning) return;

        if (key.name === "up") {
            selectedMenuIndex = (selectedMenuIndex - 1 + menuItems.length) % menuItems.length;
            playSound("move");
            render();
        } else if (key.name === "down") {
            selectedMenuIndex = (selectedMenuIndex + 1) % menuItems.length;
            playSound("move");
            render();
        } else if (key.name === "return") {
            await runSelectedCommand();
        } else if (key.name === "v") {
            if (outputBuffer.length > 0) {
                viewMode = "report";
                render();
            }
        } else if (key.name === "q") {
            process.stdout.write(SHOW_CURSOR);
            process.exit();
        }
    });
};

// --- INIT ---
render();
startInputListener();

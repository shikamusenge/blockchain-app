/**
 * scripts/monitor.mjs
 * Real-time on-chain monitor for HardenedContract + the Kind Sepolia Safe.
 *
 * Usage:
 *   node scripts/monitor.mjs
 *
 * Required env vars (same .env used for deployment):
 *   SEPOLIA_RPC_URL          — WebSocket or HTTPS Sepolia RPC (Alchemy/Infura)
 *   VITE_CONTRACT_ADDRESS    — HardenedContract address (or set CONTRACT_ADDRESS)
 *   SAFE_ADDRESS             — Kind Sepolia Safe address (optional, falls back to config)
 */

import "dotenv/config";
import { ethers } from "ethers";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

// ── Config ─────────────────────────────────────────────────────────────────────
const RPC_URL         = process.env.SEPOLIA_RPC_URL;
const CONTRACT_ADDR   = process.env.CONTRACT_ADDRESS || process.env.VITE_CONTRACT_ADDRESS;
const SAFE_ADDRESS    = process.env.SAFE_ADDRESS     || (() => {
  try {
    const cfg = JSON.parse(readFileSync(join(__dirname, "..", "infra", "multisig_safe_config.json"), "utf8"));
    return cfg.safeAddress !== "PENDING_DEPLOYMENT" ? cfg.safeAddress : null;
  } catch { return null; }
})();

// ── Env validation ──────────────────────────────────────────────────────────────
if (!RPC_URL) {
  console.error("❌  SEPOLIA_RPC_URL is not set.");
  process.exit(1);
}
if (!CONTRACT_ADDR || !/^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDR)) {
  console.error("❌  CONTRACT_ADDRESS / VITE_CONTRACT_ADDRESS is missing or invalid.");
  process.exit(1);
}

// ── ABI (events only — no need for full ABI) ────────────────────────────────────
const CONTRACT_ABI = [
  "event Deposited(address indexed depositor, uint256 amount)",
  "event Withdrawn(address indexed recipient, uint256 amount, uint256 nonce)",
  "event EmergencyWithdrawal(address indexed guardian, uint256 amount)",
  "event RateLimitExceeded(address indexed account, uint256 attempted, uint256 window)",
  // OpenZeppelin Pausable
  "event Paused(address account)",
  "event Unpaused(address account)",
  // AccessControl
  "event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender)",
  "event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender)",
];

// Safe minimal ABI for incoming ETH detection
const SAFE_ABI = [
  "event SafeReceived(address indexed sender, uint256 value)",
  "event ExecutionSuccess(bytes32 txHash, uint256 payment)",
  "event ExecutionFailure(bytes32 txHash, uint256 payment)",
  "event AddedOwner(address indexed owner)",
  "event RemovedOwner(address indexed owner)",
  "event ChangedThreshold(uint256 threshold)",
];

// ── Known role names ────────────────────────────────────────────────────────────
const KNOWN_ROLES = {
  [ethers.keccak256(ethers.toUtf8Bytes("OPERATOR_ROLE"))]:      "OPERATOR_ROLE",
  [ethers.keccak256(ethers.toUtf8Bytes("GUARDIAN_ROLE"))]:      "GUARDIAN_ROLE",
  [ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE"))]:      "UPGRADER_ROLE",
  "0x0000000000000000000000000000000000000000000000000000000000000000": "DEFAULT_ADMIN_ROLE",
};

function roleName(hash) {
  return KNOWN_ROLES[hash] ?? hash.slice(0, 10) + "…";
}

function fmt(wei) {
  return ethers.formatEther(wei) + " ETH";
}

function ts() {
  return new Date().toISOString();
}

function shortAddr(addr) {
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

// ── Severity-coloured console wrappers ─────────────────────────────────────────
const RESET  = "\x1b[0m";
const GREEN  = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED    = "\x1b[31m";
const CYAN   = "\x1b[36m";
const BOLD   = "\x1b[1m";

const log = {
  info  : (msg) => console.log(`${CYAN}[INFO]${RESET}  ${ts()} ${msg}`),
  ok    : (msg) => console.log(`${GREEN}[OK]${RESET}    ${ts()} ${msg}`),
  warn  : (msg) => console.log(`${YELLOW}[WARN]${RESET}  ${ts()} ${msg}`),
  alert : (msg) => console.log(`${RED}${BOLD}[ALERT]${RESET} ${ts()} ${msg}`),
};

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  // Use WebSocket provider if URL starts with wss:// for real-time push,
  // otherwise fall back to polling JsonRpcProvider.
  const provider = RPC_URL.startsWith("wss://")
    ? new ethers.WebSocketProvider(RPC_URL)
    : new ethers.JsonRpcProvider(RPC_URL);

  const network = await provider.getNetwork();
  if (network.chainId !== 11155111n) {
    console.error(`❌  Expected Sepolia (chainId 11155111), got ${network.chainId}`);
    process.exit(1);
  }

  const contract = new ethers.Contract(CONTRACT_ADDR, CONTRACT_ABI, provider);
  const safe     = SAFE_ADDRESS ? new ethers.Contract(SAFE_ADDRESS, SAFE_ABI, provider) : null;

  console.log("=".repeat(66));
  console.log(`  ${BOLD}GlobalVult On-Chain Monitor${RESET}  —  Sepolia`);
  console.log("=".repeat(66));
  log.info(`HardenedContract : ${CONTRACT_ADDR}`);
  if (safe) log.info(`Kind Sepolia Safe : ${SAFE_ADDRESS}`);
  log.info(`RPC              : ${RPC_URL.replace(/\/[a-zA-Z0-9_-]{20,}/, "/***")}`);
  console.log("-".repeat(66));
  log.info("Listening for events… (Ctrl+C to stop)\n");

  // ── HardenedContract events ─────────────────────────────────────────────────
  contract.on("Deposited", (depositor, amount, event) => {
    log.ok(`DEPOSIT   ${shortAddr(depositor)}  +${fmt(amount)}  block=${event.log.blockNumber}`);
  });

  contract.on("Withdrawn", (recipient, amount, nonce, event) => {
    log.ok(`WITHDRAW  → ${shortAddr(recipient)}  ${fmt(amount)}  nonce=${nonce}  block=${event.log.blockNumber}`);
  });

  contract.on("EmergencyWithdrawal", (guardian, amount, event) => {
    log.alert(`EMERGENCY WITHDRAWAL by ${shortAddr(guardian)}  amount=${fmt(amount)}  block=${event.log.blockNumber}`);
    log.alert(`Etherscan: https://sepolia.etherscan.io/tx/${event.log.transactionHash}`);
  });

  contract.on("RateLimitExceeded", (account, attempted, window, event) => {
    log.warn(`RATE LIMIT  ${shortAddr(account)}  tried=${fmt(attempted)}  window=${window}  block=${event.log.blockNumber}`);
  });

  contract.on("Paused", (account, event) => {
    log.alert(`CONTRACT PAUSED by ${shortAddr(account)}  block=${event.log.blockNumber}`);
    log.alert(`Etherscan: https://sepolia.etherscan.io/tx/${event.log.transactionHash}`);
  });

  contract.on("Unpaused", (account, event) => {
    log.warn(`CONTRACT UNPAUSED by ${shortAddr(account)}  block=${event.log.blockNumber}`);
  });

  contract.on("RoleGranted", (role, account, sender, event) => {
    log.warn(`ROLE GRANTED  ${roleName(role)} → ${shortAddr(account)}  by ${shortAddr(sender)}  block=${event.log.blockNumber}`);
  });

  contract.on("RoleRevoked", (role, account, sender, event) => {
    log.warn(`ROLE REVOKED  ${roleName(role)} ← ${shortAddr(account)}  by ${shortAddr(sender)}  block=${event.log.blockNumber}`);
  });

  // ── Safe events ─────────────────────────────────────────────────────────────
  if (safe) {
    safe.on("SafeReceived", (sender, value, event) => {
      log.ok(`SAFE FUNDED  from ${shortAddr(sender)}  ${fmt(value)}  block=${event.log.blockNumber}`);
    });

    safe.on("ExecutionSuccess", (txHash, payment, event) => {
      log.ok(`SAFE TX SUCCESS  safeTxHash=${txHash.slice(0, 10)}…  block=${event.log.blockNumber}`);
    });

    safe.on("ExecutionFailure", (txHash, payment, event) => {
      log.alert(`SAFE TX FAILED   safeTxHash=${txHash.slice(0, 10)}…  block=${event.log.blockNumber}`);
    });

    safe.on("ChangedThreshold", (threshold, event) => {
      log.alert(`SAFE THRESHOLD CHANGED to ${threshold}  block=${event.log.blockNumber}`);
    });

    safe.on("AddedOwner", (owner, event) => {
      log.warn(`SAFE OWNER ADDED    ${owner}  block=${event.log.blockNumber}`);
    });

    safe.on("RemovedOwner", (owner, event) => {
      log.alert(`SAFE OWNER REMOVED  ${owner}  block=${event.log.blockNumber}`);
    });
  }

  // ── Also fetch last 50 blocks of history on startup ────────────────────────
  const latest    = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latest - 50);
  log.info(`Replaying history from block ${fromBlock} → ${latest}…\n`);

  const pastFilter = contract.filters;
  const pastEvents = await contract.queryFilter(pastFilter, fromBlock, latest);
  if (pastEvents.length === 0) {
    log.info("No contract events in the last 50 blocks.");
  } else {
    for (const ev of pastEvents) {
      log.info(`[HISTORY] ${ev.eventName} — block ${ev.blockNumber} — tx ${ev.transactionHash.slice(0, 10)}…`);
    }
  }

  console.log("\n" + "-".repeat(66));
  log.info("Live mode active.\n");

  // Keep process alive for WebSocket provider
  if (RPC_URL.startsWith("wss://")) {
    provider.websocket?.on?.("close", () => {
      log.alert("WebSocket connection closed. Exiting.");
      process.exit(1);
    });
  } else {
    // Poll keepalive for HTTP provider
    setInterval(async () => {
      try {
        const block = await provider.getBlockNumber();
        log.info(`Heartbeat — latest block: ${block}`);
      } catch (e) {
        log.alert(`RPC heartbeat failed: ${e.message}`);
      }
    }, 60_000);
  }
}

main().catch((err) => {
  console.error("\n❌  Monitor crashed:", err.message ?? err);
  process.exit(1);
});

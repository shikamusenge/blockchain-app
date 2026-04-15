/**
 * scripts/deploy_multisig.mjs
 * Deploys a 2-of-3 Gnosis Safe (via Safe Protocol Kit) on Sepolia.
 *
 * Usage:
 *   node scripts/deploy_multisig.mjs
 *
 * Required env vars (add to root .env or export before running):
 *   SEPOLIA_RPC_URL       — Sepolia JSON-RPC endpoint (Alchemy / Infura)
 *   DEPLOYER_PRIVATE_KEY  — Pays gas; does NOT need to be a Safe owner
 *   MULTISIG_OWNER_1      — Ethereum address of signer 1
 *   MULTISIG_OWNER_2      — Ethereum address of signer 2
 *   MULTISIG_OWNER_3      — Ethereum address of signer 3
 */

import "dotenv/config";
import { SafeFactory } from "@safe-global/protocol-kit";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

// ── Constants ──────────────────────────────────────────────────────────────────
const THRESHOLD       = 2;
const SEPOLIA_CHAIN   = 11155111;
const SAFE_TX_SERVICE = "https://safe-transaction-sepolia.safe.global";
const ETHERSCAN_BASE  = "https://sepolia.etherscan.io/address";
const SAFE_UI_BASE    = "https://app.safe.global/sep";

// ── Env validation ─────────────────────────────────────────────────────────────
const required = {
  SEPOLIA_RPC_URL:      process.env.SEPOLIA_RPC_URL,
  DEPLOYER_PRIVATE_KEY: process.env.DEPLOYER_PRIVATE_KEY,
  MULTISIG_OWNER_1:     process.env.MULTISIG_OWNER_1,
  MULTISIG_OWNER_2:     process.env.MULTISIG_OWNER_2,
  MULTISIG_OWNER_3:     process.env.MULTISIG_OWNER_3,
};

const missing = Object.entries(required)
  .filter(([, v]) => !v)
  .map(([k]) => k);

if (missing.length) {
  console.error("❌  Missing required environment variables:");
  missing.forEach((v) => console.error(`     • ${v}`));
  console.error("\n   Copy .env.multisig.example → .env and fill in the values.");
  process.exit(1);
}

const {
  SEPOLIA_RPC_URL,
  DEPLOYER_PRIVATE_KEY,
  MULTISIG_OWNER_1,
  MULTISIG_OWNER_2,
  MULTISIG_OWNER_3,
} = required;

// Validate that all owner addresses look like Ethereum addresses
const owners = [MULTISIG_OWNER_1, MULTISIG_OWNER_2, MULTISIG_OWNER_3];
const ETH_ADDR = /^0x[0-9a-fA-F]{40}$/;
const badAddrs = owners.filter((a) => !ETH_ADDR.test(a));
if (badAddrs.length) {
  console.error("❌  Invalid Ethereum addresses for owners:");
  badAddrs.forEach((a) => console.error(`     • ${a}`));
  process.exit(1);
}

// Ensure unique owners (Safe rejects duplicate owners)
const uniqueOwners = new Set(owners.map((a) => a.toLowerCase()));
if (uniqueOwners.size !== owners.length) {
  console.error("❌  Owner addresses must be unique — duplicate detected.");
  process.exit(1);
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  console.log("=".repeat(62));
  console.log("  GlobalVult — 2-of-3 Gnosis Safe Deployment   (Sepolia)");
  console.log("=".repeat(62));
  console.log("Threshold  :", `${THRESHOLD}-of-${owners.length}`);
  console.log("Owners:");
  owners.forEach((addr, i) => console.log(`  [${i + 1}] ${addr}`));
  console.log("-".repeat(62));

  // ── 1. Init SafeFactory ──────────────────────────────────────────────────
  console.log("Initialising Safe Protocol Kit…");
  const safeFactory = await SafeFactory.init({
    provider: SEPOLIA_RPC_URL,
    signer:   DEPLOYER_PRIVATE_KEY,
  });

  // ── 2. Deploy 2-of-3 Safe proxy ─────────────────────────────────────────
  const safeAccountConfig = { owners, threshold: THRESHOLD };
  console.log("Deploying Safe proxy contract (this may take ~30 s)…");

  const protocolKit = await safeFactory.deploySafe({ safeAccountConfig });
  const safeAddress = await protocolKit.getAddress();

  // ── 3. Print results ─────────────────────────────────────────────────────
  console.log("=".repeat(62));
  console.log("✅  Safe deployed successfully!");
  console.log();
  console.log(`   Address   : ${safeAddress}`);
  console.log(`   Etherscan : ${ETHERSCAN_BASE}/${safeAddress}`);
  console.log(`   Safe UI   : ${SAFE_UI_BASE}:${safeAddress}`);
  console.log();
  console.log("   Import in Safe UI:");
  console.log(`   https://app.safe.global/new-safe/load?chain=sep&address=${safeAddress}`);
  console.log("=".repeat(62));

  // ── 4. Persist to infra/multisig_safe_config.json ───────────────────────
  const configPath = join(__dirname, "..", "infra", "multisig_safe_config.json");
  let config = {};
  try {
    config = JSON.parse(readFileSync(configPath, "utf8"));
  } catch {
    // file missing or malformed — start fresh
  }

  config.version   = "1.0";
  config.chainId   = SEPOLIA_CHAIN;
  config.createdAt = new Date().toISOString();
  config.meta = {
    name:          "GlobalVult 2-of-3 Multisig (Sepolia)",
    description:   "2-of-3 Gnosis Safe for treasury & upgrade authority on Sepolia",
    txServiceUrl:  SAFE_TX_SERVICE,
    safeVersion:   "1.4.1",
  };
  config.safeAddress = safeAddress;
  config.threshold   = THRESHOLD;
  config.owners = owners.map((address, i) => ({
    name:    `Signer ${i + 1}`,
    address,
    keyType: "eoa",
  }));
  config.modules         = config.modules         ?? [];
  config.guard           = config.guard           ?? "0x0000000000000000000000000000000000000000";
  config.fallbackHandler = config.fallbackHandler ?? "0xf48f2B2d2a534e402487b3ee7C18c33Aec0Fe5e4";

  writeFileSync(configPath, JSON.stringify(config, null, 2));
  console.log(`\n📄 infra/multisig_safe_config.json updated.`);

  // ── 5. Hint: set ADMIN_ADDRESS when deploying HardenedContract ───────────
  console.log(`\n💡 To use this Safe as the HardenedContract admin, add:`);
  console.log(`   ADMIN_ADDRESS=${safeAddress}`);
  console.log(`   to your .env and re-run: pnpm exec hardhat run scripts/deploy.js --network sepolia\n`);
}

main().catch((err) => {
  console.error("\n❌  Deployment failed:", err.message ?? err);
  process.exit(1);
});

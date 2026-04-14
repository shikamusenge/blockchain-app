// scripts/deploy.js
// Usage:
//   Sepolia:  pnpm --dir . exec hardhat run scripts/deploy.js --network sepolia
//   Local:    pnpm --dir . exec hardhat run scripts/deploy.js --network hardhat

const { ethers, network, run } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  const balance    = await ethers.provider.getBalance(deployer.address);

  console.log("=".repeat(60));
  console.log("GlobalVult — HardenedContract Deployment");
  console.log("=".repeat(60));
  console.log("Network   :", network.name);
  console.log("Deployer  :", deployer.address);
  console.log("Balance   :", ethers.formatEther(balance), "ETH");
  console.log("-".repeat(60));

  // ── Constructor arguments ─────────────────────────────────────
  // ADMIN_ADDRESS   : receives DEFAULT_ADMIN_ROLE + OPERATOR_ROLE
  // GUARDIAN_ADDRESS: receives GUARDIAN_ROLE (circuit-breaker)
  //
  // When both are unset, default to the deployer for local testing.
  const adminAddress    = process.env.ADMIN_ADDRESS    || deployer.address;
  const guardianAddress = process.env.GUARDIAN_ADDRESS || deployer.address;

  console.log("Admin     :", adminAddress);
  console.log("Guardian  :", guardianAddress);
  console.log("-".repeat(60));

  // ── Deploy ────────────────────────────────────────────────────
  console.log("Deploying HardenedContract…");
  const Factory  = await ethers.getContractFactory("HardenedContract");
  const contract = await Factory.deploy(adminAddress, guardianAddress);

  await contract.waitForDeployment();
  const address = await contract.getAddress();

  console.log("Deployed  :", address);
  console.log("Tx hash   :", contract.deploymentTransaction().hash);
  console.log("=".repeat(60));

  // ── Verify on Etherscan (skip for local networks) ─────────────
  if (network.name !== "hardhat" && network.name !== "localhost") {
    console.log("\nWaiting 6 block confirmations before verification…");
    await contract.deploymentTransaction().wait(6);

    console.log("Verifying on Etherscan…");
    try {
      await run("verify:verify", {
        address,
        constructorArguments: [adminAddress, guardianAddress],
      });
      console.log("Verified ✓");
    } catch (e) {
      if (e.message.includes("Already Verified")) {
        console.log("Already verified ✓");
      } else {
        console.warn("Verification failed:", e.message);
      }
    }
  }

  // ── Summary ───────────────────────────────────────────────────
  console.log("\n✅ Deployment complete!");
  console.log(`\nAdd this to frontend/.env:`);
  console.log(`   VITE_CONTRACT_ADDRESS=${address}`);
  console.log(`   VITE_CHAIN_ID=${(await ethers.provider.getNetwork()).chainId}`);

  if (network.name !== "hardhat" && network.name !== "localhost") {
    console.log(`\nEtherscan: https://sepolia.etherscan.io/address/${address}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

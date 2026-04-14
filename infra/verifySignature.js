"use strict";

/**
 * verifySignature.js
 * ------------------
 * Off-chain EIP-712 signature verification utility for GlobalVult.
 * Verifies that a given withdrawal authorisation was signed by an
 * authorised operator/guardian wallet before submitting on-chain.
 *
 * Dependencies: ethers ^6.x
 * Usage:
 *   node verifySignature.js
 *   or import { verifyWithdrawalSignature } from "./verifySignature.js";
 */

const { ethers } = require("ethers");

// ── EIP-712 Domain ────────────────────────────────────────────────────────────
const DOMAIN = {
  name:              "GlobalVultHardened",
  version:           "1",
  chainId:           1n,                                       // Ethereum Mainnet
  verifyingContract: "0xYOUR_CONTRACT_ADDRESS_HERE",           // replace before use
};

// ── EIP-712 Types ─────────────────────────────────────────────────────────────
const TYPES = {
  Withdrawal: [
    { name: "recipient", type: "address" },
    { name: "amount",    type: "uint256" },
    { name: "nonce",     type: "uint256" },
    { name: "deadline",  type: "uint256" },
  ],
};

/**
 * Verifies an EIP-712 withdrawal signature.
 *
 * @param {object} params
 * @param {string}    params.recipient   - Checksummed recipient address.
 * @param {bigint}    params.amount      - Wei amount as BigInt.
 * @param {bigint}    params.nonce       - Signer's current on-chain nonce.
 * @param {bigint}    params.deadline    - Unix timestamp deadline.
 * @param {string}    params.signature   - Hex-encoded 65-byte signature (0x…).
 * @param {string[]}  params.authorised  - Array of authorised signer addresses.
 * @returns {{ valid: boolean, recoveredAddress: string }}
 */
function verifyWithdrawalSignature({ recipient, amount, nonce, deadline, signature, authorised }) {
  if (!recipient || !ethers.isAddress(recipient)) {
    throw new Error("Invalid recipient address");
  }
  if (typeof amount !== "bigint" || amount <= 0n) {
    throw new Error("Amount must be a positive BigInt");
  }
  if (typeof nonce !== "bigint" || nonce < 0n) {
    throw new Error("Nonce must be a non-negative BigInt");
  }
  if (typeof deadline !== "bigint" || deadline <= 0n) {
    throw new Error("Deadline must be a positive BigInt");
  }
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) {
    throw new Error("Signature must be a 0x-prefixed 65-byte hex string");
  }
  if (!Array.isArray(authorised) || authorised.length === 0) {
    throw new Error("authorised list must be a non-empty array");
  }

  const nowSeconds = BigInt(Math.floor(Date.now() / 1000));
  if (deadline < nowSeconds) {
    return { valid: false, recoveredAddress: null, reason: "Signature deadline has expired" };
  }

  const value = { recipient, amount, nonce, deadline };

  const recoveredAddress = ethers.verifyTypedData(DOMAIN, TYPES, value, signature);

  const normAuthorised = authorised.map((a) => a.toLowerCase());
  const valid = normAuthorised.includes(recoveredAddress.toLowerCase());

  return { valid, recoveredAddress };
}

/**
 * Reconstruct the EIP-712 digest (useful for debugging / test vectors).
 */
function buildWithdrawalDigest({ recipient, amount, nonce, deadline }) {
  const encoder = new ethers.TypedDataEncoder(TYPES);
  return encoder.hash({ recipient, amount, nonce, deadline });
}

// ── CLI demo ──────────────────────────────────────────────────────────────────
if (require.main === module) {
  // Example – replace with real values from a test wallet.
  const exampleParams = {
    recipient:  "0xAbCd1234567890AbCd1234567890AbCd12345678",
    amount:     ethers.parseEther("1.5"),        // 1.5 ETH in wei
    nonce:      0n,
    deadline:   BigInt(Math.floor(Date.now() / 1000) + 3600), // 1 hour from now
    signature:  "0x" + "ab".repeat(65),          // placeholder – replace with real sig
    authorised: [
      "0x1111111111111111111111111111111111111111",
      "0x3333333333333333333333333333333333333333",
    ],
  };

  try {
    const result = verifyWithdrawalSignature(exampleParams);
    console.log("Verification result:", result);
  } catch (err) {
    console.error("Verification error:", err.message);
  }
}

module.exports = { verifyWithdrawalSignature, buildWithdrawalDigest };

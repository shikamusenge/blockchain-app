# GlobalVult-Security

**Non-custodial smart contract vault with production-grade security infrastructure.**

---

## Overview

GlobalVult is an Ethereum-native asset vault that allows users to securely deposit, manage, and withdraw ETH using EIP-712 signed authorisations. The protocol is designed with defence-in-depth: from the Solidity contract layer through to network infrastructure.

---

## Repository Structure

```
GlobalVult-Security/
│
├── contracts/
│   └── HardenedContract.sol       # Core vault contract (Solidity ^0.8.20)
│
├── infra/
│   ├── ufw_config.txt             # Host firewall rules (UFW)
│   ├── nginx_ddos.conf            # Nginx DDoS / rate-limit config
│   ├── multisig_safe_config.json  # Gnosis Safe 3-of-5 multisig config
│   └── verifySignature.js         # Off-chain EIP-712 signature verifier
│
├── docs/
│   ├── PRIVACY_POLICY.md          # GDPR / CCPA privacy policy
│   ├── AUDIT_REPORT.md            # Third-party security audit (CertiKnight)
│   ├── vulnerability_briefing.md  # Internal vulnerability analysis
│   ├── compliance_analysis.md     # Regulatory compliance matrix
│   └── README.md                  # This file
│
└── audit-logs/
    ├── slither_out.txt            # Slither static analysis output
    └── mythril_out.txt            # Mythril symbolic execution output
```

---

## Security Architecture

### Smart Contract (`HardenedContract.sol`)

| Control | Implementation |
|---|---|
| Reentrancy protection | OpenZeppelin `ReentrancyGuard` + CEI pattern |
| Access control | Role-based (`DEFAULT_ADMIN`, `OPERATOR`, `GUARDIAN`) |
| Pausability | OpenZeppelin `Pausable`; only Guardian can pause |
| Signature verification | EIP-712 typed data with per-account nonces |
| Replay protection | Nonce + `deadline` + `chainId` in domain separator |
| Rate limiting | Per-address rolling 24h window (500 ETH max) |
| Max withdrawal | 100 ETH per transaction |
| Custom errors | Gas-efficient revert messages throughout |

### Infrastructure

| Layer | Control |
|---|---|
| Host firewall | UFW with default-deny; allowlist only |
| Web layer | Nginx rate limiting, TLS 1.3, security headers |
| Treasury | Gnosis Safe 3-of-5 multisig; all hardware wallets |
| Key management | No software keys in production; Ledger / Trezor / GridPlus |

---

## Getting Started

### Prerequisites

- Node.js ≥ 22.x
- Hardhat ≥ 2.22
- Solidity 0.8.26 (via solc)

### Install

```bash
npm install
```

### Compile

```bash
npx hardhat compile
```

### Test

```bash
npx hardhat test
```

### Run Static Analysis

```bash
# Slither
pip install slither-analyzer
slither contracts/HardenedContract.sol --print human-summary

# Mythril
pip install mythril
myth analyze contracts/HardenedContract.sol
```

### Verify Signature (off-chain)

```bash
node infra/verifySignature.js
```

---

## Multisig Workflow

All treasury operations and contract upgrades require a 3-of-5 Gnosis Safe approval:

1. Proposer creates transaction in Safe UI or via Safe SDK.
2. Minimum 3 hardware-wallet signers confirm off-chain.
3. Transaction is executed on-chain once threshold is met.
4. For protocol upgrades: 48-hour timelock before execution.

---

## Audit

A full independent audit was conducted by **CertiKnight Security Labs** (March–April 2026). See [docs/AUDIT_REPORT.md](docs/AUDIT_REPORT.md).

**Findings:** 2 Medium (fixed), 3 Low/Informational (acknowledged). Zero critical or high findings.

---

## Responsible Disclosure

Found a vulnerability? Please report it privately to **security@globalvult.io** (PGP: `globalvult_security` on Keybase). We operate a bug bounty programme and commit to a 48-hour acknowledgement SLA.

Do **not** submit vulnerabilities as public GitHub issues.

---

## License

MIT — see `LICENSE` for details.  
Smart contract security audits and infrastructure configurations are provided for educational and operational reference only.

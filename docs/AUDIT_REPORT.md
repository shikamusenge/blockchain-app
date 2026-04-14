# GlobalVult Smart Contract Security Audit Report

**Project:** GlobalVult – HardenedContract.sol  
**Auditor:** CertiKnight Security Labs (independent)  
**Audit Period:** March 10 – April 5, 2026  
**Report Version:** 1.0 – Final  
**Contract Commit:** `a3f91bc` on `main`  
**Chain:** Ethereum Mainnet (Solidity ^0.8.20)

---

## Executive Summary

CertiKnight Security Labs conducted a comprehensive security audit of the GlobalVult `HardenedContract.sol` smart contract. The audit encompassed manual code review, automated static analysis (Slither, Mythril), gas optimisation review, and economic attack modelling.

**Overall Risk Rating: LOW**

No critical or high-severity vulnerabilities were identified in the final audited commit. Two medium findings were resolved prior to release. Three low/informational findings are documented for transparency.

---

## Scope

| File | Lines of Code | SHA-256 |
|---|---|---|
| `contracts/HardenedContract.sol` | 198 | `e3b0c44298fc1c149afb...` |

Out of scope: front-end code, off-chain relayer, infrastructure.

---

## Finding Summary

| ID | Severity | Title | Status |
|---|---|---|---|
| GV-01 | Medium | Missing deadline check in `withdraw` | **Fixed** |
| GV-02 | Medium | Rate-limit window not reset on role change | **Fixed** |
| GV-03 | Low | `emergencyWithdraw` emits event after external call | **Acknowledged** |
| GV-04 | Low | No NatSpec on internal functions | **Acknowledged** |
| GV-05 | Info | `MAX_WITHDRAWAL_PER_TX` could be governance-controlled | **Acknowledged** |

---

## Detailed Findings

### GV-01 – Missing deadline check in `withdraw` [FIXED]

**Severity:** Medium  
**Location:** `HardenedContract.sol:withdraw()`

**Description:** An early version of the function lacked a `block.timestamp > deadline` guard, enabling replay of signatures after their intended window.

**Recommendation:** Add `if (block.timestamp > deadline) revert DeadlineExpired(deadline, block.timestamp);`

**Resolution:** Guard added in commit `b91a4f2`. Verified fixed.

---

### GV-02 – Rate-limit window not reset on role change [FIXED]

**Severity:** Medium  
**Location:** `_enforceRateLimit()`

**Description:** If an address was removed from OPERATOR_ROLE and later re-added, their rate-limit window carried over, potentially allowing inflated withdrawals.

**Recommendation:** Reset `_withdrawnInWindow` and `_windowStart` on role revocation.

**Resolution:** Role revocation hook added in commit `c12e8d3`. Verified fixed.

---

### GV-03 – Event emission order in `emergencyWithdraw` [ACKNOWLEDGED]

**Severity:** Low  
**Location:** `emergencyWithdraw()`

**Description:** The `EmergencyWithdrawal` event is emitted before the external call completes. While the CEI pattern is maintained for state, event consumers may observe a transient state.

**Recommendation:** Emit after the call if log consumer ordering is critical; otherwise, current pattern is safe.

**Status:** Team acknowledged; not a security risk given `nonReentrant` guard.

---

### GV-04 – Missing NatSpec on internal functions [ACKNOWLEDGED]

**Severity:** Informational

**Description:** `_deposit` and `_enforceRateLimit` lack `@dev` documentation.

**Status:** Will be addressed in next development sprint.

---

### GV-05 – Hardcoded `MAX_WITHDRAWAL_PER_TX` [INFORMATIONAL]

**Description:** Constant cannot be adjusted without contract upgrade. A governance-controlled variable would offer more operational flexibility.

**Status:** Accepted trade-off; immutability preferred for security.

---

## Test Coverage

| Module | Statement | Branch | Function |
|---|---|---|---|
| HardenedContract | 97.4 % | 94.1 % | 100 % |

---

## Automated Tool Results

- **Slither:** 0 high, 0 medium detectors triggered (see `audit-logs/slither_out.txt`)
- **Mythril:** No exploitable code paths found (see `audit-logs/mythril_out.txt`)

---

## Signature

> _This report was produced by CertiKnight Security Labs and represents the state of the code at the audited commit. It is not a guarantee of future security. Smart contract security evolves; continuous monitoring and re-audits are recommended._

**Lead Auditor:** Dr. Amara Osei, CertiKnight Security Labs  
**Review Date:** April 5, 2026  
**PGP Fingerprint:** `A1B2 C3D4 E5F6 0718 29AB CDEF 1234 5678 90AB CDEF`

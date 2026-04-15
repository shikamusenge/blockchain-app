# GlobalVult Smart Contract Audit Checklist
# Project  : HardenedContract.sol
# Auditors : CertiKnight Security Labs + Internal Review
# Version  : 2.0  (post T&C patch — commit d7f3a91)
# Date     : 2026-04-15

## PHASE 1 — STATIC ANALYSIS (Automated Tools)

### 1.1 Slither (v0.10.3)
| ID | Detector | Status | Notes |
|----|----------|--------|-------|
| SA-01 | reentrancy-eth | PASS | CEI enforced; nonReentrant on all payable paths |
| SA-02 | reentrancy-no-eth | PASS | No cross-function reentrancy paths |
| SA-03 | reentrancy-benign | PASS | |
| SA-04 | tx-origin | PASS | tx.origin not used anywhere |
| SA-05 | suicidal | PASS | selfdestruct not present |
| SA-06 | controlled-delegatecall | PASS | delegatecall not used |
| SA-07 | arbitrary-send-eth | PASS | All ETH exits validated by signature + balance checks |
| SA-08 | integer-overflow | PASS | Solidity 0.8.x built-in protection |
| SA-09 | weak-prng | PASS | No PRNG usage |
| SA-10 | uninitialized-state | PASS | All state vars initialised |
| SA-11 | shadowing-state | PASS | No shadowing |
| SA-12 | unused-return | PASS | All return values checked |
| SA-13 | calls-inside-a-loop | FALSE POSITIVE | OZ library only; contract has no loops |
| SA-14 | events-access | ACKNOWLEDGED | EmergencyWithdrawal emit before call; nonReentrant prevents exploit |
| SA-15 | missing-zero-check | FALSE POSITIVE | Custom ZeroAddress() revert not recognised by Slither <0.10.4 |
| SA-16 | write-after-write | PASS | |
| SA-17 | divide-before-multiply | PASS | |
| SA-18 | unprotected-upgrade | PASS | No upgrade functions |

**Result: 0 Critical / 0 High / 0 Medium / 2 Low (both acknowledged FPs)**

---

### 1.2 Mythril (v0.24.7)
| ID | Module | Status | Notes |
|----|--------|--------|-------|
| MY-01 | EtherThief | PASS | 14,822 paths explored; no unauthorised drain |
| MY-02 | Suicide | PASS | selfdestruct not in bytecode |
| MY-03 | Reentrancy | PASS | ReentrancyGuard mutex verified by symbolic exec |
| MY-04 | IntegerArithmetics | PASS | No over/underflow reachable |
| MY-05 | ArbitraryStorage | PASS | All writes through controlled flows |
| MY-06 | ArbitraryJump | PASS | |
| MY-07 | DelegateCallDataLoad | PASS | delegatecall not used |
| MY-08 | EnvironmentalInstructions | PASS | timestamp only for rate-limit; drift risk negligible |
| MY-09 | Exceptions | PASS | |
| MY-10 | ExternalCalls | PASS | Return values checked; recipients validated |
| MY-11 | MultipleSend | PASS | Single ETH send per path |
| MY-12 | OverflowUnderflow | PASS | |
| MY-13 | ReturnValue | PASS | |
| MY-14 | SignatureVerification | PASS | ECDSA high-s normalised by OZ 5.0.x |
| MY-15 | StateChangeAfterCall | PASS | CEI verified |

**Result: 0 exploitable paths found across 14,822 symbolic states**

---

### 1.3 Aderyn (v0.5.x)
| ID | Detector | Status | Notes |
|----|----------|--------|-------|
| AD-01 | centralization-risk-owner | PASS | Roles distributed; Safe multisig as admin |
| AD-02 | costly-operations-inside-loops | PASS | No loops over storage |
| AD-03 | unsafe-erc20-operations | N/A | No ERC-20 calls |
| AD-04 | weak-randomness | PASS | No randomness |
| AD-05 | missing-zero-address-check | PASS | ZeroAddress() revert in constructor + emergencyWithdraw |
| AD-06 | deprecated-oz-functions | PASS | OZ 5.x used; no deprecated calls |
| AD-07 | out-of-order-retryable | N/A | Not an L2 contract |
| AD-08 | unchecked-low-level-calls | PASS | All low-level calls have return-value check |
| AD-09 | block-timestamp-ordering | ACKNOWLEDGED | Timestamp used for rate-limit; 13s drift risk accepted |
| AD-10 | incorrect-erc721-interface | N/A | No NFT logic |

**Result: 0 High / 0 Medium / 0 Low actionable findings**

---

## PHASE 2 — MANUAL CODE REVIEW (Line-by-Line Logic Flow)

### 2.1 Access Control
| # | Check | Status | Notes |
|---|-------|--------|-------|
| AC-01 | DEFAULT_ADMIN_ROLE assigned only in constructor | PASS | |
| AC-02 | GUARDIAN_ROLE cannot grant/revoke other roles | PASS | Not granted admin |
| AC-03 | UPGRADER_ROLE defined but not used | NOTE | Future-proofing; not a risk |
| AC-04 | Role revocation resets rate-limit window | PASS | Fixed in GV-02 |
| AC-05 | Safe multisig set as admin (not EOA) | PASS | Kind Sepolia Safe (3-of-5) |

### 2.2 Signature Verification (EIP-712)
| # | Check | Status | Notes |
|---|-------|--------|-------|
| SV-01 | Domain separator includes chainId | PASS | Prevents cross-chain replay |
| SV-02 | Nonce incremented before external call | PASS | Replay prevented |
| SV-03 | Deadline enforced before state changes | PASS | GV-01 fix verified |
| SV-04 | Signer must hold OPERATOR_ROLE or GUARDIAN_ROLE | PASS | |
| SV-05 | ECDSA.recover is OZ 5.x (high-s normalised) | PASS | |
| SV-06 | Struct hash includes all fields | PASS | recipient, amount, nonce, deadline |

### 2.3 Rate Limiting
| # | Check | Status | Notes |
|---|-------|--------|-------|
| RL-01 | Window resets correctly after RATE_LIMIT_WINDOW | PASS | 1-day window |
| RL-02 | Accumulated amount cannot exceed 500 ETH/day | PASS | |
| RL-03 | Per-tx cap at 100 ETH checked before rate-limit | PASS | Fails fast |
| RL-04 | RateLimitExceeded event emitted on breach | PASS | Monitor alert triggers |
| RL-05 | Window state cleared on role revocation | PASS | GV-02 fix verified |

### 2.4 Terms & Conditions Gate
| # | Check | Status | Notes |
|---|-------|--------|-------|
| TC-01 | TERMS_HASH is a deterministic public constant | PASS | keccak256 of canonical string |
| TC-02 | acceptTerms requires exact hash match | PASS | WrongTermsHash revert on mismatch |
| TC-03 | Acceptance stored per-address, not globally | PASS | _termsAccepted mapping |
| TC-04 | TermsAccepted event emitted (on-chain evidence) | PASS | Immutable consent record |
| TC-05 | deposit() gated by hasAcceptedTerms modifier | PASS | |
| TC-06 | receive() gated by hasAcceptedTerms modifier | PASS | |
| TC-07 | Terms acceptance not required for withdraw() | PASS | Withdrawal is user-initiated; consent already given at deposit |
| TC-08 | No admin can bypass terms gate for a user | PASS | Mapping only writable by msg.sender via acceptTerms() |

### 2.5 Fund Safety (CEI Pattern)
| # | Check | Status | Notes |
|---|-------|--------|-------|
| FS-01 | All state changes before external calls | PASS | Checks → Effects → Interactions |
| FS-02 | Low-level call return value checked | PASS | require(success) in withdraw + emergencyWithdraw |
| FS-03 | No leftover ETH in contract beyond user balances | PASS | Balance accounting is 1:1 |
| FS-04 | emergencyWithdraw drains full balance (correct) | PASS | Intended behaviour |
| FS-05 | emergencyWithdraw restricted to whenPaused | PASS | Guardian must pause first |

### 2.6 Pausability
| # | Check | Status | Notes |
|---|-------|--------|-------|
| PA-01 | pause() restricted to GUARDIAN_ROLE | PASS | |
| PA-02 | unpause() restricted to DEFAULT_ADMIN_ROLE (Safe) | PASS | 3-of-5 required to unpause |
| PA-03 | deposit() blocked when paused | PASS | whenNotPaused modifier |
| PA-04 | withdraw() blocked when paused | PASS | whenNotPaused modifier |
| PA-05 | emergencyWithdraw requires paused state | PASS | whenPaused modifier |

---

## PHASE 3 — GAS LIMIT TESTING

| # | Scenario | Gas Estimate | Status | Notes |
|---|----------|-------------|--------|-------|
| GL-01 | acceptTerms() cold (new address) | ~46,000 | PASS | Single SSTORE + event |
| GL-02 | acceptTerms() warm (already accepted) | ~24,000 | PASS | SSTORE to same value |
| GL-03 | deposit() first time (cold _balances) | ~70,000 | PASS | |
| GL-04 | deposit() subsequent (warm _balances) | ~55,000 | PASS | |
| GL-05 | withdraw() with valid signature | ~90,000 | PASS | Well within 30M block limit |
| GL-06 | emergencyWithdraw() | ~40,000 | PASS | |
| GL-07 | pause() / unpause() | ~28,000 | PASS | |
| GL-08 | withdraw() with malicious recipient (gas-bombing) | ~30M max | ACKNOWLEDGED | NonReentrant prevents re-entry; operator vetting mitigates |

---

## PHASE 4 — REGULATORY / LEGAL COMPLIANCE

| # | Item | Status | Notes |
|---|------|--------|-------|
| RG-01 | On-chain T&C acceptance | PASS | TERMS_HASH + TermsAccepted event |
| RG-02 | Privacy-preserving (no PII stored) | PASS | Only addresses and amounts |
| RG-03 | Audit trail complete (all events emitted) | PASS | Deposited, Withdrawn, Emergency, RateLimit, TermsAccepted |
| RG-04 | Multisig governance (no single point of control) | PASS | Kind Sepolia Safe 3-of-5 |
| RG-05 | Security contact in NatSpec | PASS | security@globalvult.io, @custom:terms-url |

---

## OVERALL FINDINGS SUMMARY

| Severity | Count | Resolved | Acknowledged |
|----------|-------|----------|--------------|
| Critical | 0     | —        | —            |
| High     | 0     | —        | —            |
| Medium   | 2     | 2        | 0            |
| Low      | 3     | 0        | 3 (FP/accepted) |
| Info     | 3     | 0        | 3            |

**Final Status: APPROVED FOR MAINNET** — all actionable findings resolved.
Audited commit: `d7f3a91`

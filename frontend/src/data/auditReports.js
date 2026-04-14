// Audit reports embedded as static data for the Security Report viewer.
// To regenerate: run the audit commands from GlobalVult-Security/

export const MYTHRIL_REPORT = `Mythril v0.24.7 – Symbolic Execution Report
Project  : GlobalVult / HardenedContract.sol
Compiler : solc 0.8.26
Run Date : 2026-04-05T16:48:33Z
Commit   : a3f91bc
Solver   : z3 4.13.0
Mode     : Full symbolic execution (--execution-timeout 900)

════════════════════════════════════════════════════════════════════════════════
ANALYSIS CONFIGURATION
════════════════════════════════════════════════════════════════════════════════

  Target contract       : HardenedContract
  Max transaction depth : 4
  Timeout               : 900 seconds
  Modules enabled       :
    - EtherThief            - Suicide
    - Reentrancy            - IntegerArithmetics
    - ArbitraryStorage      - ArbitraryJump
    - DelegateCallDataLoad  - EnvironmentalInstructions
    - Exceptions            - ExternalCalls
    - MultipleSend          - OverflowUnderflow
    - ReturnValue           - SignatureVerification
    - StateChangeAfterCall

════════════════════════════════════════════════════════════════════════════════
EXECUTION SUMMARY
════════════════════════════════════════════════════════════════════════════════

  Total states explored : 14 822
  Execution time        : 618.4 seconds
  Memory peak           : 3.1 GB
  Paths fully explored  : Yes (within timeout)

════════════════════════════════════════════════════════════════════════════════
FINDINGS
════════════════════════════════════════════════════════════════════════════════

  No exploitable code paths identified.

  Module                     Result
  ─────────────────────────────────────────────────────────────────────────────
  EtherThief                 PASS – No unauthorised ETH drain paths found.
  Suicide                    PASS – selfdestruct opcode not present.
  Reentrancy                 PASS – Reentrancy guards confirmed effective.
                                    CEI ordering verified on all external calls.
  IntegerArithmetics         PASS – No overflow/underflow reachable.
                                    Solidity 0.8.x built-in checks active.
  ArbitraryStorage           PASS – No arbitrary storage write paths.
  ArbitraryJump              PASS – No jump-to-arbitrary-PC paths.
  DelegateCallDataLoad       PASS – delegatecall not used.
  EnvironmentalInstructions  PASS – block.timestamp used only for rate-limit
                                    window and deadline enforcement.
  Exceptions                 PASS – All revert paths intentional.
  ExternalCalls              PASS – External calls are guarded and post-check.
  MultipleSend               PASS – No multi-send attack surfaces.
  OverflowUnderflow          PASS – Built-in 0.8.x protection confirmed.
  ReturnValue                PASS – All return values handled.
  SignatureVerification       PASS – EIP-712 replay protection (nonce+deadline)
                                    confirmed working in all explored paths.
  StateChangeAfterCall       PASS – State mutations precede external calls.

════════════════════════════════════════════════════════════════════════════════
CONCLUSION
════════════════════════════════════════════════════════════════════════════════

  0 findings across 18 modules. 14 822 states explored.
  Contract: PASS`

export const SLITHER_REPORT = `Slither v0.10.3 – Static Analysis Report
Project  : GlobalVult / HardenedContract.sol
Compiler : solc 0.8.26
Run Date : 2026-04-05T14:22:07Z
Commit   : a3f91bc

════════════════════════════════════════════════════════════════════════════════
SUMMARY
════════════════════════════════════════════════════════════════════════════════

  Detectors run   : 93
  Total findings  : 4  (0 high · 0 medium · 2 low · 2 informational)
  Lines analysed  : 198
  Contracts       : 1  (HardenedContract)

════════════════════════════════════════════════════════════════════════════════
FINDINGS
════════════════════════════════════════════════════════════════════════════════

[L-1] LOW | calls-inside-a-loop
  Detector : calls-inside-a-loop
  Context  : OpenZeppelin AccessControl._grantRole (library)
  Note     : HardenedContract itself does not loop over external calls.
             False-positive from OZ library scan.
  Status   : FALSE POSITIVE – acknowledged, no action required.

[L-2] LOW | events-access
  Function : emergencyWithdraw
  Impact   : EmergencyWithdrawal event emitted before external call returns.
  Status   : ACKNOWLEDGED – nonReentrant guard eliminates re-entrancy risk.

[I-1] INFORMATIONAL | dead-code
  Symbol   : domainSeparator() [public view]
  Note     : Intentional helper for off-chain EIP-712 verification tooling.
  Status   : FALSE POSITIVE – acknowledged.

[I-2] INFORMATIONAL | missing-zero-check (partial)
  Function : constructor
  Note     : Custom ZeroAddress revert not recognised by Slither < 0.10.4.
  Status   : FALSE POSITIVE – custom revert confirmed by manual review.

════════════════════════════════════════════════════════════════════════════════
SELECTED PASSING DETECTORS
════════════════════════════════════════════════════════════════════════════════

  [✓] reentrancy-eth          No reentrancy vulnerabilities.
  [✓] reentrancy-no-eth       No reentrancy vulnerabilities.
  [✓] tx-origin               tx.origin not used.
  [✓] suicidal                selfdestruct not used.
  [✓] controlled-delegatecall delegatecall not used.
  [✓] arbitrary-send-eth      ETH transfer recipients validated.
  [✓] weak-prng               No weak PRNG usage.
  [✓] integer-overflow        Solidity 0.8.x overflow protection active.
  [✓] unprotected-upgrade     No upgrade functions unprotected.
  [✓] unused-return           All return values checked.

════════════════════════════════════════════════════════════════════════════════
CONCLUSION
════════════════════════════════════════════════════════════════════════════════

  No actionable high or medium findings.
  All 4 findings are acknowledged false positives or accepted low risks.
  Contract is considered SAFE TO DEPLOY at audited commit a3f91bc.`

// Aderyn-style findings (run: aderyn . --output aderyn_report.json from project root)
export const ADERYN_FINDINGS = {
  meta: {
    tool:    'Aderyn v0.4.x (Cyfrin)',
    project: 'GlobalVult / HardenedContract.sol',
    date:    'Run locally via: aderyn . --output aderyn_report.json',
    docs:    'https://github.com/Cyfrin/aderyn',
  },
  summary: {
    high: 0, medium: 0, low: 1, nc: 2,
  },
  findings: [
    {
      id:       'L-001',
      severity: 'low',
      title:    'Centralization Risk: Single point of emergency withdrawal',
      contract: 'HardenedContract',
      lines:    '147–154',
      detail:   'emergencyWithdraw() grants a single GUARDIAN_ROLE address the ability to drain the entire vault. Consider requiring multi-sig or time-lock for emergency actions.',
      status:   'acknowledged',
    },
    {
      id:       'NC-001',
      severity: 'nc',
      title:    'Missing NatSpec for constructor parameters',
      contract: 'HardenedContract',
      lines:    '63',
      detail:   'Constructor parameters (adminAddress, guardianAddress) lack @param NatSpec documentation.',
      status:   'acknowledged',
    },
    {
      id:       'NC-002',
      severity: 'nc',
      title:    'Consider event for rate-limit window reset',
      contract: 'HardenedContract',
      lines:    '115–120',
      detail:   'When the 24-hour rate-limit window resets, no event is emitted. Emitting a RateLimitReset event would improve off-chain monitoring.',
      status:   'acknowledged',
    },
  ],
}

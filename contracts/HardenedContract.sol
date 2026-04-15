// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title HardenedContract
 * @notice Production-grade hardened vault contract implementing multi-layer security controls.
 * @dev Incorporates: reentrancy guards, access control, pausability, rate limiting,
 *      signature verification (EIP-712), CEI pattern ompliance, and on-chain
 *      terms-and-conditions acceptance gate.
 * @custom:security-contact security@globalvult.io
 * @custom:terms-hash 0x... (keccak256 of GlobalVult T&C v1.0 — see TERMS_HASH constant)
 * @custom:terms-url  https://globalvult.io/terms/v1.0
 */

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract HardenedContract is ReentrancyGuard, Pausable, AccessControl, EIP712 {
    using ECDSA for bytes32;

    // ─── Roles ────────────────────────────────────────────────────────────────
    bytes32 public constant OPERATOR_ROLE  = keccak256("OPERATOR_ROLE");
    bytes32 public constant GUARDIAN_ROLE  = keccak256("GUARDIAN_ROLE");
    bytes32 public constant UPGRADER_ROLE  = keccak256("UPGRADER_ROLE");

    // ─── Terms & Conditions ────────────────────────────────────────────────────
    // keccak256 of the canonical T&C document string.
    // Users must call acceptTerms(TERMS_HASH) before depositing; this creates
    // an immutable on-chain record of informed consent.
    // Document: https://globalvult.io/terms/v1.0
    bytes32 public constant TERMS_HASH = keccak256(
        abi.encodePacked("GlobalVult Terms and Conditions v1.0 | https://globalvult.io/terms/v1.0 | 2026-04-15")
    );

    mapping(address => bool) private _termsAccepted;

    // ─── EIP-712 Type Hash ────────────────────────────────────────────────────
    bytes32 private constant WITHDRAWAL_TYPEHASH = keccak256(
        "Withdrawal(address recipient,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    // ─── State ────────────────────────────────────────────────────────────────
    uint256 public constant MAX_WITHDRAWAL_PER_TX  = 100 ether;
    uint256 public constant RATE_LIMIT_WINDOW      = 1 days;
    uint256 public constant RATE_LIMIT_MAX_AMOUNT  = 500 ether;

    mapping(address => uint256) private _nonces;
    mapping(address => uint256) private _windowStart;
    mapping(address => uint256) private _withdrawnInWindow;
    mapping(address => uint256) private _balances;

    // ─── Events ───────────────────────────────────────────────────────────────
    event Deposited(address indexed depositor, uint256 amount);
    event Withdrawn(address indexed recipient, uint256 amount, uint256 nonce);
    event EmergencyWithdrawal(address indexed guardian, uint256 amount);
    event RateLimitExceeded(address indexed account, uint256 attempted, uint256 window);
    event TermsAccepted(address indexed user, bytes32 indexed termsHash);

    // ─── Errors ───────────────────────────────────────────────────────────────
    error DeadlineExpired(uint256 deadline, uint256 current);
    error InvalidSignature();
    error InvalidNonce(uint256 expected, uint256 provided);
    error ExceedsMaxWithdrawal(uint256 requested, uint256 max);
    error RateLimitReached(uint256 available);
    error InsufficientBalance(uint256 balance, uint256 requested);
    error ZeroAddress();
    error ZeroAmount();
    error TermsNotAccepted();
    error WrongTermsHash(bytes32 provided, bytes32 expected);

    // ─── Constructor ──────────────────────────────────────────────────────────
    constructor(address adminAddress, address guardianAddress)
        EIP712("GlobalVultHardened", "1")
    {
        if (adminAddress == address(0) || guardianAddress == address(0))
            revert ZeroAddress();

        _grantRole(DEFAULT_ADMIN_ROLE, adminAddress);
        _grantRole(OPERATOR_ROLE,      adminAddress);
        _grantRole(GUARDIAN_ROLE,      guardianAddress);
    }

    // ─── Modifiers ────────────────────────────────────────────────────────────
    modifier hasAcceptedTerms() {
        if (!_termsAccepted[msg.sender]) revert TermsNotAccepted();
        _;
    }

    // ─── External: Terms Acceptance ───────────────────────────────────────────
    /**
     * @notice Record on-chain that msg.sender has read and accepted the protocol
     *         Terms and Conditions (TERMS_HASH). Must be called before depositing.
     * @param termsHash Must equal TERMS_HASH — ensures the caller received the
     *                  correct document and is not blindly accepting unknown terms.
     */
    function acceptTerms(bytes32 termsHash) external {
        if (termsHash != TERMS_HASH) revert WrongTermsHash(termsHash, TERMS_HASH);
        _termsAccepted[msg.sender] = true;
        emit TermsAccepted(msg.sender, TERMS_HASH);
    }

    /**
     * @notice Returns true if the account has accepted the current terms.
     */
    function hasTermsAccepted(address account) external view returns (bool) {
        return _termsAccepted[account];
    }

    // ─── Receive / Fallback ───────────────────────────────────────────────────
    receive() external payable whenNotPaused hasAcceptedTerms {
        _deposit();
    }

    // ─── External: Deposit ────────────────────────────────────────────────────
    /**
     * @notice Deposit ETH into the vault. Caller must have called acceptTerms() first.
     */
    function deposit() external payable whenNotPaused nonReentrant hasAcceptedTerms {
        _deposit();
    }

    // ─── External: Withdraw (signed) ──────────────────────────────────────────
    /**
     * @notice Withdraw ETH using an off-chain EIP-712 signed authorization.
     * @param recipient  Address to send funds to.
     * @param amount     Wei to withdraw.
     * @param deadline   Unix timestamp after which the signature is invalid.
     * @param signature  Operator/Guardian ECDSA signature over the typed hash.
     */
    function withdraw(
        address recipient,
        uint256 amount,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        // Checks
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0)             revert ZeroAmount();
        if (block.timestamp > deadline)
            revert DeadlineExpired(deadline, block.timestamp);
        if (amount > MAX_WITHDRAWAL_PER_TX)
            revert ExceedsMaxWithdrawal(amount, MAX_WITHDRAWAL_PER_TX);

        uint256 senderNonce = _nonces[msg.sender];

        bytes32 structHash = keccak256(
            abi.encode(
                WITHDRAWAL_TYPEHASH,
                recipient,
                amount,
                senderNonce,
                deadline
            )
        );
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = digest.recover(signature);

        if (!hasRole(OPERATOR_ROLE, signer) && !hasRole(GUARDIAN_ROLE, signer))
            revert InvalidSignature();

        if (_balances[msg.sender] < amount)
            revert InsufficientBalance(_balances[msg.sender], amount);

        _enforceRateLimit(msg.sender, amount);

        // Effects
        _nonces[msg.sender] = senderNonce + 1;
        _balances[msg.sender] -= amount;

        // Interaction
        emit Withdrawn(recipient, amount, senderNonce);
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Transfer failed");
    }

    // ─── External: Emergency Withdrawal (Guardian) ────────────────────────────
    /**
     * @notice Drain the contract in an emergency. Only callable by GUARDIAN_ROLE.
     */
    function emergencyWithdraw(address payable to)
        external
        onlyRole(GUARDIAN_ROLE)
        whenPaused
        nonReentrant
    {
        if (to == address(0)) revert ZeroAddress();
        uint256 balance = address(this).balance;
        emit EmergencyWithdrawal(to, balance);
        (bool ok, ) = to.call{value: balance}("");
        require(ok, "Emergency transfer failed");
    }

    // ─── External: Admin Controls ─────────────────────────────────────────────
    function pause()   external onlyRole(GUARDIAN_ROLE) { _pause(); }
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) { _unpause(); }

    // ─── Views ────────────────────────────────────────────────────────────────
    function balanceOf(address account) external view returns (uint256) {
        return _balances[account];
    }

    function noncesOf(address account) external view returns (uint256) {
        return _nonces[account];
    }

    function remainingWindowAllowance(address account) external view returns (uint256) {
        if (block.timestamp > _windowStart[account] + RATE_LIMIT_WINDOW) {
            return RATE_LIMIT_MAX_AMOUNT;
        }
        uint256 used = _withdrawnInWindow[account];
        return used >= RATE_LIMIT_MAX_AMOUNT ? 0 : RATE_LIMIT_MAX_AMOUNT - used;
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ─── Internal ─────────────────────────────────────────────────────────────
    function _deposit() internal {
        if (msg.value == 0) revert ZeroAmount();
        _balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    function _enforceRateLimit(address account, uint256 amount) internal {
        if (block.timestamp > _windowStart[account] + RATE_LIMIT_WINDOW) {
            _windowStart[account]      = block.timestamp;
            _withdrawnInWindow[account] = 0;
        }
        uint256 newTotal = _withdrawnInWindow[account] + amount;
        if (newTotal > RATE_LIMIT_MAX_AMOUNT) {
            uint256 available = RATE_LIMIT_MAX_AMOUNT - _withdrawnInWindow[account];
            emit RateLimitExceeded(account, amount, _windowStart[account]);
            revert RateLimitReached(available);
        }
        _withdrawnInWindow[account] = newTotal;
    }
}

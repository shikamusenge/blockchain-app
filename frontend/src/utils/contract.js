import { ethers } from 'ethers'
import ABI from '../abi/HardenedContract.json'

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS ?? ''
export const EXPECTED_CHAIN_ID = BigInt(import.meta.env.VITE_CHAIN_ID ?? '31337')

export const OPERATOR_ROLE  = ethers.keccak256(ethers.toUtf8Bytes('OPERATOR_ROLE'))
export const GUARDIAN_ROLE  = ethers.keccak256(ethers.toUtf8Bytes('GUARDIAN_ROLE'))
export const DEFAULT_ADMIN_ROLE = ethers.ZeroHash

// Must match keccak256(abi.encodePacked(...)) in HardenedContract.sol
export const TERMS_HASH = ethers.keccak256(
  ethers.toUtf8Bytes(
    'GlobalVult Terms and Conditions v1.0 | https://globalvult.io/terms/v1.0 | 2026-04-15'
  )
)

/** Check if an address has accepted the on-chain terms. */
export async function checkTermsAccepted(account) {
  const provider = await getProvider()
  const contract = getContract(provider)
  return contract.hasTermsAccepted(account)
}

/** Submit the on-chain acceptTerms() tx. Returns receipt. */
export async function acceptTerms(signer) {
  const contract = getContract(signer)
  const tx = await contract.acceptTerms(TERMS_HASH)
  return tx.wait()
}

/** Return a BrowserProvider backed by MetaMask. */
export async function getProvider() {
  if (!window.ethereum) throw new Error('MetaMask (or compatible wallet) not detected. Please install it.')
  return new ethers.BrowserProvider(window.ethereum)
}

/** Request accounts and return the signer. */
export async function connectWallet() {
  const provider = await getProvider()
  await provider.send('eth_requestAccounts', [])
  return provider.getSigner()
}

/** Return a contract instance (read-only with provider, or read-write with signer). */
export function getContract(signerOrProvider) {
  if (!CONTRACT_ADDRESS || CONTRACT_ADDRESS === ethers.ZeroAddress) {
    throw new Error('Contract address not configured. Set VITE_CONTRACT_ADDRESS in .env')
  }
  return new ethers.Contract(CONTRACT_ADDRESS, ABI, signerOrProvider)
}

/** Fetch all on-chain stats for a given account address. */
export async function fetchVaultStats(account) {
  const provider = await getProvider()
  const contract = getContract(provider)

  const [
    balance,
    nonce,
    remaining,
    isPaused,
    isOperator,
    isGuardian,
    isAdmin,
  ] = await Promise.all([
    contract.balanceOf(account),
    contract.noncesOf(account),
    contract.remainingWindowAllowance(account),
    contract.paused(),
    contract.hasRole(OPERATOR_ROLE, account),
    contract.hasRole(GUARDIAN_ROLE, account),
    contract.hasRole(DEFAULT_ADMIN_ROLE, account),
  ])

  return {
    balance:       ethers.formatEther(balance),
    nonce:         nonce.toString(),
    remaining:     ethers.formatEther(remaining),
    isPaused,
    isOperator,
    isGuardian,
    isAdmin,
  }
}

/** Deposit ETH into the vault. Returns tx receipt. */
export async function deposit(signer, amountEth) {
  const contract = getContract(signer)
  const tx = await contract.deposit({ value: ethers.parseEther(amountEth) })
  return tx.wait()
}

/**
 * Submit a signed withdrawal.
 * `signature` is a 0x-prefixed hex string from the operator/guardian.
 */
export async function withdraw(signer, recipient, amountEth, deadline, signature) {
  const contract = getContract(signer)
  const tx = await contract.withdraw(
    recipient,
    ethers.parseEther(amountEth),
    BigInt(deadline),
    signature,
  )
  return tx.wait()
}

/** Pause the vault (guardian only). */
export async function pause(signer) {
  return (await getContract(signer).pause()).wait()
}

/** Unpause the vault (admin only). */
export async function unpause(signer) {
  return (await getContract(signer).unpause()).wait()
}

/** Emergency withdraw (guardian, paused only). */
export async function emergencyWithdraw(signer, to) {
  return (await getContract(signer).emergencyWithdraw(to)).wait()
}

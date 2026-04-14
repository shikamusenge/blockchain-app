import { ethers } from 'ethers'

const DOMAIN_NAME    = 'GlobalVultHardened'
const DOMAIN_VERSION = '1'

const WITHDRAWAL_TYPES = {
  Withdrawal: [
    { name: 'recipient', type: 'address' },
    { name: 'amount',    type: 'uint256' },
    { name: 'nonce',     type: 'uint256' },
    { name: 'deadline',  type: 'uint256' },
  ],
}

/**
 * Sign a withdrawal authorization (for operators/guardians).
 * Returns a 0x-prefixed hex signature to be passed to withdraw().
 */
export async function signWithdrawal(signer, contractAddress, recipient, amountEth, nonce, deadline) {
  const network = await signer.provider.getNetwork()
  const domain = {
    name:              DOMAIN_NAME,
    version:           DOMAIN_VERSION,
    chainId:           network.chainId,
    verifyingContract: contractAddress,
  }
  const value = {
    recipient,
    amount:   ethers.parseEther(amountEth),
    nonce:    BigInt(nonce),
    deadline: BigInt(deadline),
  }
  return signer.signTypedData(domain, WITHDRAWAL_TYPES, value)
}

/** Returns Unix timestamp (seconds) N minutes from now. */
export function deadlineInMinutes(minutes = 30) {
  return Math.floor(Date.now() / 1000) + minutes * 60
}

/** Formats a Unix timestamp as a human-readable string. */
export function formatDeadline(ts) {
  return new Date(Number(ts) * 1000).toLocaleString()
}

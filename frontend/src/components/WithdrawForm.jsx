import { useState } from 'react'
import { ethers } from 'ethers'
import { withdraw, CONTRACT_ADDRESS } from '../utils/contract.js'
import { signWithdrawal, deadlineInMinutes, formatDeadline } from '../utils/signatures.js'

export default function WithdrawForm({ signer, account, stats, onSuccess, onError }) {
  const canSelfSign = stats?.isOperator || stats?.isGuardian || stats?.isAdmin

  const [recipient,  setRecipient]  = useState('')
  const [amount,     setAmount]     = useState('')
  const [sigHex,     setSigHex]     = useState('')
  const [minutes,    setMinutes]    = useState(30)
  const [signedDeadline, setSignedDeadline] = useState(null)   // locked at sign time
  const [busy,       setBusy]       = useState(false)
  const [tx,         setTx]         = useState(null)
  const [err,        setErr]        = useState(null)
  const [genBusy,    setGenBusy]    = useState(false)

  function reset() {
    setRecipient(''); setAmount(''); setSigHex(''); setTx(null); setErr(null); setSignedDeadline(null)
  }

  async function handleGenerateSig() {
    setErr(null)
    if (!signer)                         { setErr('Wallet not connected'); return }
    if (!ethers.isAddress(recipient))    { setErr('Invalid recipient address'); return }
    if (!amount || parseFloat(amount) <= 0) { setErr('Enter a valid amount'); return }

    setGenBusy(true)
    try {
      const deadline = deadlineInMinutes(Number(minutes))
      setSignedDeadline(deadline)                    // lock deadline for submission
      const nonce    = stats?.nonce ?? 0n

      const sig = await signWithdrawal(signer, CONTRACT_ADDRESS, recipient, amount, nonce, deadline)
      setSigHex(sig)
    } catch (e) {
      setErr(e?.shortMessage ?? e.message)
    } finally {
      setGenBusy(false)
    }
  }

  async function handleWithdraw(e) {
    e.preventDefault()
    setErr(null); setTx(null)

    if (!signer)                         { setErr('Wallet not connected'); return }
    if (!ethers.isAddress(recipient))    { setErr('Invalid recipient address'); return }
    if (!amount || parseFloat(amount) <= 0) { setErr('Enter a valid amount'); return }
    if (!sigHex)                         { setErr('A valid signature is required'); return }

    setBusy(true)
    try {
      // Use the exact deadline locked at sign time; recomputing it would change the struct hash
      const deadline = signedDeadline ?? deadlineInMinutes(Number(minutes))
      const receipt  = await withdraw(signer, recipient, amount, deadline, sigHex)
      setTx(receipt.hash)
      reset()
      onSuccess?.()
    } catch (e) {
      const msg = e?.info?.error?.message ?? e?.shortMessage ?? e.message
      setErr(msg)
      onError?.(msg)
    } finally {
      setBusy(false)
    }
  }

  const effectiveDeadline = signedDeadline
    ? formatDeadline(signedDeadline)
    : formatDeadline(deadlineInMinutes(Number(minutes)))

  return (
    <div className="card">
      <div className="card-title">⬆ Withdraw ETH (EIP-712)</div>

      {!account && <div className="alert alert-info">Connect wallet to withdraw.</div>}

      {stats?.nonce !== undefined && (
        <div className="stat-row">
          <span className="stat-label">Your nonce</span>
          <span className="stat-value mono">{String(stats.nonce)}</span>
        </div>
      )}

      {tx && (
        <div className="alert alert-success">
          Withdrawal confirmed! Tx: <code style={{ wordBreak: 'break-all' }}>{tx}</code>
        </div>
      )}
      {err && <div className="alert alert-error">{err}</div>}

      <form onSubmit={handleWithdraw}>
        <div className="form-group">
          <label className="form-label">Recipient Address</label>
          <input
            className="form-input"
            type="text"
            placeholder="0x..."
            value={recipient}
            onChange={e => { setRecipient(e.target.value); setSigHex(''); setSignedDeadline(null) }}
            disabled={!account || busy}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Amount (ETH)</label>
          <input
            className="form-input"
            type="number"
            step="0.0001"
            min="0.0001"
            placeholder="0.0"
            value={amount}
            onChange={e => { setAmount(e.target.value); setSigHex(''); setSignedDeadline(null) }}
            disabled={!account || busy}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Deadline (+minutes from now)</label>
          <input
            className="form-input"
            type="number"
            min="1"
            max="1440"
            value={minutes}
            onChange={e => { setMinutes(e.target.value); setSigHex(''); setSignedDeadline(null) }}
            disabled={!account || busy}
          />
          <div className="form-hint">
            {signedDeadline
              ? <span style={{ color: 'var(--green)' }}>🔒 Locked at: {effectiveDeadline}</span>
              : <>Expires at: {effectiveDeadline}</>}
          </div>
        </div>

        {canSelfSign ? (
          <div className="form-group">
            <button
              type="button"
              className="btn btn-secondary btn-full"
              onClick={handleGenerateSig}
              disabled={!account || genBusy || busy}
            >
              {genBusy ? <><span className="spinner" /> Signing…</> : '✍ Sign Withdrawal (EIP-712)'}
            </button>
            {sigHex && (
              <div className="sig-box">
                <div className="form-label" style={{ marginBottom: '4px' }}>Generated Signature</div>
                <code className="sig-text">{sigHex}</code>
              </div>
            )}
          </div>
        ) : (
          <div className="form-group">
            <label className="form-label">Operator Signature (paste EIP-712 hex)</label>
            <textarea
              className="form-input form-textarea"
              placeholder="0x..."
              value={sigHex}
              onChange={e => setSigHex(e.target.value)}
              disabled={!account || busy}
            />
            <div className="form-hint">An Operator or Guardian must sign this withdrawal request.</div>
          </div>
        )}

        <button
          className="btn btn-primary btn-full"
          type="submit"
          disabled={!account || busy || !sigHex}
        >
          {busy ? <><span className="spinner" /> Submitting…</> : '⬆ Submit Withdrawal'}
        </button>
      </form>
    </div>
  )
}

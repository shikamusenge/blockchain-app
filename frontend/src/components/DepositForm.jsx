import { useState } from 'react'
import { deposit } from '../utils/contract.js'

export default function DepositForm({ signer, account, onSuccess, onError }) {
  const [amount, setAmount] = useState('')
  const [busy,   setBusy]   = useState(false)
  const [tx,     setTx]     = useState(null)
  const [err,    setErr]     = useState(null)

  async function handleDeposit(e) {
    e.preventDefault()
    setErr(null); setTx(null)
    if (!signer)  { setErr('Wallet not connected'); return }
    if (!amount || parseFloat(amount) <= 0) { setErr('Enter a valid ETH amount'); return }

    setBusy(true)
    try {
      const receipt = await deposit(signer, amount)
      setTx(receipt.hash)
      setAmount('')
      onSuccess?.()
    } catch (e) {
      const msg = e?.info?.error?.message ?? e?.shortMessage ?? e.message
      setErr(msg)
      onError?.(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="card-title">⬇ Deposit ETH</div>

      {!account && <div className="alert alert-info">Connect wallet to deposit.</div>}

      {tx && (
        <div className="alert alert-success">
          Deposit confirmed! Tx: <code style={{ wordBreak: 'break-all' }}>{tx}</code>
        </div>
      )}
      {err && <div className="alert alert-error">{err}</div>}

      <form onSubmit={handleDeposit}>
        <div className="form-group">
          <label className="form-label">Amount (ETH)</label>
          <input
            className="form-input"
            type="number"
            step="0.0001"
            min="0.0001"
            placeholder="0.0"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            disabled={!account || busy}
          />
          <div className="form-hint">Min: 0.0001 ETH. Funds credited to your vault balance.</div>
        </div>

        <button
          className="btn btn-success btn-full"
          type="submit"
          disabled={!account || busy}
        >
          {busy ? <><span className="spinner" /> Depositing…</> : '⬇ Deposit'}
        </button>
      </form>
    </div>
  )
}

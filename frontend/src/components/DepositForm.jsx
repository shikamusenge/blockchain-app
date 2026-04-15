import { useState, useEffect } from 'react'
import { deposit, acceptTerms, checkTermsAccepted } from '../utils/contract.js'

export default function DepositForm({ signer, account, onSuccess, onError }) {
  const [amount,        setAmount]        = useState('')
  const [busy,          setBusy]          = useState(false)
  const [tx,            setTx]            = useState(null)
  const [err,           setErr]           = useState(null)
  const [termsAccepted, setTermsAccepted] = useState(null) // null = loading
  const [termsChecked,  setTermsChecked]  = useState(false) // checkbox in modal

  // Check on-chain acceptance whenever the connected account changes
  useEffect(() => {
    if (!account) { setTermsAccepted(null); return }
    setTermsAccepted(null)
    checkTermsAccepted(account)
      .then(accepted => setTermsAccepted(accepted))
      .catch(() => setTermsAccepted(false))
  }, [account])

  async function handleAcceptTerms() {
    if (!signer) return
    setErr(null)
    setBusy(true)
    try {
      await acceptTerms(signer)
      setTermsAccepted(true)
    } catch (e) {
      const msg = e?.info?.error?.message ?? e?.shortMessage ?? e.message
      setErr(msg)
      onError?.(msg)
    } finally {
      setBusy(false)
    }
  }

  async function handleDeposit(e) {
    e.preventDefault()
    setErr(null); setTx(null)
    if (!signer)         { setErr('Wallet not connected'); return }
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

      {/* ── Terms gate ── */}
      {account && termsAccepted === false && (
        <div className="alert alert-info" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <strong>Accept Terms &amp; Conditions</strong>
          <p style={{ margin: 0, fontSize: '0.875rem' }}>
            You must accept the{' '}
            <a href="https://globalvult.io/terms/v1.0" target="_blank" rel="noreferrer">
              GlobalVult Terms &amp; Conditions v1.0
            </a>{' '}
            before depositing. This acceptance is recorded on-chain.
          </p>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={termsChecked}
              onChange={e => setTermsChecked(e.target.checked)}
              disabled={busy}
            />
            I have read and agree to the Terms &amp; Conditions
          </label>
          <button
            className="btn btn-success"
            onClick={handleAcceptTerms}
            disabled={!termsChecked || busy}
          >
            {busy ? <><span className="spinner" /> Confirming…</> : 'Accept on-chain'}
          </button>
        </div>
      )}

      {account && termsAccepted === null && (
        <div className="alert alert-info">Checking terms status…</div>
      )}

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
            disabled={!account || busy || !termsAccepted}
          />
          <div className="form-hint">Min: 0.0001 ETH. Funds credited to your vault balance.</div>
        </div>

        <button
          className="btn btn-success btn-full"
          type="submit"
          disabled={!account || busy || !termsAccepted}
        >
          {busy ? <><span className="spinner" /> Depositing…</> : '⬇ Deposit'}
        </button>
      </form>
    </div>
  )
}

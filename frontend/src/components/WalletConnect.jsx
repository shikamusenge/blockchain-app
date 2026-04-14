import { useState } from 'react'
import { connectWallet } from '../utils/contract.js'

export default function WalletConnect({ signer, account, onConnect, onDisconnect }) {
  const [busy, setBusy] = useState(false)
  const [err,  setErr]  = useState(null)

  async function handleConnect() {
    setErr(null)
    setBusy(true)
    try {
      const s = await connectWallet()
      await onConnect(s)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (account) {
    const short = `${account.slice(0, 6)}…${account.slice(-4)}`
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {err && <span style={{ fontSize: '.78rem', color: 'var(--red)' }}>{err}</span>}
        <div className="wallet-btn-connected">
          <span className="wallet-dot" />
          {short}
        </div>
        <button className="btn btn-ghost" style={{ padding: '.35rem .85rem', fontSize: '.8rem' }} onClick={onDisconnect}>
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '.75rem' }}>
      {err && <span style={{ fontSize: '.78rem', color: 'var(--red)', maxWidth: 260 }}>{err}</span>}
      <button className="btn btn-primary" onClick={handleConnect} disabled={busy}>
        {busy ? <><span className="spinner" /> Connecting…</> : '🦊 Connect Wallet'}
      </button>
    </div>
  )
}

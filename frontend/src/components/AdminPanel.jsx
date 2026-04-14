import { useState } from 'react'
import { ethers } from 'ethers'
import { pause, unpause, emergencyWithdraw } from '../utils/contract.js'

export default function AdminPanel({ signer, stats, onSuccess }) {
  const [emergencyTo, setEmergencyTo] = useState('')
  const [busy,        setBusy]        = useState(null)   // 'pause'|'unpause'|'emergency'
  const [tx,          setTx]          = useState(null)
  const [err,         setErr]         = useState(null)

  if (!stats?.isGuardian && !stats?.isAdmin) return null

  async function run(action) {
    setErr(null); setTx(null); setBusy(action)
    try {
      let receipt
      if (action === 'pause')    receipt = await pause(signer)
      if (action === 'unpause')  receipt = await unpause(signer)
      if (action === 'emergency') {
        if (!ethers.isAddress(emergencyTo)) { setErr('Invalid address'); setBusy(null); return }
        receipt = await emergencyWithdraw(signer, emergencyTo)
        setEmergencyTo('')
      }
      setTx(receipt.hash)
      onSuccess?.()
    } catch (e) {
      setErr(e?.info?.error?.message ?? e?.shortMessage ?? e.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="card card-danger">
      <div className="card-title">🛡 Admin / Guardian Panel</div>

      <div className="role-badges">
        {stats.isAdmin    && <span className="badge badge-red">ADMIN</span>}
        {stats.isGuardian && <span className="badge badge-amber">GUARDIAN</span>}
        {stats.isOperator && <span className="badge badge-blue">OPERATOR</span>}
      </div>

      {tx && (
        <div className="alert alert-success" style={{ marginTop: '12px' }}>
          Tx confirmed: <code style={{ wordBreak: 'break-all', fontSize: '0.75rem' }}>{tx}</code>
        </div>
      )}
      {err && <div className="alert alert-error" style={{ marginTop: '12px' }}>{err}</div>}

      {/* Pause / Unpause */}
      <div className="admin-section">
        <div className="admin-section-title">Circuit Breaker</div>
        <div className="admin-row">
          <div className="stat-label">Current state</div>
          <span className={`badge ${stats.isPaused ? 'badge-red' : 'badge-green'}`}>
            {stats.isPaused ? 'PAUSED' : 'ACTIVE'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
          {stats.isGuardian && !stats.isPaused && (
            <button
              className="btn btn-danger"
              disabled={busy === 'pause'}
              onClick={() => run('pause')}
            >
              {busy === 'pause' ? <><span className="spinner" /> Pausing…</> : '⏸ Pause Vault'}
            </button>
          )}
          {stats.isAdmin && stats.isPaused && (
            <button
              className="btn btn-success"
              disabled={busy === 'unpause'}
              onClick={() => run('unpause')}
            >
              {busy === 'unpause' ? <><span className="spinner" /> Unpausing…</> : '▶ Unpause Vault'}
            </button>
          )}
          {!stats.isGuardian && !stats.isAdmin && (
            <div className="alert alert-info" style={{ margin: 0, width: '100%' }}>
              You do not have pause or unpause privileges.
            </div>
          )}
        </div>
      </div>

      {/* Emergency Withdraw */}
      {stats.isGuardian && stats.isPaused && (
        <div className="admin-section">
          <div className="admin-section-title">⚠ Emergency Withdrawal</div>
          <div className="form-hint" style={{ marginBottom: '8px' }}>
            Only available while vault is paused. Drains entire vault balance to recipient.
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              className="form-input"
              style={{ flex: 1 }}
              type="text"
              placeholder="Recipient address (0x…)"
              value={emergencyTo}
              onChange={e => setEmergencyTo(e.target.value)}
              disabled={busy === 'emergency'}
            />
            <button
              className="btn btn-danger"
              disabled={busy === 'emergency' || !emergencyTo}
              onClick={() => run('emergency')}
            >
              {busy === 'emergency' ? <><span className="spinner" /> Draining…</> : 'Drain'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

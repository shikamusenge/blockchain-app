export default function VaultStats({ stats, account, loading, onRefresh }) {
  if (!account) {
    return (
      <div className="card">
        <div className="card-title">📊 Vault Stats</div>
        <div className="alert alert-info">Connect your wallet to view vault statistics.</div>
      </div>
    )
  }

  return (
    <div className="card">
      <div className="card-title" style={{ justifyContent: 'space-between' }}>
        <span>📊 Vault Stats</span>
        <button
          className="btn btn-ghost"
          style={{ padding: '.25rem .7rem', fontSize: '.75rem' }}
          onClick={onRefresh}
          disabled={loading}
        >
          {loading ? <span className="spinner" /> : '↺ Refresh'}
        </button>
      </div>

      {loading && !stats ? (
        <div style={{ color: 'var(--text-3)', fontSize: '.85rem' }}>Loading…</div>
      ) : stats ? (
        <>
          <div className="stat-grid">
            <div className="stat">
              <div className="stat-label">My Balance</div>
              <div className="stat-value blue">{parseFloat(stats.balance).toFixed(4)} ETH</div>
            </div>
            <div className="stat">
              <div className="stat-label">Rate Limit Left</div>
              <div className="stat-value">{parseFloat(stats.remaining).toFixed(2)} ETH</div>
            </div>
            <div className="stat">
              <div className="stat-label">My Nonce</div>
              <div className="stat-value">{stats.nonce}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Vault Status</div>
              <div className={`stat-value ${stats.isPaused ? 'red' : 'green'}`}>
                {stats.isPaused ? '⏸ Paused' : '▶ Active'}
              </div>
            </div>
          </div>

          <div className="role-badges">
            {stats.isAdmin    && <span className="badge badge-amber">Admin</span>}
            {stats.isOperator && <span className="badge badge-blue">Operator</span>}
            {stats.isGuardian && <span className="badge badge-green">Guardian</span>}
            {!stats.isAdmin && !stats.isOperator && !stats.isGuardian && (
              <span className="badge badge-gray">No privileged role</span>
            )}
          </div>

          <div style={{ marginTop: '1rem', fontSize: '.75rem', color: 'var(--text-3)', wordBreak: 'break-all' }}>
            Account: {account}
          </div>
        </>
      ) : null}
    </div>
  )
}

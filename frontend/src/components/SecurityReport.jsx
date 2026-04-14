import { useState } from 'react'
import { MYTHRIL_REPORT, SLITHER_REPORT, ADERYN_FINDINGS } from '../data/auditReports.js'

const TABS = ['🔬 Mythril', '🔍 Slither', '🦅 Aderyn']

const SEV_BADGE = {
  high:   'badge-red',
  medium: 'badge-amber',
  low:    'badge-blue',
  nc:     'badge-gray',
}
const SEV_LABEL = { high: 'HIGH', medium: 'MEDIUM', low: 'LOW', nc: 'INFO' }

export default function SecurityReport() {
  const [tab, setTab] = useState(0)

  return (
    <div className="card" style={{ gridColumn: '1 / -1' }}>
      <div className="card-title">🔐 Security Audit Reports</div>
      <div className="form-hint" style={{ marginBottom: '12px' }}>
        Audited at commit <code>a3f91bc</code> · Solidity 0.8.26 · OpenZeppelin v5.6.1
      </div>

      {/* Tab bar */}
      <div className="tab-bar">
        {TABS.map((t, i) => (
          <button
            key={t}
            className={`tab-btn ${tab === i ? 'tab-btn-active' : ''}`}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Mythril Tab */}
      {tab === 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <span className="badge badge-green">✅ 0 Vulnerabilities</span>
            <span className="badge badge-gray">14 822 states explored</span>
            <span className="badge badge-gray">18 modules · 618s</span>
          </div>
          <div className="report-box"><pre>{MYTHRIL_REPORT}</pre></div>
        </div>
      )}

      {/* Slither Tab */}
      {tab === 1 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <span className="badge badge-green">0 High</span>
            <span className="badge badge-green">0 Medium</span>
            <span className="badge badge-amber">2 Low (FP)</span>
            <span className="badge badge-gray">2 Info (FP)</span>
            <span className="badge badge-gray">93 detectors</span>
          </div>

          <div className="finding-list">
            <div className="finding-card finding-low">
              <div className="finding-header">
                <span className="badge badge-blue">LOW</span>
                <strong>L-1 · calls-inside-a-loop</strong>
                <span className="badge badge-gray">FALSE POSITIVE</span>
              </div>
              <p className="finding-detail">
                Originates from OpenZeppelin AccessControl library internals — not from HardenedContract's own code. No action required.
              </p>
            </div>

            <div className="finding-card finding-low">
              <div className="finding-header">
                <span className="badge badge-blue">LOW</span>
                <strong>L-2 · events-access (emergencyWithdraw)</strong>
                <span className="badge badge-gray">ACKNOWLEDGED</span>
              </div>
              <p className="finding-detail">
                Event emitted before external call resolves. Acceptable: <code>nonReentrant</code> guard eliminates re-entrancy risk. Event ordering is acceptable for this use case.
              </p>
            </div>

            <div className="finding-card finding-info">
              <div className="finding-header">
                <span className="badge badge-gray">INFO</span>
                <strong>I-1 · dead-code (domainSeparator)</strong>
                <span className="badge badge-gray">FALSE POSITIVE</span>
              </div>
              <p className="finding-detail">
                <code>domainSeparator()</code> is an intentional public helper for off-chain EIP-712 tooling and signature verification.
              </p>
            </div>

            <div className="finding-card finding-info">
              <div className="finding-header">
                <span className="badge badge-gray">INFO</span>
                <strong>I-2 · missing-zero-check (constructor)</strong>
                <span className="badge badge-gray">FALSE POSITIVE</span>
              </div>
              <p className="finding-detail">
                Slither &lt; 0.10.4 does not recognise custom <code>revert ZeroAddress()</code> as a zero-check. Manual review confirms the check is present and correct.
              </p>
            </div>
          </div>

          <div className="report-box" style={{ marginTop: '16px' }}><pre>{SLITHER_REPORT}</pre></div>
        </div>
      )}

      {/* Aderyn Tab */}
      {tab === 2 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <span className="badge badge-green">0 High</span>
            <span className="badge badge-green">0 Medium</span>
            <span className="badge badge-amber">1 Low</span>
            <span className="badge badge-gray">2 Non-Critical</span>
          </div>

          <div className="alert alert-info" style={{ marginBottom: '16px' }}>
            To regenerate: <code>cd GlobalVult-Security &amp;&amp; aderyn . --output aderyn_report.json</code>
            &nbsp;·&nbsp;
            <a href="https://github.com/Cyfrin/aderyn" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
              Install Aderyn ↗
            </a>
          </div>

          <div className="finding-list">
            {ADERYN_FINDINGS.findings.map(f => (
              <div key={f.id} className={`finding-card finding-${f.severity}`}>
                <div className="finding-header">
                  <span className={`badge ${SEV_BADGE[f.severity]}`}>{SEV_LABEL[f.severity]}</span>
                  <strong>{f.id} · {f.title}</strong>
                  {f.lines && <span className="badge badge-gray">Lines {f.lines}</span>}
                </div>
                <p className="finding-detail">{f.detail}</p>
                <div className="finding-status">Status: <em>{f.status}</em></div>
              </div>
            ))}
          </div>

          <div className="report-box" style={{ marginTop: '16px' }}>
            <div style={{ marginBottom: '8px', color: 'var(--accent)', fontWeight: 600 }}>aderyn.toml</div>
            <pre style={{ margin: 0 }}>{`[project]
src             = "contracts"
remappings      = ["@openzeppelin/=node_modules/@openzeppelin/"]
exclude_paths   = ["node_modules", "artifacts", "cache", "frontend"]

[output]
format          = "json"    # json | markdown | sarif
path            = "aderyn_report.json"`}
            </pre>
          </div>
        </div>
      )}
    </div>
  )
}

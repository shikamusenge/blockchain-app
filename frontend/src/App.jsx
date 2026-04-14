import { useState, useEffect, useCallback } from 'react'
import WalletConnect from './components/WalletConnect.jsx'
import VaultStats    from './components/VaultStats.jsx'
import DepositForm   from './components/DepositForm.jsx'
import WithdrawForm  from './components/WithdrawForm.jsx'
import AdminPanel    from './components/AdminPanel.jsx'
import SecurityReport from './components/SecurityReport.jsx'
import { EXPECTED_CHAIN_ID, fetchVaultStats, CONTRACT_ADDRESS } from './utils/contract.js'
import { ethers } from 'ethers'

export default function App() {
  const [signer,  setSigner]  = useState(null)
  const [account, setAccount] = useState(null)
  const [chainId, setChainId] = useState(null)
  const [stats,   setStats]   = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)

  const wrongNetwork = chainId !== null && chainId !== EXPECTED_CHAIN_ID

  const refreshStats = useCallback(async (addr) => {
    if (!addr || !CONTRACT_ADDRESS || CONTRACT_ADDRESS === ethers.ZeroAddress) return
    try {
      setLoading(true)
      const data = await fetchVaultStats(addr)
      setStats(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleConnect = useCallback(async (newSigner) => {
    setSigner(newSigner)
    const addr    = await newSigner.getAddress()
    const network = await newSigner.provider.getNetwork()
    setAccount(addr)
    setChainId(network.chainId)
    await refreshStats(addr)
  }, [refreshStats])

  const handleDisconnect = useCallback(() => {
    setSigner(null)
    setAccount(null)
    setChainId(null)
    setStats(null)
  }, [])

  // Listen for MetaMask account/chain changes
  useEffect(() => {
    if (!window.ethereum) return
    const onAccountsChanged = (accounts) => {
      if (!accounts.length) handleDisconnect()
    }
    const onChainChanged = () => window.location.reload()
    window.ethereum.on('accountsChanged', onAccountsChanged)
    window.ethereum.on('chainChanged',    onChainChanged)
    return () => {
      window.ethereum.removeListener('accountsChanged', onAccountsChanged)
      window.ethereum.removeListener('chainChanged',    onChainChanged)
    }
  }, [handleDisconnect])

  const handleTxSuccess = useCallback(() => refreshStats(account), [account, refreshStats])

  const noContract = !CONTRACT_ADDRESS || CONTRACT_ADDRESS === ethers.ZeroAddress

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-brand">
          <span className="logo">🔐</span>
          <h1>Global<span>Vult</span> Security</h1>
        </div>
        <WalletConnect
          signer={signer}
          account={account}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
        />
      </header>

      {/* ── Network warning ── */}
      {wrongNetwork && (
        <div className="network-bar">
          ⚠ Wrong network detected. Expected chain ID {EXPECTED_CHAIN_ID.toString()} — please switch in MetaMask.
        </div>
      )}

      {/* ── No contract banner ── */}
      {noContract && (
        <div className="network-bar" style={{ borderColor: 'var(--accent)', color: 'var(--accent-h)', background: 'rgba(59,130,246,.08)' }}>
          ℹ Contract address not configured. Copy <code>.env.example</code> → <code>.env</code> and set <code>VITE_CONTRACT_ADDRESS</code>, then restart the dev server.
        </div>
      )}

      <main className="main">
        {error && <div className="alert alert-error">{error}</div>}

        <div className="grid-2">
          {/* Left column */}
          <div>
            <VaultStats
              stats={stats}
              account={account}
              loading={loading}
              onRefresh={() => refreshStats(account)}
            />
            {account && stats && (
              <div style={{ marginTop: '1.5rem' }}>
                <AdminPanel
                  signer={signer}
                  stats={stats}
                  onSuccess={handleTxSuccess}
                  onError={setError}
                />
              </div>
            )}
          </div>

          {/* Right column */}
          <div>
            <DepositForm
              signer={signer}
              account={account}
              onSuccess={handleTxSuccess}
              onError={setError}
            />
            <div style={{ marginTop: '1.5rem' }}>
              <WithdrawForm
                signer={signer}
                account={account}
                stats={stats}
                onSuccess={handleTxSuccess}
                onError={setError}
              />
            </div>
          </div>
        </div>

        {/* ── Security Reports (full width) ── */}
        <SecurityReport />
      </main>
    </div>
  )
}

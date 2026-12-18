import { useState } from "react";
import { api } from "../api";
import { CONTRACT_ADDRESS, EXPLORER_URL, connectWallet, hasMetaMask } from "../blockchain";
import Icon from "../components/Icon";
import { formatDate, formatMoney, shortAddress } from "../utils";

export default function Profile({ ctx }) {
  const { user, setUser, exchangeRequests, notify, handleError } = ctx;
  const [balance, setBalance] = useState(null);
  const [connecting, setConnecting] = useState(false);

  const recorded = exchangeRequests.filter((r) => r.tx_hash).length;

  async function connect() {
    setConnecting(true);
    try {
      const wallet = await connectWallet();
      const data = await api("/api/auth/wallet", {
        method: "PATCH",
        body: { wallet_address: wallet.address },
      });
      setUser(data.user);
      setBalance(wallet.balance);
      notify("Wallet connected.");
    } catch (error) {
      if (error.code === 4001 || error.code === "ACTION_REJECTED") {
        notify("The connection was cancelled in MetaMask.", "error");
      } else {
        handleError({ message: error.shortMessage || error.message, status: error.status });
      }
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect() {
    try {
      const data = await api("/api/auth/wallet", { method: "PATCH", body: { wallet_address: null } });
      setUser(data.user);
      setBalance(null);
      notify("Wallet removed from your profile.");
    } catch (error) {
      handleError(error);
    }
  }

  return (
    <section className="page">
      <div className="two-column">
        <div className="content-card">
          <div className="profile-head">
            <div className="user-avatar large">{user.name.charAt(0).toUpperCase()}</div>
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <dl className="details">
            <div>
              <dt>Role</dt>
              <dd>{user.role === "manager" ? "Manager" : "Employee"}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{user.created_at ? formatDate(user.created_at.slice(0, 10), { month: "long", day: "numeric", year: "numeric" }) : "—"}</dd>
            </div>
            <div>
              <dt>Hourly rate</dt>
              <dd>{formatMoney(user.hourly_rate ?? 6)}</dd>
            </div>
            <div>
              <dt>Exchanges on blockchain</dt>
              <dd>{recorded}</dd>
            </div>
          </dl>
        </div>

        <div className="content-card">
          <div className="card-header">
            <h2>Blockchain wallet</h2>
            <span className="chain-pill">
              <Icon name="chain" size={14} /> Polygon Amoy
            </span>
          </div>

          {user.wallet_address ? (
            <>
              <div className="wallet-box">
                <Icon name="wallet" size={22} />
                <div>
                  <strong>{shortAddress(user.wallet_address)}</strong>
                  <a href={`${EXPLORER_URL}/address/${user.wallet_address}`} target="_blank" rel="noreferrer">
                    View on Polygonscan ↗
                  </a>
                </div>
                {balance !== null && <span className="wallet-balance">{balance.toFixed(4)} POL</span>}
              </div>
              <div className="shift-actions">
                <button className="btn btn-ghost" onClick={connect} disabled={connecting}>
                  Refresh
                </button>
                <button className="btn btn-danger-outline" onClick={disconnect}>
                  Remove wallet
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Connect MetaMask to sign blockchain transactions. Managers need a wallet with a little test POL to approve shift exchanges.
              </p>
              <button className="btn btn-primary" onClick={connect} disabled={connecting}>
                {connecting ? "Connecting…" : hasMetaMask() ? "Connect MetaMask" : "Connect MetaMask (not installed)"}
              </button>
            </>
          )}

          <div className="contract-info">
            <span>ShiftLog contract</span>
            <a href={`${EXPLORER_URL}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
              {shortAddress(CONTRACT_ADDRESS)} ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

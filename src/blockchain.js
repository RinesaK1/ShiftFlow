import { BrowserProvider, Contract, id } from "ethers";

// Vendos ketu adresen qe more nga Remix (Hapi 3)
const CONTRACT_ADDRESS = "0xVENDOS_KETU_ADRESEN_NGA_REMIX";

const ABI = [
  "function recordExchange(uint256 shiftId, bytes32 fromUser, bytes32 toUser)",
];

const SEPOLIA_CHAIN_ID = "0xaa36a7"; // 11155111

export async function recordExchangeOnChain(shiftId, fromUser, toUser) {
  if (!window.ethereum) {
    throw new Error("MetaMask nuk eshte i instaluar");
  }

  // Sigurohu qe MetaMask eshte ne rrjetin Sepolia
  await window.ethereum.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: SEPOLIA_CHAIN_ID }],
  });

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const contract = new Contract(CONTRACT_ADDRESS, ABI, signer);

  // Ruajme hash-in e emrave, jo emrat/email-et, sepse blockchain-i eshte publik
  const tx = await contract.recordExchange(
    shiftId,
    id(String(fromUser)),
    id(String(toUser))
  );
  await tx.wait();
  return tx.hash;
}
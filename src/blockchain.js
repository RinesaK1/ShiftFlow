import { BrowserProvider, Contract, id } from "ethers";

// Adresa e kontrates ShiftLog ne Polygon Amoy (nga Remix)
const CONTRACT_ADDRESS = "0xE4A69160b96cE90271f160FbFd2df881af1eaA93";

// ABI e kontrates ShiftLog
const ABI = [
  "function recordExchange(uint256 shiftId, bytes32 fromUser, bytes32 toUser)",
];

// Polygon Amoy testnet (chain id 80002)
const AMOY_CHAIN_ID = "0x13882";

export async function recordExchangeOnChain(shiftId, fromUser, toUser) {
  if (!window.ethereum) {
    throw new Error("MetaMask nuk eshte i instaluar");
  }

  // Kalo MetaMask ne Polygon Amoy
  await window.ethereum.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: AMOY_CHAIN_ID }],
  });

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const contract = new Contract(CONTRACT_ADDRESS, ABI, signer);

  // Id e MongoDB eshte tekst hex - e kthejme ne numer
  const numericId =
    typeof shiftId === "string" ? BigInt("0x" + shiftId) : shiftId;

  const tx = await contract.recordExchange(
    numericId,
    id(String(fromUser)),
    id(String(toUser))
  );
  await tx.wait();
  return tx.hash;
}
// ethers ngarkohet vetem kur duhet (e ben faqen me te shpejte)
const loadEthers = () => import("ethers");

// Adresa e kontrates ShiftLog ne Polygon Amoy (nga Remix)
export const CONTRACT_ADDRESS = "0xE4A69160b96cE90271f160FbFd2df881af1eaA93";
export const EXPLORER_URL = "https://amoy.polygonscan.com";

// ABI e kontrates ShiftLog
const ABI = [
  "function recordExchange(uint256 shiftId, bytes32 fromUser, bytes32 toUser)",
];

// Polygon Amoy testnet (chain id 80002)
const AMOY_CHAIN_ID = "0x13882";

// Te dhenat e rrjetit qe i shtohen MetaMask-ut nese nuk e ka Amoy
const AMOY_NETWORK = {
  chainId: AMOY_CHAIN_ID,
  chainName: "Polygon Amoy Testnet",
  nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
  rpcUrls: ["https://rpc-amoy.polygon.technology"],
  blockExplorerUrls: [EXPLORER_URL],
};

export function hasMetaMask() {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

// Lidh MetaMask, kalon ne Polygon Amoy dhe kthen signer-in
async function getAmoySigner() {
  if (!hasMetaMask()) {
    throw new Error("MetaMask is not installed. Install it from metamask.io and try again.");
  }

  // Kalo MetaMask ne Polygon Amoy (nese rrjeti mungon, shtohet automatikisht)
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: AMOY_CHAIN_ID }],
    });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [AMOY_NETWORK],
    });
  }

  const { BrowserProvider } = await loadEthers();
  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  return provider.getSigner();
}

// Per profilin: adresa dhe balanca POL ne Amoy
export async function connectWallet() {
  const signer = await getAmoySigner();
  const { formatEther } = await loadEthers();
  const address = await signer.getAddress();
  const balance = await signer.provider.getBalance(address);
  return { address, balance: Number(formatEther(balance)) };
}

export async function recordExchangeOnChain(shiftId, fromUser, toUser) {
  const signer = await getAmoySigner();
  const { Contract, id } = await loadEthers();
  const contract = new Contract(CONTRACT_ADDRESS, ABI, signer);

  // Id e MongoDB eshte tekst hex - e kthejme ne numer
  const numericId =
    typeof shiftId === "string" ? BigInt("0x" + shiftId) : shiftId;

  // Emrat ruhen si hash (bytes32), jo si tekst i lexueshem
  const tx = await contract.recordExchange(
    numericId,
    id(String(fromUser)),
    id(String(toUser))
  );
  await tx.wait();
  return tx.hash;
}

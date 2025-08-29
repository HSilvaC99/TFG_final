// frontend/src/utils/ethPricing.ts
import { BrowserProvider, Contract, formatEther } from "ethers";
import PRICE_FEED_ABI from "@/contract/priceFeedAbi.json";
import PRICE_FEED_ADDRESS from "@/contract/priceFeedAddress";


export async function getEurPerEth(
  provider?: BrowserProvider
): Promise<{ rate: bigint; decimals: number }> {
  if (!provider) {
    if (typeof window === "undefined" || !(window as any).ethereum) {
      throw new Error("MetaMask no disponible");
    }
    provider = new BrowserProvider((window as any).ethereum);
  }
  const feed = new Contract(PRICE_FEED_ADDRESS, PRICE_FEED_ABI, await provider.getSigner());
  const [decimals, latest] = await Promise.all([feed.decimals(), feed.latestAnswer()]);
  // latest es int256 → en ethers v6 llega como bigint
  if (latest <= 0n) throw new Error("Tipo de cambio inválido en el oráculo");
  return { rate: latest as bigint, decimals: Number(decimals) };
}

export function euroCentsToWei(
  cents: number,
  rate: bigint,
  decimals: number
): bigint {
  if (cents < 0) throw new Error("Importe negativo");
  const pow = 16n + BigInt(decimals);
  const numerator = BigInt(cents) * 10n ** pow;
  return (numerator + rate - 1n) / rate;
}

export function formatWeiToEth(wei: bigint): string {
  return formatEther(wei);
}

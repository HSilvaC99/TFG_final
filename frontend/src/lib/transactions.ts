import { ethers } from "ethers";

export async function listTxHistory(
  provider: ethers.Provider,
  address: string,
  fromBlock = 0
) {
  const history: ethers.TransactionResponse[] = [];

  const latest = await provider.getBlockNumber();
  for (let n = fromBlock; n <= latest; n++) {
    const block = await provider.getBlock(n, true);
    if (!block) continue;

    const txs = (block as any).prefetchedTransactions || [];

    for (const tx of txs) {
      if (
        tx.from.toLowerCase() === address.toLowerCase() ||
        (tx.to && tx.to.toLowerCase() === address.toLowerCase())
      ) {
        history.push(tx);
      }
    }
  }
  return history;
}

import { ethers } from "hardhat";

async function main() {
  // 1 ETH = 3000 EUR, con 8 decimales (3000 * 1e8)
  const initialRate = 3000n * 10n ** 8n;

  const Factory = await ethers.getContractFactory("MockPriceFeed");
  const feed = await Factory.deploy(initialRate);
  await feed.waitForDeployment();

  const address = await feed.getAddress();
  console.log("MockPriceFeed deployed at:", address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

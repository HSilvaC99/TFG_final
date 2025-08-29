import { ethers } from "hardhat"

async function main() {
  const Factory = await ethers.getContractFactory("EscrowFactory")
  const factory = await Factory.deploy()

  await factory.waitForDeployment()

  console.log(await factory.getAddress())
}

main().catch((error) => {
  console.error("❌ Error al desplegar:", error)
  process.exitCode = 1
})

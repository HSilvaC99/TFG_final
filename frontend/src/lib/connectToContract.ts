import { ethers, LogDescription } from "ethers"
import FACTORY_ABI from "@/contract/factoryAbi.json"
import FACTORY_ADDRESS from "@/contract/factoryAddress"

export default async function connectToContract(
  ethereum: any,
  payee: string,
  agent: string,
  amount: number
): Promise<string> {
  if (!ethereum) {
    throw new Error("Metamask not installed")
  }

  await ethereum.request({ method: "eth_requestAccounts" })

  const provider = new ethers.BrowserProvider(ethereum)
  const signer = await provider.getSigner()

  const factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, signer)

  console.log("🧾 Creando contrato con payer:", await signer.getAddress())

  const tx = await factory.createEscrow(payee, agent, {
    value: ethers.parseEther(amount.toString())
  })

  const receipt = await tx.wait()

  const parsedLogs = receipt.logs
    .map((log: unknown) => {
      try {
        return factory.interface.parseLog(log as ethers.Log)
      } catch {
        return null
      }
    })
    .filter((log: LogDescription): log is LogDescription => log !== null)

  const event = parsedLogs.find((log: LogDescription) => log.name === "EscrowCreated")

  if (!event) {
    throw new Error("EscrowCreated event not found in transaction receipt")
  }

  const escrowAddress: string = event.args.escrowAddress
  return escrowAddress
}

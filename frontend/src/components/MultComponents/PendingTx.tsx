import { useEffect, useState } from 'preact/hooks'
import { ethers } from 'ethers'
import FACTORY_ABI from '@/contract/factoryAbi.json'
import FACTORY_ADDRESS from '@/contract/factoryAddress'
import CONTRACT_ABI from '@/contract/abi.json'

const stateMap = {
  0: 'Awaiting Release',
  1: 'Complete',
  2: 'Refunded'
} as const

type EscrowState = keyof typeof stateMap

function shortenAddress(address: string): string {
  return address.slice(0, 6) + '...' + address.slice(-4)
}

export default function PendingTransactions() {
  const [contracts, setContracts] = useState<Array<{
    address: string
    payer: string
    payee: string
    agent: string
    amount: string
    balance: string
    state: number
    timestamp?: number
  }>>([])

  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchContracts()
  }, [])

  async function fetchContracts() {
    try {
      const provider = new ethers.BrowserProvider(window.ethereum)
      await provider.send('eth_requestAccounts', [])
      const signer = await provider.getSigner()
      const userAddress = await signer.getAddress()
      setAddress(userAddress)

      const factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, provider)

      const events = await factory.queryFilter(factory.filters.EscrowCreated(null, userAddress))

      const contractDetails = await Promise.all(events.map(async (event: any) => {
        const escrowAddr = event.args[0]

        const escrow = new ethers.Contract(escrowAddr, CONTRACT_ABI, provider)

        const [payer, payee, agent, amount, balance, state, block] = await Promise.all([
          escrow.payer(),
          escrow.payee(),
          escrow.escrowAgent(),
          escrow.amount(),
          escrow.getBalance(),
          escrow.currentState(),
          provider.getBlock(event.blockNumber)
        ])

        console.log("🧪 Contrato", escrowAddr, {
          payer,
          payee,
          agent,
          amount: ethers.formatEther(amount),
          state: Number(state),
          balance: ethers.formatEther(balance)
        })

        return {
          address: escrowAddr,
          payer,
          payee,
          agent,
          amount: ethers.formatEther(amount),
          balance: ethers.formatEther(balance),
          state: Number(state),
          timestamp: block?.timestamp
        }
      }))

      const filtered = contractDetails.filter(c => c.state === 0 && Number(c.balance) > 0)
      const reversed = filtered.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      setContracts(reversed)
    } catch (err) {
      console.error('Error cargando contratos:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <p class="text-black dark:text-white mt-4">Cargando contratos...</p>
  }

  if (!contracts.length) {
    return <p class="text-red-500 mt-4">No hay contratos pendientes</p>
  }
  return (
    <div class="flex flex-wrap justify-center gap-6 px-4 sm:px-6 md:px-8">
      {contracts.map((data) => {
        const createdAt = data.timestamp ? new Date(data.timestamp * 1000).toLocaleString() : 'Desconocido'
        return (
          <div
            key={data.address}
            class="bg-dark dark:bg-light w-[300px] sm:w-[320px] md:w-[340px] lg:w-[360px] p-5 rounded-2xl shadow-md text-light dark:text-dark border border-dark_hover dark:border-light_hover hover:light_hover dark:hover:dark_hover"
          >
            <div class="flex justify-between items-center mb-2 sm:flex-row">
              <h2 class="text-sm font-bold">Pago del {createdAt}</h2>
              
              <span class="text-xs bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 px-3 py-1 rounded-full">
                Pendiente
              </span>
            </div>
            <div class="text-xs space-y-1">
              <p><strong>Contrato:</strong> {shortenAddress(data.address)}</p>
              <p><strong>De:</strong> {shortenAddress(data.payer)}</p>
              <p><strong>A:</strong> {shortenAddress(data.payee)}</p>
              <p><strong>Agente:</strong> {shortenAddress(data.agent)}</p>
              <p><strong>Balance:</strong> {data.balance} ETH</p>
            </div>
            <p class="text-gray-600 dark:text-gray-400 text-xs italic pt-2">Fondos esperando liberación por el agente.</p>
          </div>
        )
      })}
    </div>
  )
}

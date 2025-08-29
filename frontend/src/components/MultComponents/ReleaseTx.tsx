import { useEffect, useState } from 'preact/hooks'
import { ethers } from 'ethers'
import FACTORY_ABI from '@/contract/factoryAbi.json'
import FACTORY_ADDRESS from '@/contract/factoryAddress'
import CONTRACT_ABI from '@/contract/abi.json'

const stateMap: Record<number, string> = {
  0: 'Awaiting Release',
  1: 'Complete',
  2: 'Refunded'
}

export default function ReleaseTransactions() {
  const [contracts, setContracts] = useState<Array<{
    address: string
    payer: string
    payee: string
    agent: string
    amount: string
    balance: string
    state: number
    timestamp: number
  }>>([])
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionTx, setActionTx] = useState<string>('')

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
      const events = await factory.queryFilter(factory.filters.EscrowCreated())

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

        return {
          address: escrowAddr,
          payer,
          payee,
          agent,
          amount: ethers.formatEther(amount),
          balance: ethers.formatEther(balance),
          state: Number(state),
          timestamp: block?.timestamp || 0
        }
      }))

      const filtered = contractDetails
        .filter(c => c.agent.toLowerCase() === userAddress.toLowerCase() && c.state === 0)
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))

      setContracts(filtered)
    } catch (err) {
      console.error('Error cargando contratos:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleAction(contractAddress: string, action: 'release' | 'refund') {
    try {
      const provider = new ethers.BrowserProvider(window.ethereum)
      const signer = await provider.getSigner()
      const escrow = new ethers.Contract(contractAddress, CONTRACT_ABI, signer)

      const tx = await (action === 'release' ? escrow.releaseFunds() : escrow.refund())
      setActionTx(tx.hash)
      await tx.wait()
      await fetchContracts()
    } catch (err) {
      console.error(`Error al ejecutar ${action}:`, err)
    }
  }

  if (loading) return <p class="text-white">Cargando contratos...</p>
  if (!contracts.length) return <p class="text-gray-500">No hay contratos pendientes donde seas agente</p>

  return (
  <div class="flex flex-wrap justify-center gap-6 px-4 sm:px-6 md:px-8">
    {contracts.map((c) => (
      <div
        key={c.address}
        class="bg-dark dark:bg-light w-[300px] sm:w-[320px] md:w-[340px] lg:w-[360px] p-5 rounded-2xl shadow-md text-light dark:text-dark border border-dark_hover dark:border-light_hover hover:light_hover dark:hover:dark_hover"
      >
        <div class="flex justify-between items-center mb-2 sm:flex-row">
          <h3 class="text-sm font-bold">Contrato</h3>
          <span class="text-xs bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 px-3 py-1 rounded-full">
            {stateMap[c.state]}
          </span>
        </div>

        <div class="text-xs space-y-1">
          <p><strong>Dirección:</strong> {c.address}</p>
          <p><strong>Payer:</strong> {c.payer}</p>
          <p><strong>Payee:</strong> {c.payee}</p>
          <p><strong>Balance:</strong> {c.balance} ETH</p>
        </div>

        <p class="text-gray-600 dark:text-gray-400 text-xs italic pt-2">
          {new Date(c.timestamp * 1000).toLocaleString()}
        </p>

        <div class="flex justify-between items-center mt-4">
          <button
            class="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
            onClick={() => handleAction(c.address, 'release')}
          >
            Liberar
          </button>
          <button
            class="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
            onClick={() => handleAction(c.address, 'refund')}
          >
            Reembolsar
          </button>
        </div>

        {actionTx === c.address && (
          <p class="text-green-500 text-sm mt-2">Transacción enviada</p>
        )}
      </div>
    ))}
  </div>
)
}
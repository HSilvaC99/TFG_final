import { useEffect, useState } from 'preact/hooks'
import { ethers } from 'ethers'
import FACTORY_ABI from '@/contract/factoryAbi.json'
import FACTORY_ADDRESS from '@/contract/factoryAddress'
import CONTRACT_ABI from '@/contract/abi.json'

const stateMap: Record<number, string> = {
  1: 'Complete',
  2: 'Refunded'
}

export default function CompletedTransactions() {
  const [contracts, setContracts] = useState<Array<{
    address: string
    payer: string
    payee: string
    agent: string
    amount: string
    state: number
    timestamp: number
    role: 'payer' | 'payee'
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
      const userAddressRaw = await signer.getAddress()
      const userAddress = userAddressRaw.trim().toLowerCase()
      setAddress(userAddress)

      const factory = new ethers.Contract(FACTORY_ADDRESS, FACTORY_ABI, provider)
      const events = await factory.queryFilter(factory.filters.EscrowCreated(null, null))
      console.log("📦 Eventos de creación:", events.length)

      const contractDetails = await Promise.all(events.map(async (event: any) => {
        const escrowAddr = event.args.escrowAddress
        const payerEvent = event.args.payer
        const payeeEvent = event.args.payee
        const agentEvent = event.args.agent
        const amountEvent = event.args.amount

        const bytecode = await provider.getCode(escrowAddr)
        if (bytecode === '0x') {
          console.warn("⚠️ Contrato inválido (sin bytecode):", escrowAddr)
          return null
        }

        const escrow = new ethers.Contract(escrowAddr, CONTRACT_ABI, provider)

        const [state, block, balance] = await Promise.all([
          escrow.currentState(),
          provider.getBlock(event.blockNumber),
          escrow.getBalance()
        ])

        const normalizedState = Number(state)
        const isFinished = normalizedState === 1 || normalizedState === 2

        const isPayer = userAddress === payerEvent.trim().toLowerCase()
        const isPayee = userAddress === payeeEvent.trim().toLowerCase()

        const role = isPayer ? 'payer' : isPayee ? 'payee' : null

        console.log("🔍 Contrato:", escrowAddr, {
          state: normalizedState,
          balance: ethers.formatEther(balance),
          isPayer,
          isPayee,
          role,
          userAddress,
          payer: payerEvent,
          payee: payeeEvent
        })

        if (!role) return null

        return (isFinished && balance == 0n) ? {
          address: escrowAddr,
          payer: payerEvent,
          payee: payeeEvent,
          agent: agentEvent,
          amount: ethers.formatEther(amountEvent), // ← usar del evento
          state: normalizedState,
          timestamp: block?.timestamp || 0,
          role
        } : null
      }))

      const filtered = contractDetails.filter(Boolean).sort((a, b) => b!.timestamp - a!.timestamp) as typeof contracts
      setContracts(filtered)
    } catch (err) {
      console.error('Error cargando contratos completados:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <p class="text-white">Cargando transacciones...</p>
  if (!contracts.length) return <p class="text-gray-300">No tienes transacciones completadas</p>

  return (
  <div class="flex flex-wrap justify-center gap-6 px-4 sm:px-6 md:px-8">
    {contracts.map((c) => (
      <div
        key={c.address}
        class="bg-dark dark:bg-light w-[300px] sm:w-[320px] md:w-[340px] lg:w-[360px] p-5 rounded-2xl shadow-md text-light dark:text-dark border border-dark_hover dark:border-light_hover hover:light_hover dark:hover:dark_hover"
      >
        <div class="flex justify-between items-center mb-2 sm:flex-row">
          <h3 class="text-sm font-bold">Transacción</h3>
          <span
            class={`flex items-center gap-2 text-xs px-3 py-1 rounded-full
              ${
                c.state === 1
                  ? 'bg-green-500/20 text-green-700 dark:text-green-300'
                  : c.state === 2
                  ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                  : 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-300'
              }`}
          >
            <span
              class={`w-2 h-2 rounded-full ${
                c.state === 1
                  ? 'bg-green-500'
                  : c.state === 2
                  ? 'bg-red-500'
                  : 'bg-yellow-500'
              }`}
            ></span>
            {stateMap[c.state]}
          </span>
        </div>

        <div class="text-xs space-y-1">
          <p><strong>Contrato:</strong> {c.address}</p>
          <p><strong>Rol:</strong> {c.role === 'payer' ? 'Pagador' : 'Receptor'}</p>
          <p><strong>Monto:</strong> {c.amount} ETH</p>
        </div>

        <p class="text-gray-600 dark:text-gray-400 text-xs italic pt-2">
          {new Date(c.timestamp * 1000).toLocaleString()}
        </p>

        {c.role === 'payer' && (
          <p class="mt-2 text-sm">
            {c.state === 1
              ? <span class="text-green-500">✔️ Has completado el pago</span>
              : <span class="text-yellow-400">↩️ Has sido reembolsado</span>}
          </p>
        )}

        {c.role === 'payee' && c.state === 1 && (
          <p class="mt-2 text-sm text-green-500">⬅️ Has recibido fondos</p>
        )}
      </div>
    ))}
  </div>
)
}
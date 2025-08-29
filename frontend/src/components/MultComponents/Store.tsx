import { useMemo, useState } from "preact/hooks";
import { PRODUCTS, type Product } from "@/data/products";
import { ESCROW_AGENTS, PAYEE_ADDRESS } from "@/config/payments";
import { BrowserProvider, Contract, Interface } from "ethers";
import FACTORY_ABI from "@/contract/factoryAbi.json";
import FACTORY_ADDRESS from "@/contract/factoryAddress";
import { getEurPerEth, euroCentsToWei, formatWeiToEth } from "@/lib/ethPricing";


type Cart = Record<string, number>;

const formatEUR = (cents: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(
    cents / 100
  );

export default function Store() {
  const [cart, setCart] = useState<Cart>({});
  const [agent, setAgent] = useState<string>(ESCROW_AGENTS[0] ?? "");

  const items = useMemo(() => {
    return Object.entries(cart)
      .map(([id, qty]) => {
        const p = PRODUCTS.find((x) => x.id === id);
        if (!p || qty <= 0) return null;
        return { product: p, qty, lineCents: p.priceCents * qty };
      })
      .filter(Boolean) as { product: Product; qty: number; lineCents: number }[];
  }, [cart]);

  const totalCents = items.reduce((acc, it) => acc + it.lineCents, 0);

  const add = (id: string) =>
    setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));

  const sub = (id: string) =>
    setCart((c) => {
      const next = { ...c };
      next[id] = Math.max((next[id] ?? 0) - 1, 0);
      if (next[id] === 0) delete next[id];
      return next;
    });

    const onPay = async () => {
    try {
      if (items.length === 0) throw new Error("Carrito vacío");
      if (!agent) throw new Error("Selecciona un escrow agent");

      // 1) Conectar MetaMask
      if (typeof window === "undefined" || !(window as any).ethereum) {
        throw new Error("MetaMask no disponible");
      }
      const ethereum = (window as any).ethereum;
      await ethereum.request({ method: "eth_requestAccounts" });
      const provider = new BrowserProvider(ethereum);


      // 2) Asegurar red Hardhat (31337)
      const chainIdHex = await provider.send("eth_chainId", []);
      if (chainIdHex !== "0x7a69") { // 31337
        try {
          await provider.send("wallet_switchEthereumChain", [{ chainId: "0x7a69" }]);
        } catch {
          await provider.send("wallet_addEthereumChain", [{
            chainId: "0x7a69",
            chainName: "Hardhat Local",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["http://127.0.0.1:8545"],
          }]);
        }
      }

      const signer = await provider.getSigner();

      // 3) Leer tipo de cambio EUR/ETH del oráculo y convertir total EUR→WEI
      const { rate, decimals } = await getEurPerEth(provider);
      const wei = euroCentsToWei(totalCents, rate, decimals); // redondeo hacia arriba
      if (wei <= 0n) throw new Error("Importe en wei no válido");

      // 4) Llamar a la Factory: createEscrow(payee, agent) con value = wei
      const factory = new Contract(FACTORY_ADDRESS, FACTORY_ABI as any, signer);
      const tx = await factory.createEscrow(PAYEE_ADDRESS, agent, { value: wei });
      const rc = await tx.wait();

      // 5) Intentar extraer la dirección del nuevo Escrow del evento
      let escrowAddr = "";
      const iface = new Interface(FACTORY_ABI as any);
      for (const log of rc.logs) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed?.name === "EscrowCreated") {
            escrowAddr = parsed.args.escrowAddress as string;
            break;
          }
        } catch {
        }
      }

      alert(
        `✅ Pago creado en Escrow\n` +
        `ETH enviado: ${formatWeiToEth(wei)}\n` +
        (escrowAddr ? `Contrato: ${escrowAddr}\n` : "") +
        `Tx: ${tx.hash}`
      );

      // Limpieza del carrito tras pagar
      setCart({});
    } catch (err: any) {
      console.error(err);
    }
  };


  return (
    <div class="mx-auto max-w-5xl px-4 py-6">
      <h1 class="text-2xl font-bold mb-4 text-white">Tienda</h1>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {PRODUCTS.map((p) => (
          <div
            key={p.id}
            class="bg-neutral-900 text-white rounded-2xl shadow p-5 flex flex-col gap-3"
          >
            <div class="flex-1">
              <h2 class="text-lg font-semibold">{p.name}</h2>
              {p.desc && <p class="text-sm text-neutral-300 mt-1">{p.desc}</p>}
              <p class="mt-3 text-xl">{formatEUR(p.priceCents)}</p>
            </div>
            <button
              class="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 transition"
              onClick={() => add(p.id)}
            >
              Añadir
            </button>
          </div>
        ))}
      </div>

      <div class="mt-8 bg-neutral-950 text-white rounded-2xl p-5 shadow">
        <h3 class="text-xl font-semibold mb-4">Carrito</h3>

        {items.length === 0 ? (
          <p class="text-neutral-300">Tu carrito está vacío.</p>
        ) : (
          <div class="space-y-3">
            {items.map(({ product, qty, lineCents }) => (
              <div
                key={product.id}
                class="flex items-center justify-between gap-3 bg-neutral-900 rounded-xl p-3"
              >
                <div>
                  <p class="font-medium">{product.name}</p>
                  <p class="text-sm text-neutral-400">
                    {qty} × {formatEUR(product.priceCents)}
                  </p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    class="px-3 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700"
                    onClick={() => sub(product.id)}
                    aria-label="Quitar uno"
                  >
                    −
                  </button>
                  <span class="min-w-8 text-center">{qty}</span>
                  <button
                    class="px-3 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700"
                    onClick={() => add(product.id)}
                    aria-label="Añadir uno"
                  >
                    +
                  </button>
                </div>
                <div class="w-28 text-right font-semibold">{formatEUR(lineCents)}</div>
              </div>
            ))}

            <div class="flex items-center justify-between border-t border-neutral-800 pt-4">
              <span class="text-neutral-300">Total</span>
              <span class="text-xl font-bold">{formatEUR(totalCents)}</span>
            </div>

            <div class="grid sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label class="block text-sm text-neutral-400 mb-1">Escrow agent</label>
                <select
                  class="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2"
                  value={agent}
                  onChange={(e) => setAgent((e.target as HTMLSelectElement).value)}
                >
                  {ESCROW_AGENTS.length === 0 ? (
                    <option value="">(Sin agentes configurados)</option>
                  ) : (
                    ESCROW_AGENTS.map((a) => (
                      <option value={a} key={a}>
                        {a}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label class="block text-sm text-neutral-400 mb-1">Payee (tienda)</label>
                <input
                  class="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2"
                  value={PAYEE_ADDRESS}
                  readOnly
                />
              </div>
            </div>

            <button
              class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold mt-2 disabled:opacity-50"
              disabled={items.length === 0 || !agent}
              onClick={onPay}
            >
              Pagar con MetaMask
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
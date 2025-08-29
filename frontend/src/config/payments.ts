// frontend/src/config/payments.ts
export type HexAddress = `0x${string}`;
const isAddress = (v: string): v is HexAddress => /^0x[a-fA-F0-9]{40}$/.test(v);

const env = (import.meta as any).env ?? {};
const PAYEE = (env.PUBLIC_PAYEE_ADDRESS ?? env.VITE_PAYEE_ADDRESS) as string | undefined;
const AGENTS_RAW = (env.PUBLIC_AGENT_ADDRESSES ?? env.PUBLIC_AGENT_ADDRESSES) as
  | string
  | undefined;

if (!PAYEE || !isAddress(PAYEE)) {
  throw new Error(`PUBLIC_PAYEE_ADDRESS no definido o inválido: ${PAYEE}`);
}

export const PAYEE_ADDRESS = PAYEE as HexAddress;

export const ESCROW_AGENTS: HexAddress[] = (AGENTS_RAW ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .map((addr) => {
    if (!isAddress(addr)) throw new Error(`Agente inválido: ${addr}`);
    return addr as HexAddress;
  });

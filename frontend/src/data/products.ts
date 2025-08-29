export type Product = {
  id: string;
  name: string;
  desc?: string;
  priceCents: number;
  image?: string;
};

export const PRODUCTS: Product[] = [
  { id: "p1", name: "Camiseta dApp", desc: "Talla única", priceCents: 1999 },
  { id: "p2", name: "Taza Solidity", desc: "Cerámica 330 ml", priceCents: 1299 },
  { id: "p3", name: "Pegatinas Web3", desc: "Pack 5 uds", priceCents: 499 },
];
export const BANK = 'BANK';

export interface Game {
  code: string;
  bankerUid: string;
  startingBalance: number;
  /** 'classic' = $1,500 · 'km' = montos en miles (600K, 2.1M). */
  currency: 'classic' | 'km';
  /** Lo que se cobra al pasar por Salida. */
  goAmount: number;
  status: 'active' | 'finished';
  createdAt: Date | null;
}

export interface Player {
  uid: string;
  name: string;
  token: string;
  color: string;
  balance: number;
  joinedAt: Date | null;
}

export type TxType = 'salida' | 'cobrar' | 'pagar' | 'impuesto' | 'transferencia' | 'libre';

export interface Tx {
  id: string;
  type: TxType;
  from: string; // uid o BANK
  to: string; // uid o BANK
  amount: number;
  note: string;
  createdAt: Date | null;
  createdBy: string;
  undone: boolean;
}

export interface Movement {
  type: TxType;
  from: string;
  to: string;
  amount: number;
  note: string;
}

export interface Profile {
  name: string;
  token: string;
  color: string;
}

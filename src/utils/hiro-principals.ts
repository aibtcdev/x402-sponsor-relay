/**
 * Hiro v3 principal endpoints (`/extended/v3/principals/{principal}/...`), mapped back to the
 * v1 field names the relay already reads.
 *
 * Hiro is retiring the v1 address endpoints (`/extended/v1/address/{principal}/...`).
 * Field mapping per https://docs.hiro.so/en/apis/stacks-blockchain-api/v1-to-v3-migration
 */

/** v3 pages hold at most 50 items. */
export const HIRO_V3_MAX_PAGE = 50;

/** Path of the v3 nonces endpoint (replaces `/extended/v1/address/{p}/nonces`). */
export function hiroNoncesPath(principal: string): string {
  return `/extended/v3/principals/${principal}/nonces`;
}

/** Path of the v3 STX balance endpoint (replaces `/extended/v1/address/{p}/stx`). */
export function hiroStxBalancePath(principal: string): string {
  return `/extended/v3/principals/${principal}/balances/stx`;
}

/** Path of the v3 FT balances endpoint (replaces `fungible_tokens` in `/extended/v1/address/{p}/balances`). */
export function hiroFtBalancesPath(principal: string): string {
  return `/extended/v3/principals/${principal}/balances/ft`;
}

/** Path of the v3 transaction history (replaces `/extended/v1/address/{p}/transactions`). */
export function hiroTransactionsPath(principal: string): string {
  return `/extended/v3/principals/${principal}/transactions`;
}

/** A v3 nonces answer in the v1 field names. */
export interface V1NonceFields {
  /** Undefined when the answer carries no `next_nonce` (an error body), so callers keep their own check. */
  possible_next_nonce: number | undefined;
  last_executed_tx_nonce: number | null;
  last_mempool_tx_nonce: number | null;
  detected_missing_nonces: number[];
  detected_mempool_nonces: number[];
}

interface V3Nonces {
  next_nonce?: unknown;
  last_confirmed_nonce?: unknown;
  mempool?: { last_nonce?: unknown; pending_nonces?: unknown; missing_nonces?: unknown } | null;
}

/**
 * Map `GET /extended/v3/principals/{p}/nonces` to the v1 names:
 * `next_nonce` -> `possible_next_nonce`, `last_confirmed_nonce` -> `last_executed_tx_nonce`,
 * `mempool.last_nonce` / `pending_nonces` / `missing_nonces` ->
 * `last_mempool_tx_nonce` / `detected_mempool_nonces` / `detected_missing_nonces`.
 */
export function v1NoncesFromV3(body: unknown): V1NonceFields {
  const data = (body ?? {}) as V3Nonces;
  const mempool = data.mempool ?? null;
  const numbers = (v: unknown): number[] =>
    Array.isArray(v) ? v.filter((n): n is number => typeof n === "number") : [];
  return {
    possible_next_nonce: typeof data.next_nonce === "number" ? data.next_nonce : undefined,
    last_executed_tx_nonce: typeof data.last_confirmed_nonce === "number" ? data.last_confirmed_nonce : null,
    last_mempool_tx_nonce: typeof mempool?.last_nonce === "number" ? mempool.last_nonce : null,
    detected_missing_nonces: numbers(mempool?.missing_nonces),
    detected_mempool_nonces: numbers(mempool?.pending_nonces),
  };
}

/**
 * Map `GET /extended/v3/principals/{p}/balances/stx` to the v1 `balance` / `locked` pair
 * (`locked.amount` -> `locked`, `"0"` when nothing is locked). `balance` is the total, locked
 * STX included, as in v1. Null when the answer has no `balance` string.
 */
export function v1StxFromV3(body: unknown): { balance: string; locked: string } | null {
  const data = (body ?? {}) as { balance?: unknown; locked?: { amount?: unknown } | null };
  if (typeof data.balance !== "string") return null;
  const locked = typeof data.locked?.amount === "string" ? data.locked.amount : "0";
  return { balance: data.balance, locked };
}

/** A v3 history item reduced to the v1 fields the relay reads. */
export interface V1TxFields {
  tx_id: string;
  tx_status: string;
  nonce: number;
  sender_address: string;
}

/** Map the `results` of `GET /extended/v3/principals/{p}/transactions` to v1 field names. */
export function v1TransactionsFromV3(body: unknown): V1TxFields[] | null {
  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return null;
  const out: V1TxFields[] = [];
  for (const item of results) {
    const tx = (item as { transaction?: Record<string, unknown> } | null)?.transaction;
    const sender = tx?.sender as { address?: unknown; nonce?: unknown } | undefined;
    if (
      typeof tx?.tx_id !== "string" ||
      typeof tx.status !== "string" ||
      typeof sender?.address !== "string" ||
      typeof sender.nonce !== "number"
    ) {
      continue;
    }
    out.push({ tx_id: tx.tx_id, tx_status: tx.status, nonce: sender.nonce, sender_address: sender.address });
  }
  return out;
}

/** Hiro answered with a non-2xx status. */
export class HiroHttpError extends Error {
  constructor(public readonly status: number, url: string) {
    super(`Hiro responded ${status} for ${url}`);
    this.name = "HiroHttpError";
  }
}

/**
 * Balance of the fungible token minted by `contractId` (any asset name), read from the
 * cursor-paginated `GET /extended/v3/principals/{p}/balances/ft`. v1 keyed `fungible_tokens`
 * by `<contract id>::<asset name>`; v3 lists the same identifiers, sorted by balance, 50 per page.
 *
 * Returns 0n when the walk reaches the last page without the token (v3, like v1's map, has no
 * entry for a token the principal does not hold), and null when `maxPages` pages were read and
 * more remain (unknown, not zero). Throws HiroHttpError on a non-2xx page.
 */
export async function fetchFtBalanceByContract(
  baseUrl: string,
  principal: string,
  contractId: string,
  init: RequestInit,
  maxPages = 10
): Promise<bigint | null> {
  const prefix = `${contractId}::`;
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const qs = new URLSearchParams({ limit: String(HIRO_V3_MAX_PAGE) });
    if (cursor) qs.set("cursor", cursor);
    const url = `${baseUrl}${hiroFtBalancesPath(principal)}?${qs.toString()}`;
    const response = await fetch(url, init);
    if (!response.ok) throw new HiroHttpError(response.status, url);
    const data = (await response.json()) as {
      results?: Array<{ asset_identifier?: unknown; balance?: unknown }>;
      cursor?: { next?: unknown } | null;
    };
    const results = Array.isArray(data?.results) ? data.results : null;
    if (!results) throw new Error(`Hiro FT balances answer has no results array (${url})`);
    const hit = results.find(
      (r) => typeof r.asset_identifier === "string" && r.asset_identifier.startsWith(prefix)
    );
    if (hit) return BigInt(typeof hit.balance === "string" ? hit.balance : "0");
    const next = data.cursor?.next;
    if (typeof next !== "string" || next.length === 0) return 0n;
    cursor = next;
  }
  return null;
}

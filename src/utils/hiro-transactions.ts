/**
 * Hiro v3 transaction endpoints (`/extended/v3/transactions/{tx_id}`), mapped back to the
 * v1 field names the relay already reads.
 *
 * Hiro is retiring `/extended/v1/tx/{txid}` and `/extended/v1/tx/{txid}/raw` (#505).
 * Both v3 routes also serve mempool transactions and answer 404 for an unknown txid, as v1 did.
 * Status strings are unchanged: `success`, `abort_by_*`, `pending`, `dropped_*`.
 * Field mapping per https://docs.hiro.so/en/apis/stacks-blockchain-api/v1-to-v3-migration
 */

/** Path of the v3 transaction endpoint (replaces `/extended/v1/tx/{txid}`). */
export function hiroTxPath(txid: string): string {
  return `/extended/v3/transactions/${txid}`;
}

/** Path of the v3 raw transaction endpoint (replaces `/extended/v1/tx/{txid}/raw`). */
export function hiroRawTxPath(txid: string): string {
  return `/extended/v3/transactions/${txid}/raw`;
}

/** A v3 transaction in the v1 field names the relay reads. Absent fields stay undefined. */
export interface V1TxView {
  tx_id?: string;
  tx_status?: string;
  /** Undefined while the tx is in the mempool (v3 `block` is null). */
  block_height?: number;
  sender_address?: string;
  nonce?: number;
  sponsored?: boolean;
  sponsor_address?: string;
  sponsor_nonce?: number;
  fee_rate?: string;
}

interface V3Tx {
  tx_id?: unknown;
  status?: unknown;
  block?: { height?: unknown } | null;
  sender?: { address?: unknown; nonce?: unknown } | null;
  sponsor?: { address?: unknown; nonce?: unknown } | null;
  fee_rate?: unknown;
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/**
 * Map `GET /extended/v3/transactions/{tx_id}` to the v1 names:
 * `status` -> `tx_status`, `block.height` -> `block_height`, `sender.address` / `sender.nonce` ->
 * `sender_address` / `nonce`, `sponsor.address` / `sponsor.nonce` -> `sponsor_address` /
 * `sponsor_nonce`, and `sponsored` = `sponsor` is present. `sponsored` stays undefined when the
 * body is not a transaction, so schema checks that require it still reject an error body.
 */
export function v1TxFromV3(body: unknown): V1TxView {
  const data = (body ?? {}) as V3Tx;
  const isTx = typeof data.tx_id === "string";
  const sponsor = data.sponsor ?? null;
  return {
    tx_id: str(data.tx_id),
    tx_status: str(data.status),
    block_height: num(data.block?.height),
    sender_address: str(data.sender?.address),
    nonce: num(data.sender?.nonce),
    sponsored: isTx ? sponsor !== null : undefined,
    sponsor_address: str(sponsor?.address),
    sponsor_nonce: num(sponsor?.nonce),
    fee_rate: str(data.fee_rate),
  };
}

/** The `raw` hex of `GET /extended/v3/transactions/{tx_id}/raw` (v1 called it `raw_tx`), or null. */
export function rawTxFromV3(body: unknown): string | null {
  const raw = (body as { raw?: unknown } | null)?.raw;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

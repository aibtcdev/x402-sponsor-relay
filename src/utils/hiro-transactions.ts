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

/** Path of the v3 mempool list (replaces `/extended/v1/address/{sponsor}/mempool` for sponsor reads). */
export const HIRO_V3_MEMPOOL_TXS_PATH = "/extended/v3/mempool/transactions";

/** Default page cap for a sponsor mempool scan: 10 pages of 50 = 500 mempool txs. */
export const MEMPOOL_SCAN_MAX_PAGES = 10;
/** Default timeout for one mempool page (ms). */
export const MEMPOOL_SCAN_PAGE_TIMEOUT_MS = 10_000;
/** Default wall-clock budget for a whole scan (ms): past it the scan stops and returns what it read. */
export const MEMPOOL_SCAN_BUDGET_MS = 20_000;

export interface SponsorMempoolScanOptions {
  maxPages?: number;
  pageTimeoutMs?: number;
  budgetMs?: number;
}

export interface SponsorMempoolScan {
  /** Per sponsor address: its sponsored mempool txs in v1 field names, keyed by sponsor nonce. */
  bySponsor: Map<string, Record<number, V1TxView>>;
  /** Mempool txs read. */
  scanned: number;
  /** Pages read. */
  pages: number;
  /** Mempool size Hiro reported on the last page read, if any. */
  total?: number;
  /** True when the page cap or the time budget stopped the scan with pages left (the snapshot is partial). */
  truncated: boolean;
}

/** True for the error a fetch rejects with when its AbortSignal.timeout fires (or it is aborted). */
function isTimeoutError(e: unknown): boolean {
  const name = (e as { name?: unknown } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

/**
 * Read the sponsored mempool txs of `sponsorAddresses` from `GET /extended/v3/mempool/transactions`.
 *
 * v3 has no route that filters the mempool by sponsor: `/v3/principals/{p}/mempool/transactions`
 * matches sender, token-transfer recipient and contract ids, never the sponsor. So this walks the
 * mempool list (cursor-paginated, 50 per page) once and keeps the txs whose `sponsor.address` is
 * one of ours. One scan serves every wallet.
 *
 * The list is read oldest first (`order=asc`), so when the page cap or the time budget stops the
 * scan early, what is left unread is the newest txs. Stuck txs, ghosts and old orphans, which are
 * what reconcile looks for, are read first. A partial scan is not wrong: callers act only on the
 * nonces it found. Each page has its own timeout, clipped to the time left in the budget; a page
 * after the first that times out ends the scan as truncated. Throws on a first-page failure, a
 * non-2xx page, or a malformed answer.
 */
export async function fetchSponsorMempoolSnapshots(
  baseUrl: string,
  sponsorAddresses: string[],
  headers: Record<string, string>,
  options: SponsorMempoolScanOptions = {}
): Promise<SponsorMempoolScan> {
  const maxPages = options.maxPages ?? MEMPOOL_SCAN_MAX_PAGES;
  const pageTimeoutMs = options.pageTimeoutMs ?? MEMPOOL_SCAN_PAGE_TIMEOUT_MS;
  const deadline = Date.now() + (options.budgetMs ?? MEMPOOL_SCAN_BUDGET_MS);
  const bySponsor = new Map<string, Record<number, V1TxView>>();
  for (const address of sponsorAddresses) bySponsor.set(address, {});
  let cursor: string | null = null;
  let scanned = 0;
  let pages = 0;
  let total: number | undefined;
  while (pages < maxPages) {
    const remaining = deadline - Date.now();
    if (pages > 0 && remaining <= 0) break;
    const qs = new URLSearchParams({ limit: "50", order: "asc" });
    if (cursor) qs.set("cursor", cursor);
    const url = `${baseUrl}${HIRO_V3_MEMPOOL_TXS_PATH}?${qs.toString()}`;
    let response: Response;
    let data: { results?: unknown; total?: unknown; cursor?: { next?: unknown } | null };
    try {
      response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(pages === 0 ? pageTimeoutMs : Math.min(pageTimeoutMs, remaining)),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`Hiro mempool fetch failed: ${response.status} ${response.statusText} url=${url} body=${body}`);
      }
      data = (await response.json()) as typeof data;
    } catch (e) {
      // A later page cut off by its timeout (or the budget) ends the scan with what was read;
      // only a first-page failure, or a non-timeout error, fails the whole snapshot.
      if (pages > 0 && isTimeoutError(e)) break;
      throw e;
    }
    if (!Array.isArray(data?.results)) throw new Error(`Hiro mempool answer has no results array (${url})`);
    pages++;
    if (typeof data.total === "number") total = data.total;
    for (const item of data.results) {
      scanned++;
      const tx = v1TxFromV3(item);
      if (!tx.sponsored || tx.sponsor_address === undefined || tx.sponsor_nonce === undefined) continue;
      const mine = bySponsor.get(tx.sponsor_address);
      if (mine) mine[tx.sponsor_nonce] = tx;
    }
    const next = data.cursor?.next;
    if (typeof next !== "string" || next.length === 0) return { bySponsor, scanned, pages, total, truncated: false };
    cursor = next;
  }
  return { bySponsor, scanned, pages, total, truncated: true };
}

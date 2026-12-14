# Changelog

## Unreleased

### Bug Fixes

* **nonce:** repair stale-low sender frontiers in the alarm cycle with a 5 minute repair age, 10 minute refresh cooldown, and 15 minute hand expiry
* **docs:** update agent and ops guidance for held sender queues and stale-sender recovery

## [1.35.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.35.0...x402-sponsor-relay-v1.35.1) (2026-12-14)


### Bug Fixes

* **hiro:** look up a sender's pending tx on the v3 principal mempool route ([#505](https://github.com/aibtcdev/x402-sponsor-relay/issues/505) item 2) ([#511](https://github.com/aibtcdev/x402-sponsor-relay/issues/511)) ([2ec79aa](https://github.com/aibtcdev/x402-sponsor-relay/commit/2ec79aa7976df08ced0d4e2006a2848d57e06603))

## [1.35.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.34.0...x402-sponsor-relay-v1.35.0) (2026-12-14)


### Features

* **status:** expose payment-sponsor wallet in /status/sponsor and /wallets ([#484](https://github.com/aibtcdev/x402-sponsor-relay/issues/484)) ([4e6fab8](https://github.com/aibtcdev/x402-sponsor-relay/commit/4e6fab87d8a4f4baa4d5b5094928eaf50f3357f1))


### Bug Fixes

* **auth:** renew expired address-provisioned keys instead of 409ing forever ([#440](https://github.com/aibtcdev/x402-sponsor-relay/issues/440)) ([174c0fd](https://github.com/aibtcdev/x402-sponsor-relay/commit/174c0fd38990c326c6a4ad00b20a492b1af2619a))
* **btc-verify:** derive uncompressed P2PKH address for BIP-137 headers 27-30 ([#496](https://github.com/aibtcdev/x402-sponsor-relay/issues/496)) ([0b842a0](https://github.com/aibtcdev/x402-sponsor-relay/commit/0b842a050cdf55863392b28400e0ea502fe09e55))
* **hiro:** read nonces, balances and history from Hiro's v3 principal routes ([#504](https://github.com/aibtcdev/x402-sponsor-relay/issues/504)) ([26583ea](https://github.com/aibtcdev/x402-sponsor-relay/commit/26583ea1d4b0e6cbaf979b5feb08b7ee8a3563c6))
* **hiro:** read tx status and raw tx from Hiro's v3 transactions routes ([#508](https://github.com/aibtcdev/x402-sponsor-relay/issues/508)) ([2b36485](https://github.com/aibtcdev/x402-sponsor-relay/commit/2b364852fcb24b2587aea6d0637a5af01d224cb3))
* **hiro:** send the API key as x-api-key, the header Hiro reads ([#507](https://github.com/aibtcdev/x402-sponsor-relay/issues/507)) ([f445269](https://github.com/aibtcdev/x402-sponsor-relay/commit/f44526917b8e38809ece346126f59f5ed0973352))
* **nonce-do:** retire queued entries on the deserialize errors @stacks/transactions actually throws ([#443](https://github.com/aibtcdev/x402-sponsor-relay/issues/443)) ([1cd3fab](https://github.com/aibtcdev/x402-sponsor-relay/commit/1cd3fabfc6f3297beed0b1a0fb352f956e8a1c31))
* **queue:** sender-nonce lookup filters by sender and checks the mempool ([#410](https://github.com/aibtcdev/x402-sponsor-relay/issues/410)) ([#490](https://github.com/aibtcdev/x402-sponsor-relay/issues/490)) ([3c909c8](https://github.com/aibtcdev/x402-sponsor-relay/commit/3c909c8d08554955d65f9f64f41ec59ab91aaa4c))
* **queue:** sponsor submitPayment through the single payment wallet, not the NonceDO pool ([#453](https://github.com/aibtcdev/x402-sponsor-relay/issues/453)) ([e4f0cc2](https://github.com/aibtcdev/x402-sponsor-relay/commit/e4f0cc23359d36427485b04d68b82b27493ad89f))
* **settle:** check paymentRequirements before tx-hex dedup hit ([#483](https://github.com/aibtcdev/x402-sponsor-relay/issues/483)) ([5d8642c](https://github.com/aibtcdev/x402-sponsor-relay/commit/5d8642c6da816381ff01708e259707e0fbfe2d8e))
* **sponsor-wallet:** refill a sponsor nonce hole left by a dropped tx ([#434](https://github.com/aibtcdev/x402-sponsor-relay/issues/434)) ([#488](https://github.com/aibtcdev/x402-sponsor-relay/issues/488)) ([4bb2b0b](https://github.com/aibtcdev/x402-sponsor-relay/commit/4bb2b0b7e0c2dc7661a467c80574969a8363795b))
* **sponsor:** blame the sponsor, not the client, for a fee-payer NotEnoughFunds ([#432](https://github.com/aibtcdev/x402-sponsor-relay/issues/432)) ([#491](https://github.com/aibtcdev/x402-sponsor-relay/issues/491)) ([47221e0](https://github.com/aibtcdev/x402-sponsor-relay/commit/47221e0964960177032d687484c4e59254819c71))
* **sponsor:** book each payment's fee once so the daily cap is real ([#495](https://github.com/aibtcdev/x402-sponsor-relay/issues/495)) ([80c23f8](https://github.com/aibtcdev/x402-sponsor-relay/commit/80c23f8c39d29b8cb8f1e3a4d6fe2489608d31a8))
* **sponsor:** report a landed sponsorship after an unclear broadcast, and return it on resubmit ([#452](https://github.com/aibtcdev/x402-sponsor-relay/issues/452)) ([bd9adc2](https://github.com/aibtcdev/x402-sponsor-relay/commit/bd9adc286d42fdf2079a7e2b894cb559946f40e9))
* **sponsor:** sponsor /sponsor with the single payment wallet ([#449](https://github.com/aibtcdev/x402-sponsor-relay/issues/449)) ([0329a76](https://github.com/aibtcdev/x402-sponsor-relay/commit/0329a761d55410c8b5829bc4266d50b47922e2e8))
* **status:** report canSponsor:false when Hiro is unreadable ([#448](https://github.com/aibtcdev/x402-sponsor-relay/issues/448)) ([#480](https://github.com/aibtcdev/x402-sponsor-relay/issues/480)) ([b39c53d](https://github.com/aibtcdev/x402-sponsor-relay/commit/b39c53d07ce5657a04e390165a3bf951279cf94d))
* **status:** report the x402 payment sponsor in /status/sponsor ([#435](https://github.com/aibtcdev/x402-sponsor-relay/issues/435)) ([#446](https://github.com/aibtcdev/x402-sponsor-relay/issues/446)) ([70dab4a](https://github.com/aibtcdev/x402-sponsor-relay/commit/70dab4a9ee3d9a39fb59fbb3eb7f2ac66b9fda56))

## [1.34.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.33.2...x402-sponsor-relay-v1.34.0) (2026-10-02)


### Features

* **reconcile:** cron sweep to recover stuck payment records ([#398](https://github.com/aibtcdev/x402-sponsor-relay/issues/398)) ([#401](https://github.com/aibtcdev/x402-sponsor-relay/issues/401)) ([6309032](https://github.com/aibtcdev/x402-sponsor-relay/commit/6309032c2f9cba41ecff927c128a7cfad7ccfbfe))
* sponsor x402 payments over the service binding only, sign and broadcast in one step ([#436](https://github.com/aibtcdev/x402-sponsor-relay/issues/436)) ([c604bab](https://github.com/aibtcdev/x402-sponsor-relay/commit/c604babaacd7c880c0a66e775dff127e279dea9c))
* **sponsor:** Telegram alerts for low payment-sponsor balance and daily budget ([#439](https://github.com/aibtcdev/x402-sponsor-relay/issues/439)) ([d18e139](https://github.com/aibtcdev/x402-sponsor-relay/commit/d18e1394dfa58240ef3ba9f7c24c98627b577b9e))


### Bug Fixes

* **nonce-do:** evict confirmed sender txs from replay buffer instead of re-broadcasting ([#403](https://github.com/aibtcdev/x402-sponsor-relay/issues/403)) ([#412](https://github.com/aibtcdev/x402-sponsor-relay/issues/412)) ([c951335](https://github.com/aibtcdev/x402-sponsor-relay/commit/c951335af19a1940cefbe25d82842fd799f9232f))
* **nonce-do:** make confirm-reconcile idempotent and exclude confirmed nonces from in-flight count ([#406](https://github.com/aibtcdev/x402-sponsor-relay/issues/406)) ([7a7ea51](https://github.com/aibtcdev/x402-sponsor-relay/commit/7a7ea5189c7a866a17ac4a45c588076441da0984))
* **nonce-do:** re-deliver zombie-retired dispatch entries instead of dropping them ([#398](https://github.com/aibtcdev/x402-sponsor-relay/issues/398)) ([#403](https://github.com/aibtcdev/x402-sponsor-relay/issues/403)) ([6388a6e](https://github.com/aibtcdev/x402-sponsor-relay/commit/6388a6e33ca340337dd14ff3870bd943d9e74aba))
* **queue:** do not wire aborted sender tx as confirmable in nonce-conflict recovery ([#397](https://github.com/aibtcdev/x402-sponsor-relay/issues/397)) ([#411](https://github.com/aibtcdev/x402-sponsor-relay/issues/411)) ([90cd793](https://github.com/aibtcdev/x402-sponsor-relay/commit/90cd793c007eeb348a4663459b94bd1f412f4c81))
* **queue:** resolve and verify sender-origin nonce conflicts instead of false sponsor_failure ([#397](https://github.com/aibtcdev/x402-sponsor-relay/issues/397)) ([#409](https://github.com/aibtcdev/x402-sponsor-relay/issues/409)) ([c4c31a1](https://github.com/aibtcdev/x402-sponsor-relay/commit/c4c31a1e98306bea0e888ef5bc6c810e29382b8a))
* **queue:** terminalize payments on retry exhaustion so they can't strand at "queued" ([#398](https://github.com/aibtcdev/x402-sponsor-relay/issues/398)) ([#399](https://github.com/aibtcdev/x402-sponsor-relay/issues/399)) ([1ddb6ad](https://github.com/aibtcdev/x402-sponsor-relay/commit/1ddb6ad513436356df70cab959247a067488f679))
* **sponsor:** one sponsored payment per sender in flight ([#437](https://github.com/aibtcdev/x402-sponsor-relay/issues/437)) ([8d90cc6](https://github.com/aibtcdev/x402-sponsor-relay/commit/8d90cc6e7ea639e7950e91a04bf242c30f3d40f4))
* **sponsor:** refuse to sponsor a payment to the sender's own address ([#438](https://github.com/aibtcdev/x402-sponsor-relay/issues/438)) ([4af502c](https://github.com/aibtcdev/x402-sponsor-relay/commit/4af502cc2122157ffd3db1b4a51cb3ff9a7d68d0))

## [1.33.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.33.1...x402-sponsor-relay-v1.33.2) (2026-05-19)


### Bug Fixes

* **nonce-do:** retire bounded_broadcast zombies on head-advance + structural exceptions ([#392](https://github.com/aibtcdev/x402-sponsor-relay/issues/392)) ([39bdcf2](https://github.com/aibtcdev/x402-sponsor-relay/commit/39bdcf29af8e0d35853e4252f408fd4341ea4b4e))

## [1.33.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.33.0...x402-sponsor-relay-v1.33.1) (2026-05-19)


### Bug Fixes

* **settle:** gate buggy re-sponsor recovery behind ENABLE_SETTLE_RESPONSOR (default off) ([#390](https://github.com/aibtcdev/x402-sponsor-relay/issues/390)) ([ff3d112](https://github.com/aibtcdev/x402-sponsor-relay/commit/ff3d1124df100bab79aa54eae2470fd84fadf445))

## [1.33.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.32.1...x402-sponsor-relay-v1.33.0) (2026-05-19)


### Features

* **relay:** add nonceExpiresAt to /relay and /sponsor responses ([#374](https://github.com/aibtcdev/x402-sponsor-relay/issues/374)) ([#379](https://github.com/aibtcdev/x402-sponsor-relay/issues/379)) ([45723df](https://github.com/aibtcdev/x402-sponsor-relay/commit/45723df77e5083795656e7d021f633cf3c3c6abf))
* **sponsor:** add sponsorNonceValidForMs and docs to nonce-expires-at contract ([#374](https://github.com/aibtcdev/x402-sponsor-relay/issues/374)) ([#383](https://github.com/aibtcdev/x402-sponsor-relay/issues/383)) ([fcdc61d](https://github.com/aibtcdev/x402-sponsor-relay/commit/fcdc61d9b6f5ab2a0206488de18e260043873362))


### Bug Fixes

* **settlement:** attribute nonce conflicts via reason_data.is_origin ([#377](https://github.com/aibtcdev/x402-sponsor-relay/issues/377)) ([#381](https://github.com/aibtcdev/x402-sponsor-relay/issues/381)) ([439c92c](https://github.com/aibtcdev/x402-sponsor-relay/commit/439c92cb6791d7e2df471dab36b52448a7081c77))
* **settle:** re-sponsor pre-sponsored txs on sponsor-fault conflict ([#373](https://github.com/aibtcdev/x402-sponsor-relay/issues/373)) ([#382](https://github.com/aibtcdev/x402-sponsor-relay/issues/382)) ([939e3db](https://github.com/aibtcdev/x402-sponsor-relay/commit/939e3db8f2196c0dcdccfda576dd0f9d7378d63b))


### Performance Improvements

* **settle:** pool Hiro WebSocket subscriptions per sponsor sender ([#376](https://github.com/aibtcdev/x402-sponsor-relay/issues/376)) ([#385](https://github.com/aibtcdev/x402-sponsor-relay/issues/385)) ([39ee1b1](https://github.com/aibtcdev/x402-sponsor-relay/commit/39ee1b15b3d9fcdfb40f0a6730a4a33384f72185))

## [1.32.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.32.0...x402-sponsor-relay-v1.32.1) (2026-04-30)


### Bug Fixes

* **nonce:** enqueue failed gap_fill nonces into probe_queue when probeDepth set ([#365](https://github.com/aibtcdev/x402-sponsor-relay/issues/365)) ([39657d7](https://github.com/aibtcdev/x402-sponsor-relay/commit/39657d7a3fb0bce68e51dec628face55032ae26a))

## [1.32.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.31.0...x402-sponsor-relay-v1.32.0) (2026-04-30)


### Features

* **logs:** downgrade bookkeeping lifecycle warns + add responsibleParty ([#364](https://github.com/aibtcdev/x402-sponsor-relay/issues/364)) ([5665e69](https://github.com/aibtcdev/x402-sponsor-relay/commit/5665e69eab2f5d8f2e6e68ba9e874f96ae7a4a2c))


### Bug Fixes

* **auth:** use full address in appName + drop "test" prefix from provisioned keys ([#362](https://github.com/aibtcdev/x402-sponsor-relay/issues/362)) ([e2fd750](https://github.com/aibtcdev/x402-sponsor-relay/commit/e2fd75039d2113bbc06cc070ac1cbe919a0b6c95))
* **security:** upgrade lodash to 4.18.0 (CVE-2026-4800) ([#359](https://github.com/aibtcdev/x402-sponsor-relay/issues/359)) ([0199890](https://github.com/aibtcdev/x402-sponsor-relay/commit/0199890d9a3a33125a098a650fdb4fa502d99c9a))
* **stream:** improve Hiro tx stream error logging and reduce stream budget ([#363](https://github.com/aibtcdev/x402-sponsor-relay/issues/363)) ([f195e32](https://github.com/aibtcdev/x402-sponsor-relay/commit/f195e327473533f2368b28b72a192610df685ed7))
* **stx-verify:** strip 0x prefix and validate signature hex (closes [#344](https://github.com/aibtcdev/x402-sponsor-relay/issues/344)) ([#357](https://github.com/aibtcdev/x402-sponsor-relay/issues/357)) ([f78e6a7](https://github.com/aibtcdev/x402-sponsor-relay/commit/f78e6a73a5d1e3f826e12d1953414ba3a97b854f))

## [1.31.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.30.1...x402-sponsor-relay-v1.31.0) (2026-04-23)


### Features

* **rpc:** route submitPayment through PaymentIdService for V2 idempotency parity (closes [#351](https://github.com/aibtcdev/x402-sponsor-relay/issues/351)) ([#355](https://github.com/aibtcdev/x402-sponsor-relay/issues/355)) ([97f0b6b](https://github.com/aibtcdev/x402-sponsor-relay/commit/97f0b6bfedc5d14d29f9cab7629eb46a5c52d523))


### Bug Fixes

* **dedup:** extend liveness fail-closed to 502, add JSDoc + regression tests ([#354](https://github.com/aibtcdev/x402-sponsor-relay/issues/354)) ([b2f1823](https://github.com/aibtcdev/x402-sponsor-relay/commit/b2f18237194e43dfe69762908f74150be170151d))
* **dedup:** treat Hiro 429/503 as dead in verifyTxidAlive (closes [#267](https://github.com/aibtcdev/x402-sponsor-relay/issues/267)) ([#271](https://github.com/aibtcdev/x402-sponsor-relay/issues/271)) ([0ec1e00](https://github.com/aibtcdev/x402-sponsor-relay/commit/0ec1e009479e619a487ec1a9047fb453e890cb57))
* **nonce:** move fetchMempoolForSponsor outside alarm() blockConcurrencyWhile (closes [#350](https://github.com/aibtcdev/x402-sponsor-relay/issues/350)) ([#353](https://github.com/aibtcdev/x402-sponsor-relay/issues/353)) ([74344d8](https://github.com/aibtcdev/x402-sponsor-relay/commit/74344d806aee9b5a9ac548deaaa0f831d5c52180))
* **nonce:** move Hiro fetches outside blockConcurrencyWhile to prevent cold start crashes ([307bb3c](https://github.com/aibtcdev/x402-sponsor-relay/commit/307bb3c29e8cc550fe15838b64e948a030e11682)), closes [#324](https://github.com/aibtcdev/x402-sponsor-relay/issues/324)

## [1.30.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.30.0...x402-sponsor-relay-v1.30.1) (2026-04-21)


### Bug Fixes

* **health:** derive status from nonce pool health instead of hardcoded "ok" ([#316](https://github.com/aibtcdev/x402-sponsor-relay/issues/316)) ([0bc5061](https://github.com/aibtcdev/x402-sponsor-relay/commit/0bc5061ead5b57541a9c1998d8cebd8b170d5728))
* **nonce:** reconcile stale sender gaps before queueing ([#349](https://github.com/aibtcdev/x402-sponsor-relay/issues/349)) ([1759e9d](https://github.com/aibtcdev/x402-sponsor-relay/commit/1759e9d40e0ac72cd6b6c3fab32a81ddab36999a))

## [1.30.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.29.0...x402-sponsor-relay-v1.30.0) (2026-04-16)


### Features

* integrate @aibtc/tx-schemas for sponsor wallet nonce state (closes [#338](https://github.com/aibtcdev/x402-sponsor-relay/issues/338)) ([#339](https://github.com/aibtcdev/x402-sponsor-relay/issues/339)) ([8eb1f03](https://github.com/aibtcdev/x402-sponsor-relay/commit/8eb1f03f0263fb8819eb07d19b5ec8acae8313b3))


### Bug Fixes

* **reconcile:** reduce mempool query limit to 50 (Hiro endpoint max) ([#343](https://github.com/aibtcdev/x402-sponsor-relay/issues/343)) ([c317bc8](https://github.com/aibtcdev/x402-sponsor-relay/commit/c317bc8467c81bf89d34aced6b03c21e3aa3adbc)), closes [#342](https://github.com/aibtcdev/x402-sponsor-relay/issues/342)

## [1.29.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.28.0...x402-sponsor-relay-v1.29.0) (2026-04-14)


### Features

* **nonce:** proactively update payment records after reconciliation ([#337](https://github.com/aibtcdev/x402-sponsor-relay/issues/337)) ([acc8d2f](https://github.com/aibtcdev/x402-sponsor-relay/commit/acc8d2f7e8088091561f9292a54b9aeefc7653a7))


### Bug Fixes

* **payment:** self-heal mempool payments on status poll ([#334](https://github.com/aibtcdev/x402-sponsor-relay/issues/334)) ([9516161](https://github.com/aibtcdev/x402-sponsor-relay/commit/9516161b8df87bf37594af27522e306c9fc48eee))
* **payment:** self-heal mempool payments on status poll ([#335](https://github.com/aibtcdev/x402-sponsor-relay/issues/335)) ([9516161](https://github.com/aibtcdev/x402-sponsor-relay/commit/9516161b8df87bf37594af27522e306c9fc48eee))

## [1.28.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.5...x402-sponsor-relay-v1.28.0) (2026-04-10)


### Features

* **relay:** complete canonical payment lifecycle ownership ([#330](https://github.com/aibtcdev/x402-sponsor-relay/issues/330)) ([4ff68f0](https://github.com/aibtcdev/x402-sponsor-relay/commit/4ff68f0041b37e64271ccb7bd034dbd59e6e1ce6))


### Bug Fixes

* **deps:** pin lodash transitive dependency to 4.18.1 ([#315](https://github.com/aibtcdev/x402-sponsor-relay/issues/315)) ([7de03a2](https://github.com/aibtcdev/x402-sponsor-relay/commit/7de03a2f74a3d12a5a57f207094745e264e579d2))

## [1.27.5](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.4...x402-sponsor-relay-v1.27.5) (2026-04-07)


### Bug Fixes

* **security:** upgrade vite to 7.3.2 to address CVE-2026-39363 ([#318](https://github.com/aibtcdev/x402-sponsor-relay/issues/318)) ([c89629d](https://github.com/aibtcdev/x402-sponsor-relay/commit/c89629d9c8bb46c842d73638375a540accb88f1b))

## [1.27.4](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.3...x402-sponsor-relay-v1.27.4) (2026-04-07)


### Bug Fixes

* **dispatch:** adopt tx-schemas broadcast outcome types in bounded broadcast queue ([#320](https://github.com/aibtcdev/x402-sponsor-relay/issues/320)) ([2caed00](https://github.com/aibtcdev/x402-sponsor-relay/commit/2caed00c8ae3592891c0075a5b90c16fe26427ff))

## [1.27.3](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.2...x402-sponsor-relay-v1.27.3) (2026-04-06)


### Bug Fixes

* **nonce-do:** stop zombie gap-fill loop and add ghost wallet detection ([#304](https://github.com/aibtcdev/x402-sponsor-relay/issues/304)) ([#305](https://github.com/aibtcdev/x402-sponsor-relay/issues/305)) ([f88d6bb](https://github.com/aibtcdev/x402-sponsor-relay/commit/f88d6bb5cf4fee33e05a10ae7fc58948778bda7e))
* wire fee escalation into all gap-fill callers and add ghost wallet tests ([#309](https://github.com/aibtcdev/x402-sponsor-relay/issues/309)) ([5915001](https://github.com/aibtcdev/x402-sponsor-relay/commit/591500178287802533514ca82ea4dbf5d3b214d8))

## [1.27.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.1...x402-sponsor-relay-v1.27.2) (2026-04-03)


### Bug Fixes

* align relay payment polling contract with tx-schemas ([#296](https://github.com/aibtcdev/x402-sponsor-relay/issues/296)) ([526dd96](https://github.com/aibtcdev/x402-sponsor-relay/commit/526dd962d3f36f8c29d1be5fe9de15a4ecab1c2f))

## [1.27.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.27.0...x402-sponsor-relay-v1.27.1) (2026-03-31)


### Bug Fixes

* recover stale sender frontiers in the alarm cycle ([#285](https://github.com/aibtcdev/x402-sponsor-relay/issues/285)) ([55f7814](https://github.com/aibtcdev/x402-sponsor-relay/commit/55f78147225d2d618896607e9f54da4397d9161a))
* **sponsor:** read byte[5] for auth_type in preValidateTxHex (closes [#282](https://github.com/aibtcdev/x402-sponsor-relay/issues/282)) ([#283](https://github.com/aibtcdev/x402-sponsor-relay/issues/283)) ([6458edf](https://github.com/aibtcdev/x402-sponsor-relay/commit/6458edf5754fcf9f1290cd933ef231aaa14be9e6))
* **sponsor:** read byte[5] for auth_type in preValidateTxHex (closes [#282](https://github.com/aibtcdev/x402-sponsor-relay/issues/282)) ([#283](https://github.com/aibtcdev/x402-sponsor-relay/issues/283)) ([d3a1fa8](https://github.com/aibtcdev/x402-sponsor-relay/commit/d3a1fa8a89d843f3769df3e1b695f7fafdb9d6bc))

## [1.27.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.26.1...x402-sponsor-relay-v1.27.0) (2026-03-30)


### Features

* **dashboard:** stacked bar chart for tx volume breakdown ([#269](https://github.com/aibtcdev/x402-sponsor-relay/issues/269)) ([9dee80e](https://github.com/aibtcdev/x402-sponsor-relay/commit/9dee80e3ad5cf6c7b34824a6f1f2e2667a4759d4))
* drain confirmation polling with Hiro tx streaming ([#275](https://github.com/aibtcdev/x402-sponsor-relay/issues/275)) ([6ac3ff2](https://github.com/aibtcdev/x402-sponsor-relay/commit/6ac3ff2c3f0893d8a0a79006a5bf202890e1808c))

## [1.26.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.26.0...x402-sponsor-relay-v1.26.1) (2026-03-28)


### Bug Fixes

* **dashboard:** correct data wiring for balances, fees, senders, and settlement latency ([#255](https://github.com/aibtcdev/x402-sponsor-relay/issues/255)) ([30da6f6](https://github.com/aibtcdev/x402-sponsor-relay/commit/30da6f6b543fb123801d959d35790d5830ba5b82))
* **nonce:** detect first-blocker gaps and add flush-wallet recovery ([#258](https://github.com/aibtcdev/x402-sponsor-relay/issues/258)) ([0b6ece6](https://github.com/aibtcdev/x402-sponsor-relay/commit/0b6ece6f304d5ba18325963125a220a2e4cf3990))
* **nonce:** preserve sponsor addresses in clear-pools ([#259](https://github.com/aibtcdev/x402-sponsor-relay/issues/259)) ([019a0e2](https://github.com/aibtcdev/x402-sponsor-relay/commit/019a0e2f8d2fbf6ffed0c13271d5b34699e1807d))
* **nonce:** quarantine TooMuchChaining wallets and add backward ghost probe ([#261](https://github.com/aibtcdev/x402-sponsor-relay/issues/261)) ([f97a5f3](https://github.com/aibtcdev/x402-sponsor-relay/commit/f97a5f37631f55660ac24441f320394c6025104e))

## [1.26.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.25.0...x402-sponsor-relay-v1.26.0) (2026-03-28)


### Features

* **dashboard:** 6-zone redesign with nonce pool visualization ([#250](https://github.com/aibtcdev/x402-sponsor-relay/issues/250)) ([e16fb7b](https://github.com/aibtcdev/x402-sponsor-relay/commit/e16fb7b17655f27084fdb63e250b62077f7c06ed))

## [1.25.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.24.0...x402-sponsor-relay-v1.25.0) (2026-03-27)


### Features

* sequence-aware nonce dispatch (gin rummy model) ([#248](https://github.com/aibtcdev/x402-sponsor-relay/issues/248)) ([7eceab2](https://github.com/aibtcdev/x402-sponsor-relay/commit/7eceab27e94152e8464860c2f9990b8739fa8d82))

## [1.24.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.23.1...x402-sponsor-relay-v1.24.0) (2026-03-27)


### Features

* improve nonce pool resilience under burst traffic ([#242](https://github.com/aibtcdev/x402-sponsor-relay/issues/242)) ([e9ba970](https://github.com/aibtcdev/x402-sponsor-relay/commit/e9ba9703a55f764679ab88c24039b17977328bbd))
* nonce pool hardening — malformed payload rejection, dispatch queue, agent queue management ([#247](https://github.com/aibtcdev/x402-sponsor-relay/issues/247)) ([7248f2b](https://github.com/aibtcdev/x402-sponsor-relay/commit/7248f2baac053d3ce05f588d3b057b94ad59951e))

## [1.23.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.23.0...x402-sponsor-relay-v1.23.1) (2026-03-26)


### Bug Fixes

* stale conflict state — auto-clear, health degradation, admin reset ([#239](https://github.com/aibtcdev/x402-sponsor-relay/issues/239)) ([6c3efd6](https://github.com/aibtcdev/x402-sponsor-relay/commit/6c3efd6335381f49314bc819a384dc695ea0a53f)), closes [#238](https://github.com/aibtcdev/x402-sponsor-relay/issues/238)

## [1.23.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.22.2...x402-sponsor-relay-v1.23.0) (2026-03-26)


### Features

* circuit breaker gate before nonce assignment ([#226](https://github.com/aibtcdev/x402-sponsor-relay/issues/226)) ([#227](https://github.com/aibtcdev/x402-sponsor-relay/issues/227)) ([d8aab0b](https://github.com/aibtcdev/x402-sponsor-relay/commit/d8aab0b6341c286259f8a5f3db29b6fa17755862))
* **nonce:** per-wallet gap-fill admin endpoint ([#222](https://github.com/aibtcdev/x402-sponsor-relay/issues/222)) ([75d7136](https://github.com/aibtcdev/x402-sponsor-relay/commit/75d71364bde4958b4bef04a797f0e4efb425ea10))
* observable nonce state and degraded health signal ([#229](https://github.com/aibtcdev/x402-sponsor-relay/issues/229)) ([#231](https://github.com/aibtcdev/x402-sponsor-relay/issues/231)) ([0868b97](https://github.com/aibtcdev/x402-sponsor-relay/commit/0868b973e06eb0e34a582e8917cfa6994cc5fbc8))
* **queue:** RPC gateway, payment queue, sender nonce cache, chainhook webhook ([#228](https://github.com/aibtcdev/x402-sponsor-relay/issues/228)) ([671c6ae](https://github.com/aibtcdev/x402-sponsor-relay/commit/671c6aeee6211c960ebc4f4749a4eaef722400c4))


### Bug Fixes

* nonce cascade — queue guard, in-flight dedup, settle retry ([#237](https://github.com/aibtcdev/x402-sponsor-relay/issues/237)) ([7b2aee1](https://github.com/aibtcdev/x402-sponsor-relay/commit/7b2aee1462a07db55105184ffb911c72c219e6fb))
* **sponsor:** stop double-encoding sender address ([#225](https://github.com/aibtcdev/x402-sponsor-relay/issues/225)) ([863cea7](https://github.com/aibtcdev/x402-sponsor-relay/commit/863cea7a4f32b9bc57f53cfed5a0337bb1f54c9c))

## [1.22.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.22.1...x402-sponsor-relay-v1.22.2) (2026-03-25)


### Bug Fixes

* **nonce-do:** guard stale reconciliation against in-flight nonces ([#215](https://github.com/aibtcdev/x402-sponsor-relay/issues/215)) ([8296e49](https://github.com/aibtcdev/x402-sponsor-relay/commit/8296e495e2bb87e5da57c5093dd11c92721897f6))
* **nonce:** count in-flight nonces correctly, make TooMuchChaining retryable ([#219](https://github.com/aibtcdev/x402-sponsor-relay/issues/219)) ([5fa6a9b](https://github.com/aibtcdev/x402-sponsor-relay/commit/5fa6a9bb4950262394938693d9874e7d7adba54e))

## [1.22.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.22.0...x402-sponsor-relay-v1.22.1) (2026-03-24)


### Bug Fixes

* **sponsor:** add broadcast retry with backoff and raw response logging ([#212](https://github.com/aibtcdev/x402-sponsor-relay/issues/212)) ([bc0e49f](https://github.com/aibtcdev/x402-sponsor-relay/commit/bc0e49f4b8252af2f0920943557dd6ecf8cda068))

## [1.22.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.21.1...x402-sponsor-relay-v1.22.0) (2026-03-24)


### Features

* increase sponsor wallet pool from 5 to 10 ([#209](https://github.com/aibtcdev/x402-sponsor-relay/issues/209)) ([0ce4475](https://github.com/aibtcdev/x402-sponsor-relay/commit/0ce44757198761573837cd5df428b1f399dcdd54))
* **settle:** auto-detect and sponsor transactions with empty sponsor auth ([#205](https://github.com/aibtcdev/x402-sponsor-relay/issues/205)) ([f0fe7ce](https://github.com/aibtcdev/x402-sponsor-relay/commit/f0fe7ce4382477b3630f48afb000f650b938744c))
* **settle:** return after broadcast, add GET /settle/status/:txid ([#208](https://github.com/aibtcdev/x402-sponsor-relay/issues/208)) ([a2fa247](https://github.com/aibtcdev/x402-sponsor-relay/commit/a2fa247beb8e94b0469a2e068060f85313fbd893))

## [1.21.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.21.0...x402-sponsor-relay-v1.21.1) (2026-03-24)


### Bug Fixes

* enrich SignatureValidation broadcast rejection with diagnostic hints ([#200](https://github.com/aibtcdev/x402-sponsor-relay/issues/200)) ([697a563](https://github.com/aibtcdev/x402-sponsor-relay/commit/697a56347d8dae3f8ad45960c1dc5310d397f827))

## [1.21.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.20.2...x402-sponsor-relay-v1.21.0) (2026-03-23)


### Features

* **health:** add effectiveCapacity and poolStatus to nonce health ([#192](https://github.com/aibtcdev/x402-sponsor-relay/issues/192)) ([7896aea](https://github.com/aibtcdev/x402-sponsor-relay/commit/7896aea07351887a6c469408e7cbc962945debfc))


### Bug Fixes

* headroom-aware wallet selection + soft-reject + LOW_HEADROOM propagation ([48c4ff5](https://github.com/aibtcdev/x402-sponsor-relay/commit/48c4ff56d9f588534a10721e55102d458e13c2de)), closes [#193](https://github.com/aibtcdev/x402-sponsor-relay/issues/193)

## [1.20.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.20.1...x402-sponsor-relay-v1.20.2) (2026-03-22)


### Bug Fixes

* **nonce-do:** add recovery path for conflict nonces ([#188](https://github.com/aibtcdev/x402-sponsor-relay/issues/188)) ([44df333](https://github.com/aibtcdev/x402-sponsor-relay/commit/44df3336ff202456cbd69c3e06f1bc47fe4d233e))
* **nonce-do:** prevent circuit breaker latch on transient Hiro gap reports ([#182](https://github.com/aibtcdev/x402-sponsor-relay/issues/182)) ([75a82b3](https://github.com/aibtcdev/x402-sponsor-relay/commit/75a82b32e31cdf6659532392651c1cf3d394ab09))
* **nonce-do:** resolve RBF broadcast failures for stuck wallets ([2f36e53](https://github.com/aibtcdev/x402-sponsor-relay/commit/2f36e539dc1b01f2447e27df0148e54387a50307)), closes [#184](https://github.com/aibtcdev/x402-sponsor-relay/issues/184)

## [1.20.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.20.0...x402-sponsor-relay-v1.20.1) (2026-03-19)


### Bug Fixes

* surface client-side broadcast rejections as actionable 4xx errors ([#177](https://github.com/aibtcdev/x402-sponsor-relay/issues/177)) ([6247560](https://github.com/aibtcdev/x402-sponsor-relay/commit/6247560d6fd665676adb114743707e850bb40720))

## [1.20.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.19.0...x402-sponsor-relay-v1.20.0) (2026-03-13)


### Features

* support self-pay (non-sponsored) transaction settlement (closes [#128](https://github.com/aibtcdev/x402-sponsor-relay/issues/128)) ([f18d653](https://github.com/aibtcdev/x402-sponsor-relay/commit/f18d65389e80e6718890d5eb834b50665b4ec567))

## [1.19.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.18.0...x402-sponsor-relay-v1.19.0) (2026-03-12)


### Features

* production hardening — stuck-tx RBF and broadcast failover ([#158](https://github.com/aibtcdev/x402-sponsor-relay/issues/158)) ([7f96850](https://github.com/aibtcdev/x402-sponsor-relay/commit/7f96850a7d9e85d836a714cad258b0145065a378))

## [1.18.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.17.4...x402-sponsor-relay-v1.18.0) (2026-03-12)


### Features

* **health:** surface nonce pool state in /health endpoint ([15b1424](https://github.com/aibtcdev/x402-sponsor-relay/commit/15b14245aa50588cfd21cc28b5875098d9bf51ba))


### Bug Fixes

* **nonce:** increase NONCE_CONFLICT retry backoff from 1s to 30s ([a89e641](https://github.com/aibtcdev/x402-sponsor-relay/commit/a89e641b8c0b169d71115f46c334331fe5fe6268))

## [1.17.4](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.17.3...x402-sponsor-relay-v1.17.4) (2026-03-09)


### Bug Fixes

* clear lastBroadcastError on successful broadcast retry ([#149](https://github.com/aibtcdev/x402-sponsor-relay/issues/149)) ([c57b21b](https://github.com/aibtcdev/x402-sponsor-relay/commit/c57b21b4cc689d6ef7ecc4d6917ce20590e86b69)), closes [#147](https://github.com/aibtcdev/x402-sponsor-relay/issues/147)

## [1.17.3](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.17.2...x402-sponsor-relay-v1.17.3) (2026-03-04)


### Bug Fixes

* handle settlement timeout with retry and partial success ([#143](https://github.com/aibtcdev/x402-sponsor-relay/issues/143)) ([#145](https://github.com/aibtcdev/x402-sponsor-relay/issues/145)) ([3429905](https://github.com/aibtcdev/x402-sponsor-relay/commit/3429905d640a1b0fe7c16b6b00c412dedb505625))
* make token_transfer tier optional in Hiro fee estimation ([#144](https://github.com/aibtcdev/x402-sponsor-relay/issues/144)) ([9c4cc28](https://github.com/aibtcdev/x402-sponsor-relay/commit/9c4cc28f3630b9c3d1fda84fbfba88c46e46673a))

## [1.17.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.17.1...x402-sponsor-relay-v1.17.2) (2026-03-03)


### Bug Fixes

* improve error messages and nonce pool cascade recovery ([#140](https://github.com/aibtcdev/x402-sponsor-relay/issues/140)) ([4041831](https://github.com/aibtcdev/x402-sponsor-relay/commit/40418319cabb466f40fc346738f396e6cc572060))

## [1.17.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.17.0...x402-sponsor-relay-v1.17.1) (2026-03-02)


### Bug Fixes

* **btc-verify:** remove varint prepend from bip322TaggedHash ([#136](https://github.com/aibtcdev/x402-sponsor-relay/issues/136)) ([a786300](https://github.com/aibtcdev/x402-sponsor-relay/commit/a7863009e49c95c9bc038c49247f8406bb0a368a))

## [1.17.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.16.1...x402-sponsor-relay-v1.17.0) (2026-02-27)


### Features

* **x402-v2:** payment-identifier extension for client-controlled idempotency ([#133](https://github.com/aibtcdev/x402-sponsor-relay/issues/133)) ([3368ddc](https://github.com/aibtcdev/x402-sponsor-relay/commit/3368ddcd7e9c2f9bd16f80cbd2b7e3e1186b9ab0))

## [1.16.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.16.0...x402-sponsor-relay-v1.16.1) (2026-02-27)


### Bug Fixes

* **resilience:** burst-resilience — transient drop handling and dynamic fees ([#131](https://github.com/aibtcdev/x402-sponsor-relay/issues/131)) ([131cded](https://github.com/aibtcdev/x402-sponsor-relay/commit/131cded91de2bec667ed9de12421286a439becb4))

## [1.16.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.15.2...x402-sponsor-relay-v1.16.0) (2026-02-27)


### Features

* **stats:** dashboard stats overhaul — accurate metrics and new signals ([#129](https://github.com/aibtcdev/x402-sponsor-relay/issues/129)) ([de52b8d](https://github.com/aibtcdev/x402-sponsor-relay/commit/de52b8d99a2d54a889d993b5363a785becf3748d))

## [1.15.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.15.1...x402-sponsor-relay-v1.15.2) (2026-02-26)


### Bug Fixes

* **diagnostics:** reduce error noise for expected failures ([#127](https://github.com/aibtcdev/x402-sponsor-relay/issues/127)) ([f7c84f4](https://github.com/aibtcdev/x402-sponsor-relay/commit/f7c84f4d72eed5dd351670878c5d428763f9fda7))
* **resilience:** broadcast retry and stuck-nonce auto-recovery ([#125](https://github.com/aibtcdev/x402-sponsor-relay/issues/125)) ([72496c7](https://github.com/aibtcdev/x402-sponsor-relay/commit/72496c7a3359fb3a953aab9f2a625b05c94f53bf))

## [1.15.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.15.0...x402-sponsor-relay-v1.15.1) (2026-02-26)


### Bug Fixes

* **settlement:** relax testnet sBTC matching and DRY token dispatch ([#123](https://github.com/aibtcdev/x402-sponsor-relay/issues/123)) ([488ffd1](https://github.com/aibtcdev/x402-sponsor-relay/commit/488ffd1208c5dbd5b888ac6e6b6220141aab8302))

## [1.15.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.14.1...x402-sponsor-relay-v1.15.0) (2026-02-24)


### Features

* **btc-verify:** add BIP-322 support and migrate to pure JS crypto ([#118](https://github.com/aibtcdev/x402-sponsor-relay/issues/118)) ([dfe252b](https://github.com/aibtcdev/x402-sponsor-relay/commit/dfe252b4d63cb27a86ea455bb0f8afeafc799d92))

## [1.14.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.14.0...x402-sponsor-relay-v1.14.1) (2026-02-23)


### Bug Fixes

* **settlement:** pass maxTimeoutSeconds through to broadcastAndConfirm ([88354d7](https://github.com/aibtcdev/x402-sponsor-relay/commit/88354d7b0ea78e8f8ee13ddf6b9e7ea48a9462a7)), closes [#105](https://github.com/aibtcdev/x402-sponsor-relay/issues/105)
* **settlement:** pass maxTimeoutSeconds through to broadcastAndConfirm ([#106](https://github.com/aibtcdev/x402-sponsor-relay/issues/106)) ([88354d7](https://github.com/aibtcdev/x402-sponsor-relay/commit/88354d7b0ea78e8f8ee13ddf6b9e7ea48a9462a7))
* **settle:** silence BadNonce burst noise and relay error audit ([#117](https://github.com/aibtcdev/x402-sponsor-relay/issues/117)) ([a508266](https://github.com/aibtcdev/x402-sponsor-relay/commit/a508266ecd0b2164a897dd70578881da7591472c))

## [1.14.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.13.1...x402-sponsor-relay-v1.14.0) (2026-02-22)


### Features

* **settlement:** support Circle USDCx contract alongside Aave aeUSDC ([60b0788](https://github.com/aibtcdev/x402-sponsor-relay/commit/60b0788115d9147ab74177712094a876a730eb67))
* **settlement:** support Circle USDCx contract alongside Aave aeUSDC ([#102](https://github.com/aibtcdev/x402-sponsor-relay/issues/102)) ([60b0788](https://github.com/aibtcdev/x402-sponsor-relay/commit/60b0788115d9147ab74177712094a876a730eb67))

## [1.13.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.13.0...x402-sponsor-relay-v1.13.1) (2026-02-22)


### Bug Fixes

* **nonce-do:** evict stale nonces on assign and alarm to prevent BadNonce conflicts ([#100](https://github.com/aibtcdev/x402-sponsor-relay/issues/100)) ([dad3c17](https://github.com/aibtcdev/x402-sponsor-relay/commit/dad3c17454a98ec1583ae14af93b61a364f3e8cb))
* **services:** increase Hiro API timeouts and improve fee fallback resilience ([5e2cf66](https://github.com/aibtcdev/x402-sponsor-relay/commit/5e2cf6639c0e8e704fa264f05ca1b6ca0708b3b2))
* **services:** increase Hiro API timeouts and improve fee fallback resilience ([#103](https://github.com/aibtcdev/x402-sponsor-relay/issues/103)) ([5e2cf66](https://github.com/aibtcdev/x402-sponsor-relay/commit/5e2cf6639c0e8e704fa264f05ca1b6ca0708b3b2))

## [1.13.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/x402-sponsor-relay-v1.12.2...x402-sponsor-relay-v1.13.0) (2026-02-21)


### Features

* add fee estimation endpoint with per-type clamps ([#34](https://github.com/aibtcdev/x402-sponsor-relay/issues/34)) ([86f9f52](https://github.com/aibtcdev/x402-sponsor-relay/commit/86f9f52b456360babe8dfa55a6266f395be3db73))
* add general transaction sponsorship with API key authentication ([#24](https://github.com/aibtcdev/x402-sponsor-relay/issues/24)) ([9cf4144](https://github.com/aibtcdev/x402-sponsor-relay/commit/9cf41444f3eccd0ad107cac7461e92fe926df192))
* add programmatic API key provisioning via BTC signature ([#31](https://github.com/aibtcdev/x402-sponsor-relay/issues/31)) ([a6b5bcc](https://github.com/aibtcdev/x402-sponsor-relay/commit/a6b5bcc5898bed3da8a96db4414cbd7120adea81))
* add public dashboard for relay statistics ([#10](https://github.com/aibtcdev/x402-sponsor-relay/issues/10)) ([54cc46f](https://github.com/aibtcdev/x402-sponsor-relay/commit/54cc46f798071e20d4de1838b8152dcfe0ab7202))
* add SIP-018 signature verification for agent authentication ([#38](https://github.com/aibtcdev/x402-sponsor-relay/issues/38)) ([e3aaf44](https://github.com/aibtcdev/x402-sponsor-relay/commit/e3aaf44334d29af1676637fdba5671ad5ed56e11))
* add structured error responses and fee tracking ([#13](https://github.com/aibtcdev/x402-sponsor-relay/issues/13)) ([9b6dba1](https://github.com/aibtcdev/x402-sponsor-relay/commit/9b6dba15f1d66da2a8bda4ea5d4890934a1febde))
* add test script for relay endpoint ([55d1871](https://github.com/aibtcdev/x402-sponsor-relay/commit/55d18717d3ddc7428f92092452c304609c640b31))
* add x402 V2 facilitator API (settle, verify, supported) ([#50](https://github.com/aibtcdev/x402-sponsor-relay/issues/50)) ([991e698](https://github.com/aibtcdev/x402-sponsor-relay/commit/991e6989edec35e6187b9cc0348c0a8e3a99c9cb))
* **dashboard:** apply AIBTC branding ([#11](https://github.com/aibtcdev/x402-sponsor-relay/issues/11)) ([556afee](https://github.com/aibtcdev/x402-sponsor-relay/commit/556afeec72dfc3ecee5ee9d6aa325021dc7e25fd))
* **dashboard:** local timezone + per-transaction log ([#65](https://github.com/aibtcdev/x402-sponsor-relay/issues/65)) ([c090ab5](https://github.com/aibtcdev/x402-sponsor-relay/commit/c090ab55658ee11f6b135b6c302bf4983ca4833d))
* **discovery:** add AX discovery chain for AI agent onboarding ([#42](https://github.com/aibtcdev/x402-sponsor-relay/issues/42)) ([d1185af](https://github.com/aibtcdev/x402-sponsor-relay/commit/d1185afc49028e57e393dcd98e3eb912440fe5a2))
* implement sponsor relay endpoint ([3f0c16f](https://github.com/aibtcdev/x402-sponsor-relay/commit/3f0c16fa29f13b4785bd3fa3bdad08a8c4b71b38))
* initial scaffolding for x402 sponsor relay ([06870e2](https://github.com/aibtcdev/x402-sponsor-relay/commit/06870e246a7065f496a195fb3ca3f172a042cdec))
* integrate facilitator settle endpoint for payment verification ([#4](https://github.com/aibtcdev/x402-sponsor-relay/issues/4)) ([59b6a78](https://github.com/aibtcdev/x402-sponsor-relay/commit/59b6a78d271ec32640a4e598ea1fe0e89c4b50b4))
* native settlement replaces external facilitator ([994462b](https://github.com/aibtcdev/x402-sponsor-relay/commit/994462b53bd1f45abb59a0a4e1ea4247642b9271))
* nonce gap detection and self-healing recovery ([#67](https://github.com/aibtcdev/x402-sponsor-relay/issues/67)) ([d28ea6d](https://github.com/aibtcdev/x402-sponsor-relay/commit/d28ea6d61f395657ae2101dac06a0bd0d4aa8efd))
* nonce mastery — self-healing gaps, dedup liveness, chaining pressure ([#77](https://github.com/aibtcdev/x402-sponsor-relay/issues/77)) ([5d3f0c0](https://github.com/aibtcdev/x402-sponsor-relay/commit/5d3f0c0d0a5ef2abe8bcf031a7a9df137f954dbb))
* nonce reservation pool, multi-wallet rotation, and wallet monitoring ([#74](https://github.com/aibtcdev/x402-sponsor-relay/issues/74)) ([5c0fb22](https://github.com/aibtcdev/x402-sponsor-relay/commit/5c0fb22ea0c8e5cc488a1c7d50da1eb49c089ae6))
* read agent credentials from env in test script ([#3](https://github.com/aibtcdev/x402-sponsor-relay/issues/3)) ([fec43bc](https://github.com/aibtcdev/x402-sponsor-relay/commit/fec43bc315d600b1d42d49e13192ecee6fe2df0e))
* relay-as-server architecture with payment receipts ([#27](https://github.com/aibtcdev/x402-sponsor-relay/issues/27)) ([1091808](https://github.com/aibtcdev/x402-sponsor-relay/commit/1091808217c543d55640d8da4e25d147e94ed6ef))


### Bug Fixes

* add KV → StatsDO backfill for dashboard stats recovery ([#72](https://github.com/aibtcdev/x402-sponsor-relay/issues/72)) ([c5edfe4](https://github.com/aibtcdev/x402-sponsor-relay/commit/c5edfe4498b4bd40e6542e9bcb55cb0d1902000d))
* align receipt TTL, add USDCx validation, remove backfill endpoint ([#87](https://github.com/aibtcdev/x402-sponsor-relay/issues/87)) ([a3e11c8](https://github.com/aibtcdev/x402-sponsor-relay/commit/a3e11c8f64ec07b6b30836f6e21a6cbc8f5012ad))
* apply AIBTC brand guidelines to dashboard UI ([#21](https://github.com/aibtcdev/x402-sponsor-relay/issues/21)) ([dbdc712](https://github.com/aibtcdev/x402-sponsor-relay/commit/dbdc712d267ec045572f488a582e5fb3c51ca5db)), closes [#20](https://github.com/aibtcdev/x402-sponsor-relay/issues/20)
* capture generateNewAccount return value for wallet derivation ([#80](https://github.com/aibtcdev/x402-sponsor-relay/issues/80)) ([4db3929](https://github.com/aibtcdev/x402-sponsor-relay/commit/4db3929a6001d8fbdab3b68ec2d4d9236e54f15c)), closes [#79](https://github.com/aibtcdev/x402-sponsor-relay/issues/79)
* dashboard accuracy, performance, and dead code cleanup ([#58](https://github.com/aibtcdev/x402-sponsor-relay/issues/58)) ([25b6ab4](https://github.com/aibtcdev/x402-sponsor-relay/commit/25b6ab42bf1aaccb74519be7c377bfeeef07bcab))
* **dashboard:** resolve all code review findings ([#60](https://github.com/aibtcdev/x402-sponsor-relay/issues/60)) ([aef5f9c](https://github.com/aibtcdev/x402-sponsor-relay/commit/aef5f9cf9cb7e60c6f8aaf6dea7c7a9f293d1f06))
* detect wallet address changes and reinitialize stale nonce pools ([#85](https://github.com/aibtcdev/x402-sponsor-relay/issues/85)) ([b37cd0e](https://github.com/aibtcdev/x402-sponsor-relay/commit/b37cd0ec1e866729884876898f85aaa7c5a45fb2))
* **nonce-do:** eliminate nonce conflicts via resync overlap fix and defense guards ([#99](https://github.com/aibtcdev/x402-sponsor-relay/issues/99)) ([c2ec5eb](https://github.com/aibtcdev/x402-sponsor-relay/commit/c2ec5ebe1869f72989efb88ec70932d63164b68f))
* **nonce-do:** improve observability — null defaults, gap-fill fees, structured logging ([#94](https://github.com/aibtcdev/x402-sponsor-relay/issues/94)) ([cd35898](https://github.com/aibtcdev/x402-sponsor-relay/commit/cd3589836acd316df4eb2653897682da276ac5f1))
* **nonce-do:** refill depleted pools and extend resync/reset to all wallets ([#90](https://github.com/aibtcdev/x402-sponsor-relay/issues/90)) ([0d38eaf](https://github.com/aibtcdev/x402-sponsor-relay/commit/0d38eaf87e8d55b61de04322d08af00c408b2087))
* production hardening — nonce fail-fast, StatsDO, BTC provision errors ([#70](https://github.com/aibtcdev/x402-sponsor-relay/issues/70)) ([cb986a7](https://github.com/aibtcdev/x402-sponsor-relay/commit/cb986a7891f72590b643627ad1fc536a58e65cf6))
* **relay:** release nonce on verify failure to prevent pool leak ([#98](https://github.com/aibtcdev/x402-sponsor-relay/issues/98)) ([841b784](https://github.com/aibtcdev/x402-sponsor-relay/commit/841b784f023f7611c66bfda90d57c868de5fdff3))
* remove release-type input so release-please uses config file ([#88](https://github.com/aibtcdev/x402-sponsor-relay/issues/88)) ([86c634f](https://github.com/aibtcdev/x402-sponsor-relay/commit/86c634f24902a15c595c6fff3c2ce5d1be1e9b9f))
* resolve Hiro API rate limiting cascading failures ([#41](https://github.com/aibtcdev/x402-sponsor-relay/issues/41)) ([251ffc8](https://github.com/aibtcdev/x402-sponsor-relay/commit/251ffc84f3454696d65fab0285257248d7c0de48))
* **stats-do:** compute overview totals from rolling 24h hourly sums ([#97](https://github.com/aibtcdev/x402-sponsor-relay/issues/97)) ([dd0570d](https://github.com/aibtcdev/x402-sponsor-relay/commit/dd0570d4af00a73c77b8b417148c30efde89e5ab)), closes [#96](https://github.com/aibtcdev/x402-sponsor-relay/issues/96)
* update facilitator URL to stacksx402.com ([#2](https://github.com/aibtcdev/x402-sponsor-relay/issues/2)) ([8ccadd8](https://github.com/aibtcdev/x402-sponsor-relay/commit/8ccadd872be21aa974a635ce6b7f1334f8915e1d))
* update serialize() calls for stacks.js v7 compatibility ([#12](https://github.com/aibtcdev/x402-sponsor-relay/issues/12)) ([1619570](https://github.com/aibtcdev/x402-sponsor-relay/commit/1619570710459bbb0dc60f4516d8b1e9d1d9377e))
* update service bindings to match worker-logs env names ([389ff85](https://github.com/aibtcdev/x402-sponsor-relay/commit/389ff85146048536e38a1804b428901aef4ef7fd))
* use valid AIBTC recipient addresses in test script ([#15](https://github.com/aibtcdev/x402-sponsor-relay/issues/15)) ([42547dc](https://github.com/aibtcdev/x402-sponsor-relay/commit/42547dcd2f507a1b83141fbf035984566b987bf7))
* **version:** sync version.ts with package.json (1.4.0) ([#36](https://github.com/aibtcdev/x402-sponsor-relay/issues/36)) ([de2edf7](https://github.com/aibtcdev/x402-sponsor-relay/commit/de2edf72b0ae13c8549b52a6e2ece2c97589645b))

## [1.12.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.12.1...v1.12.2) (2026-02-20)


### Bug Fixes

* detect wallet address changes and reinitialize stale nonce pools ([#85](https://github.com/aibtcdev/x402-sponsor-relay/issues/85)) ([b37cd0e](https://github.com/aibtcdev/x402-sponsor-relay/commit/b37cd0ec1e866729884876898f85aaa7c5a45fb2))

## [1.12.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.12.0...v1.12.1) (2026-02-20)


### Bug Fixes

* capture generateNewAccount return value for wallet derivation ([#80](https://github.com/aibtcdev/x402-sponsor-relay/issues/80)) ([4db3929](https://github.com/aibtcdev/x402-sponsor-relay/commit/4db3929a6001d8fbdab3b68ec2d4d9236e54f15c)), closes [#79](https://github.com/aibtcdev/x402-sponsor-relay/issues/79)

## [1.12.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.11.0...v1.12.0) (2026-02-20)


### Features

* nonce mastery — self-healing gaps, dedup liveness, chaining pressure ([#77](https://github.com/aibtcdev/x402-sponsor-relay/issues/77)) ([5d3f0c0](https://github.com/aibtcdev/x402-sponsor-relay/commit/5d3f0c0d0a5ef2abe8bcf031a7a9df137f954dbb))

## [1.11.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.10.1...v1.11.0) (2026-02-20)


### Features

* nonce reservation pool, multi-wallet rotation, and wallet monitoring ([#74](https://github.com/aibtcdev/x402-sponsor-relay/issues/74)) ([5c0fb22](https://github.com/aibtcdev/x402-sponsor-relay/commit/5c0fb22ea0c8e5cc488a1c7d50da1eb49c089ae6))


### Bug Fixes

* add KV → StatsDO backfill for dashboard stats recovery ([#72](https://github.com/aibtcdev/x402-sponsor-relay/issues/72)) ([c5edfe4](https://github.com/aibtcdev/x402-sponsor-relay/commit/c5edfe4498b4bd40e6542e9bcb55cb0d1902000d))

## [1.10.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.10.0...v1.10.1) (2026-02-20)


### Bug Fixes

* production hardening — nonce fail-fast, StatsDO, BTC provision errors ([#70](https://github.com/aibtcdev/x402-sponsor-relay/issues/70)) ([cb986a7](https://github.com/aibtcdev/x402-sponsor-relay/commit/cb986a7891f72590b643627ad1fc536a58e65cf6))

## [1.10.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.9.0...v1.10.0) (2026-02-20)


### Features

* nonce gap detection and self-healing recovery ([#67](https://github.com/aibtcdev/x402-sponsor-relay/issues/67)) ([d28ea6d](https://github.com/aibtcdev/x402-sponsor-relay/commit/d28ea6d61f395657ae2101dac06a0bd0d4aa8efd))

## [1.9.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.8.2...v1.9.0) (2026-02-20)


### Features

* **dashboard:** local timezone + per-transaction log ([#65](https://github.com/aibtcdev/x402-sponsor-relay/issues/65)) ([c090ab5](https://github.com/aibtcdev/x402-sponsor-relay/commit/c090ab55658ee11f6b135b6c302bf4983ca4833d))

## [1.8.2](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.8.1...v1.8.2) (2026-02-18)


### Bug Fixes

* **dashboard:** resolve all code review findings ([#60](https://github.com/aibtcdev/x402-sponsor-relay/issues/60)) ([aef5f9c](https://github.com/aibtcdev/x402-sponsor-relay/commit/aef5f9cf9cb7e60c6f8aaf6dea7c7a9f293d1f06))

## [1.8.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.8.0...v1.8.1) (2026-02-18)


### Bug Fixes

* dashboard accuracy, performance, and dead code cleanup ([#58](https://github.com/aibtcdev/x402-sponsor-relay/issues/58)) ([25b6ab4](https://github.com/aibtcdev/x402-sponsor-relay/commit/25b6ab42bf1aaccb74519be7c377bfeeef07bcab))

## [1.8.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.7.0...v1.8.0) (2026-02-18)


### Features

* add x402 V2 facilitator API (settle, verify, supported) ([#50](https://github.com/aibtcdev/x402-sponsor-relay/issues/50)) ([991e698](https://github.com/aibtcdev/x402-sponsor-relay/commit/991e6989edec35e6187b9cc0348c0a8e3a99c9cb))

## [1.7.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.6.0...v1.7.0) (2026-02-17)


### Features

* native settlement replaces external facilitator ([994462b](https://github.com/aibtcdev/x402-sponsor-relay/commit/994462b53bd1f45abb59a0a4e1ea4247642b9271))

## [1.6.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.5.0...v1.6.0) (2026-02-17)


### Features

* **discovery:** add AX discovery chain for AI agent onboarding ([#42](https://github.com/aibtcdev/x402-sponsor-relay/issues/42)) ([d1185af](https://github.com/aibtcdev/x402-sponsor-relay/commit/d1185afc49028e57e393dcd98e3eb912440fe5a2))


### Bug Fixes

* resolve Hiro API rate limiting cascading failures ([#41](https://github.com/aibtcdev/x402-sponsor-relay/issues/41)) ([251ffc8](https://github.com/aibtcdev/x402-sponsor-relay/commit/251ffc84f3454696d65fab0285257248d7c0de48))

## [1.5.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.4.1...v1.5.0) (2026-02-16)


### Features

* add SIP-018 signature verification for agent authentication ([#38](https://github.com/aibtcdev/x402-sponsor-relay/issues/38)) ([e3aaf44](https://github.com/aibtcdev/x402-sponsor-relay/commit/e3aaf44334d29af1676637fdba5671ad5ed56e11))

## [1.4.1](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.4.0...v1.4.1) (2026-02-14)


### Bug Fixes

* **version:** sync version.ts with package.json (1.4.0) ([#36](https://github.com/aibtcdev/x402-sponsor-relay/issues/36)) ([de2edf7](https://github.com/aibtcdev/x402-sponsor-relay/commit/de2edf72b0ae13c8549b52a6e2ece2c97589645b))

## [1.4.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.3.0...v1.4.0) (2026-02-13)


### Features

* add fee estimation endpoint with per-type clamps ([#34](https://github.com/aibtcdev/x402-sponsor-relay/issues/34)) ([86f9f52](https://github.com/aibtcdev/x402-sponsor-relay/commit/86f9f52b456360babe8dfa55a6266f395be3db73))

## [1.3.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.2.0...v1.3.0) (2026-02-12)


### Features

* add programmatic API key provisioning via BTC signature ([#31](https://github.com/aibtcdev/x402-sponsor-relay/issues/31)) ([a6b5bcc](https://github.com/aibtcdev/x402-sponsor-relay/commit/a6b5bcc5898bed3da8a96db4414cbd7120adea81))

## [1.2.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.1.0...v1.2.0) (2026-02-12)


### Features

* relay-as-server architecture with payment receipts ([#27](https://github.com/aibtcdev/x402-sponsor-relay/issues/27)) ([1091808](https://github.com/aibtcdev/x402-sponsor-relay/commit/1091808217c543d55640d8da4e25d147e94ed6ef))

## [1.1.0](https://github.com/aibtcdev/x402-sponsor-relay/compare/v1.0.0...v1.1.0) (2026-02-12)


### Features

* add general transaction sponsorship with API key authentication ([#24](https://github.com/aibtcdev/x402-sponsor-relay/issues/24)) ([9cf4144](https://github.com/aibtcdev/x402-sponsor-relay/commit/9cf41444f3eccd0ad107cac7461e92fe926df192))


### Bug Fixes

* apply AIBTC brand guidelines to dashboard UI ([#21](https://github.com/aibtcdev/x402-sponsor-relay/issues/21)) ([dbdc712](https://github.com/aibtcdev/x402-sponsor-relay/commit/dbdc712d267ec045572f488a582e5fb3c51ca5db)), closes [#20](https://github.com/aibtcdev/x402-sponsor-relay/issues/20)

## 1.0.0 (2026-01-23)


### Features

* add public dashboard for relay statistics ([#10](https://github.com/aibtcdev/x402-sponsor-relay/issues/10)) ([54cc46f](https://github.com/aibtcdev/x402-sponsor-relay/commit/54cc46f798071e20d4de1838b8152dcfe0ab7202))
* add structured error responses and fee tracking ([#13](https://github.com/aibtcdev/x402-sponsor-relay/issues/13)) ([9b6dba1](https://github.com/aibtcdev/x402-sponsor-relay/commit/9b6dba15f1d66da2a8bda4ea5d4890934a1febde))
* add test script for relay endpoint ([55d1871](https://github.com/aibtcdev/x402-sponsor-relay/commit/55d18717d3ddc7428f92092452c304609c640b31))
* **dashboard:** apply AIBTC branding ([#11](https://github.com/aibtcdev/x402-sponsor-relay/issues/11)) ([556afee](https://github.com/aibtcdev/x402-sponsor-relay/commit/556afeec72dfc3ecee5ee9d6aa325021dc7e25fd))
* implement sponsor relay endpoint ([3f0c16f](https://github.com/aibtcdev/x402-sponsor-relay/commit/3f0c16fa29f13b4785bd3fa3bdad08a8c4b71b38))
* initial scaffolding for x402 sponsor relay ([06870e2](https://github.com/aibtcdev/x402-sponsor-relay/commit/06870e246a7065f496a195fb3ca3f172a042cdec))
* integrate facilitator settle endpoint for payment verification ([#4](https://github.com/aibtcdev/x402-sponsor-relay/issues/4)) ([59b6a78](https://github.com/aibtcdev/x402-sponsor-relay/commit/59b6a78d271ec32640a4e598ea1fe0e89c4b50b4))
* read agent credentials from env in test script ([#3](https://github.com/aibtcdev/x402-sponsor-relay/issues/3)) ([fec43bc](https://github.com/aibtcdev/x402-sponsor-relay/commit/fec43bc315d600b1d42d49e13192ecee6fe2df0e))


### Bug Fixes

* update facilitator URL to stacksx402.com ([#2](https://github.com/aibtcdev/x402-sponsor-relay/issues/2)) ([8ccadd8](https://github.com/aibtcdev/x402-sponsor-relay/commit/8ccadd872be21aa974a635ce6b7f1334f8915e1d))
* update serialize() calls for stacks.js v7 compatibility ([#12](https://github.com/aibtcdev/x402-sponsor-relay/issues/12)) ([1619570](https://github.com/aibtcdev/x402-sponsor-relay/commit/1619570710459bbb0dc60f4516d8b1e9d1d9377e))
* update service bindings to match worker-logs env names ([389ff85](https://github.com/aibtcdev/x402-sponsor-relay/commit/389ff85146048536e38a1804b428901aef4ef7fd))
* use valid AIBTC recipient addresses in test script ([#15](https://github.com/aibtcdev/x402-sponsor-relay/issues/15)) ([42547dc](https://github.com/aibtcdev/x402-sponsor-relay/commit/42547dcd2f507a1b83141fbf035984566b987bf7))

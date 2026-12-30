# VAY DB

An embedded, partitioned JSON store for Node 24 using node:sqlite. Early preview. No dependencies or network listener.

## Quick start

    node cli.mjs put ./data 42 100 sales
    node cli.mjs get ./data 42
    node cli.mjs page ./data 20 - sales
    node cli.mjs select ./data "SELECT id,tag,body FROM records WHERE id=?" "[42]" 42
    node cli.mjs check ./data
    node cli.mjs backup ./data ./new-snapshot
    node cli.mjs remove ./data 42
    node --test test.mjs

Use JSON for the value. Quote it according to your shell. Restore by opening the verified snapshot directory.

## Host API

    import {VayDB} from './vay-db.mjs';
    const db = new VayDB('./data', {maxOpen:4,cacheKiB:1024});
    try {
      db.putMany([{id:'42',tag:'sales',value:{amount:100}}]);
      console.log(db.page({after:'41',limit:20,tag:'sales'}));
    } finally { db.close(); }

- IDs are decimal strings up to 9223372036854775807. Each million consecutive IDs maps to one SQLite file. The address range is not a tested capacity.
- A batch is atomic within one partition. Maximum 10,000 rows, 64 KiB JSON per value and 8 MiB total JSON. Only use JSON-compatible values. Keep exact large integers as strings.
- WAL, full synchronous writes, indexed tags, cached statements and LRU partition handles. cacheKiB is a per-connection SQLite target. Stats count handle reuse, not SQL result cache hits.
- Page scans enumerate partition names. Reads across files and multi-file backups have no global snapshot. Pause writes during backups and await completion before reusing the handle.
- query(sql, bindings, partitionKey, limit) requires readOnly mode. It accepts trusted SQLite SELECT queries on one partition, with up to 1,000 returned rows and integer columns as strings. SQL is not sandboxed. Bind values and keep SQL under host control.
- Use a private, trusted directory, filesystem permissions and external encryption where needed. No built-in authentication, encryption, replication or MySQL wire protocol. Node 24 labels SQLite experimental.

## Measurement

Run node bench.mjs with the VAY assets/design-packs/icon-index.json and extra-index.json paths. On one Windows run with Node 24.11, 12,408 icon records took 47.36 ms for batched writes and 128.27 ms for warm key lookups with name checks. The files occupied 2,691,072 bytes before closing. No distributed-scale or concurrent workload has been validated.

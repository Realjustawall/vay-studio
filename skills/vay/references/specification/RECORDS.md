# Typed records

`Db{slot,"name:type,..."}` requires an app identity declared by `A` and a free storage slot. Its earlier table-register index is used by `Ed{table,"Title","Description"}` and `Al{table,column,limit,"Label"}`. The latter accepts numeric columns and counts values at or below the limit.

| Field type | Value |
| --- | --- |
| `t` | Nonempty Unicode text |
| `q` | Nonnegative integer |
| `i` | Signed integer |
| `m` | Integer amount in the smallest monetary unit |
| `b` | Boolean |
| `d` | Calendar date in YYYY-MM-DD format |

An optional `?` suffix allows null. A unique `!` suffix requires uniqueness. Appending optional fields is the supported additive schema extension in the current record layer. Web tables use IndexedDB. Native tables use SQLite via the host. CLI table backup and restore operate on Windows native data. The current schema, limits, and validation are in [record-schema.mjs](../../src/record-schema.mjs). A complete VAY sample is [stock-ledger.vay](../../examples/stock-ledger.vay).

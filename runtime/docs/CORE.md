# VAY 0.23.0

- [Language instructions, themes, fonts, components and layout IDs](REFERENCE.md)
- [Canvas and source editing](CANVAS.md)
- [Interactive UI](INTERACTIVE-UI.md)
- [Native builds](NATIVE-BUILDS.md)
- [SQLite dashboard example](../examples/orders.mjs)

## Compiler and extensions

Run npm ci in VAY with Node 24. Generate an editable app and compile it to verified VAY bytecode or HTML.

```sh
node examples/orders.mjs orders.vay
node cli.mjs bytecode orders.vay orders.vayb
node cli.mjs build orders.vay --target web
node cli.mjs ui gallery canvas.html
node cli.mjs db list
```

The compiler checks bytecode by decoding it and comparing the resulting IR. Bytecode requires a compatible VAY runtime. Existing build targets retain their own capability checks.

Use trusted Node modules as extensions. Register them explicitly on the host. They run with the host's permissions. No plugin discovery or installation occurs when opening a VAY file.

```js
import {createCompiler} from './src/compiler.mjs';
const compiler = createCompiler([{
  api: 1, name: 'budget',
  transform: source => source.replace('APP_TITLE', 'Orders'),
  check(ir) { if (!ir) throw Error('Expected IR'); },
  emit({binary}) { return {bytes:binary.length}; }
}]);
const result = await compiler.compile('@A.Cn{}Ui{"metric","sales","APP_TITLE","42"}');
console.log(result.artifacts.get('budget'));
```

Each hook can be async. Transforms run in registration order before parsing. All checks finish before emission. Each check and emitter receives a separate IR copy. Throw to reject a build. compileFile(path) resolves project includes and formats the result before transforms. Use compile(source) for original source text. Pass an allowed capability array as the second argument inside an options object.

## Data adapters

The database API runs in a Node host at build time or on a backend. The example creates a static snapshot. It does not open a client connection in the generated application. Install optional packages in the current host directory with npm install followed by the package name. Credentials belong in server configuration. Bind user input as parameters. Only publish data intended for the audience.

```js
import {usingDatabase, dashboard} from './src/database.mjs';
const rows = await usingDatabase('postgres', process.env.DATABASE_URL,
  db => db.query('SELECT name AS label, count(*) AS value FROM orders WHERE region=$1 GROUP BY name LIMIT 32', ['West']));
console.log(dashboard(rows, 1210));
```

Call usingDatabase(kind, config, callback) to release the connection even if the callback throws. A fourth argument can supply a custom async factory returning query and close methods. dashboard accepts up to 32 label/value rows. Prefer a query limit. This API targets result sets, with no shared transaction or migration abstraction.

| ID | Package | Config | Query and bindings |
|---|---|---|---|
| sqlite | Built in | File path or :memory: | SQL with ? and array |
| pglite | @electric-sql/pglite | memory:// or directory | SQL with $1 and array |
| libsql | @libsql/client | url and optional authToken | SQL with ? and array |
| duckdb | @duckdb/node-api | File path or :memory: | SQL with ? and array |
| postgres | pg | Connection URL or pool options | SQL with $1 and array |
| cockroachdb | pg | PostgreSQL-compatible URL | SQL with $1 and array |
| mysql | mysql2 | Pool options | SQL with ? and array |
| mariadb | mariadb | Pool options | SQL with ? and array |
| mssql | mssql | Connection options | SQL with @name and object |
| oracle | oracledb | Connection options | SQL with :name and object, auto-commit |
| clickhouse | @clickhouse/client | Client options | SELECT with {name:Type} and object |
| cassandra | cassandra-driver | Client options | Prepared CQL with ? and array |
| mongodb | mongodb | URI including database | Collection name and filter, up to 1000 documents |
| redis | redis | Client options | Command and string arguments, native reply |
| neo4j | neo4j-driver | url, user and password | Cypher with $name and object |

SQLite, PGlite, libSQL and DuckDB were tested with parameterized in-memory queries. The other drivers were import-checked only. Verify each remote service with its own credentials before deployment. PGlite testing does not verify a PostgreSQL server.

## Canvas data components

Use bars for up to twelve comma-separated integers from 0 to 100. Steps, receipt and initials accept up to eight nonempty pipe-separated entries.

```vay
@A.
Cn{}
Ui{"bars","weekly","Weekly activity","28,45,38,72,54,93,76"}
Ui{"steps","pipeline","Deployment","Build|Test|Publish"}
Ui{"receipt","order","Order summary","Subtotal $48|Delivery $6|Total $54"}
Ui{"initials","team","Contributors","Sam|Alex|Robin"}
```

## VAY DB preview

[Standalone source and limits](https://github.com/Realjustawall/vay-db/tree/ab9bc7e7a0cec096cfa2bdd69349431453d9e57e)

Run from VAY with Node 24. This adapter runs on the host. A compiled dashboard contains a static snapshot.

    node cli.mjs db put ./orders 42 100 Orders
    node cli.mjs db get ./orders 42
    node cli.mjs db page ./orders 20 - Orders
    node cli.mjs db check ./orders
    node cli.mjs db backup ./orders ./snapshot

    import {usingDatabase,dashboard} from './src/database.mjs';
    const rows = await usingDatabase('vaydb',{directory:'./orders',readOnly:true},
      db => db.query('SELECT tag AS label,body AS value FROM records WHERE id=?',[42]));
    console.log(dashboard(rows));

Use trusted SQL and private storage. SELECT reads one partition, defaulting to IDs 0 through 999999. Pass the desired partition key as argument three. Only single-partition writes are atomic.

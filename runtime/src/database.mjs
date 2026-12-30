import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {compose} from './ui-source.mjs';

export const drivers = Object.freeze({
  vaydb:'builtin:vay-db', sqlite:'node:sqlite', pglite:'@electric-sql/pglite', postgres:'pg', cockroachdb:'pg',
  mysql:'mysql2/promise', mariadb:'mariadb', libsql:'@libsql/client', duckdb:'@duckdb/node-api',
  mssql:'mssql', oracle:'oracledb', clickhouse:'@clickhouse/client', cassandra:'cassandra-driver',
  mongodb:'mongodb', redis:'redis', neo4j:'neo4j-driver'
});

async function load(id) {
  if (id.startsWith('node:')) return import(id);
  const local = createRequire(resolve('package.json'));
  return import(pathToFileURL(local.resolve(id)).href);
}

// Keep connections on the host. A source file cannot request a connection.
export async function connect(kind, config, loader = load) {
  if (!Object.hasOwn(drivers,kind)) throw new Error('Unknown database');
  if (kind === 'vaydb') {
    const {VayDB} = await import('./vay-db.mjs');
    if(typeof config==='string') return new VayDB(config);
    const {directory,...options}=config;
    return new VayDB(directory,options);
  }
  const mod = await loader(drivers[kind]);
  const d = mod.default ?? mod;
  switch (kind) {
    case 'sqlite': {
      const db = new d.DatabaseSync(config);
      return {query:async (sql,args=[])=>db.prepare(sql).all(...args),close:()=>db.close()};
    }
    case 'pglite': {
      const db = new d.PGlite(config);
      return {query:async (sql,args=[])=>(await db.query(sql,args)).rows,close:()=>db.close()};
    }
    case 'postgres': case 'cockroachdb': {
      const db = new d.Pool(typeof config === 'string' ? {connectionString:config} : config);
      return {query:async (sql,args=[])=>(await db.query(sql,args)).rows,close:()=>db.end()};
    }
    case 'mysql': case 'mariadb': {
      const db = d.createPool(config);
      return {query:async (sql,args=[])=>{
        const result = await db.execute(sql,args);
        return kind === 'mysql' ? result[0] : result;
      },close:()=>db.end()};
    }
    case 'libsql': {
      const db = d.createClient(config);
      return {query:async (sql,args=[]) => (await db.execute({sql,args})).rows,close:()=>db.close()};
    }
    case 'duckdb': {
      const db = await d.DuckDBInstance.create(config);
      try {
        const session = await db.connect();
        return {query:async (sql,args=[]) => (await session.runAndReadAll(sql,args)).getRowObjects(),
          close:()=>{session.closeSync(); db.closeSync();}};
      } catch (error) { db.closeSync(); throw error; }
    }
    case 'mssql': {
      const db = await new d.ConnectionPool(config).connect();
      return {query:async (sql,args={})=>{
        const req = db.request();
        for (const [key,value] of Object.entries(args)) req.input(key,value);
        return (await req.query(sql)).recordset ?? [];
      },close:()=>db.close()};
    }
    case 'oracle': {
      const db = await d.getConnection(config);
      return {query:async (sql,args=[]) => (await db.execute(sql,args,{outFormat:d.OUT_FORMAT_OBJECT,autoCommit:true})).rows ?? [],
        close:()=>db.close()};
    }
    case 'clickhouse': {
      const db = d.createClient(config);
      return {query:async (query,query_params={}) => (await db.query({query,query_params,format:'JSONEachRow'})).json(),
        close:()=>db.close()};
    }
    case 'cassandra': {
      const db = new d.Client(config);
      return {query:async (sql,args=[]) => (await db.execute(sql,args,{prepare:true})).rows,close:()=>db.shutdown()};
    }
    case 'mongodb': {
      const db = new d.MongoClient(config);
      return {query:(collection,filter={})=>db.db().collection(collection).find(filter).limit(1000).toArray(),close:()=>db.close()};
    }
    case 'redis': {
      const db = d.createClient(config);
      db.on('error',error=>process.emitWarning(error.code ?? 'Redis connection error'));
      await db.connect();
      return {query:(command,args=[])=>db.sendCommand([command,...args]),close:()=>db.close()};
    }
    case 'neo4j': {
      const db = d.driver(config.url,d.auth.basic(config.user,config.password));
      return {query:async (sql,args={})=>(await db.executeQuery(sql,args)).records.map(row=>row.toObject()),close:()=>db.close()};
    }
  }
}

export async function usingDatabase(kind,config,callback,adapter=connect) {
  const db = await adapter(kind,config);
  try { return await callback(db); } finally { await db.close(); }
}

export function dashboard(rows,color=1210) {
  if (!Array.isArray(rows) || rows.length > 32) throw new Error('Expected up to 32 dashboard rows');
  return compose(rows.map(({label,value},i)=>{
    if (typeof label !== 'string' || value == null) throw new Error('Expected label and value');
    return ['metric','stat'+i,label,String(value)];
  }),color);
}

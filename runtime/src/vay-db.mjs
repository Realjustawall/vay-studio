import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,lstatSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';

const width = 1000000n;
const maximum = 9223372036854775807n;
const upsert = 'INSERT INTO records(id,tag,body) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET tag=excluded.tag,body=excluded.body';
const columns = 'CAST(id AS TEXT) AS id,tag,body';
function key(value) {
  if ((typeof value === 'number' && !Number.isSafeInteger(value)) ||
      !['bigint','string','number'].includes(typeof value) ||
      !/^(0|[1-9][0-9]{0,18})$/.test(String(value)) || BigInt(value)>maximum)
    throw new RangeError('Use a decimal ID between 0 and '+maximum);
  return BigInt(value);
}
function bounded(value,max) {
  if (!Number.isInteger(value) || value<1 || value>max) throw new RangeError('Expected 1 to '+max);
  return value;
}
function tagOf(tag) {
  if(typeof tag!=='string' || Buffer.byteLength(tag)>128 || tag.includes('\0')) throw new Error('Invalid tag');
  return tag;
}
function decode(row) {
  return row ? {id:row.id,tag:row.tag,value:JSON.parse(row.body)} : null;
}

// Partition boundaries are part of the v1 disk format. Keep each transaction on one file.
export class VayDB {
  #root;
  #open = new Map();
  #capacity;
  #cache;
  #readonly;
  #closed = false;
  #busy = false;
  #hits = 0;
  #misses = 0;
  constructor(directory,{readOnly=false,maxOpen=4,cacheKiB=1024}={}) {
    if(typeof directory!=='string' || !directory.trim() || typeof readOnly!=='boolean') throw new Error('Expected a database directory and boolean readOnly');
    this.#root=resolve(directory);
    this.#readonly=readOnly;
    this.#capacity=bounded(maxOpen,32);
    this.#cache=bounded(cacheKiB,65536);
    if(!readOnly) mkdirSync(this.#root,{recursive:true,mode:0o700});
    if(!lstatSync(this.#root).isDirectory()) throw new Error('Expected a direct directory');
  }
  #check(write=false) {
    if(this.#busy) throw new Error('Backup in progress');
    if(this.#closed) throw new Error('Database closed');
    if(write && this.#readonly) throw new Error('Read-only database');
  }
  #partition(index,create=false) {
    this.#check(create);
    const name='v1-'+index+'.sqlite';
    if(this.#open.has(name)) {
      this.#hits++;
      if(this.#open.size===1) return this.#open.get(name);
      const part=this.#open.get(name);
      this.#open.delete(name);
      this.#open.set(name,part);
      return part;
    }
    const file=join(this.#root,name);
    const stat=lstatSync(file,{throwIfNoEntry:false});
    if(stat && (!stat.isFile() || stat.nlink!==1)) throw new Error('Unsafe partition file');
    if(!stat && !create) return null;
    this.#misses++;
    if(this.#open.size>=this.#capacity) {
      const [old,part]=this.#open.entries().next().value;
      part.db.close();
      this.#open.delete(old);
    }
    for(const suffix of ['-wal','-shm','-journal']) {
      const side=lstatSync(file+suffix,{throwIfNoEntry:false});
      if(side && (!side.isFile() || side.nlink!==1)) throw new Error('Unsafe partition sidecar');
    }
    const db=new DatabaseSync(file,{readOnly:this.#readonly,allowExtension:false,enableDoubleQuotedStringLiterals:false});
    try {
      db.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=4000; PRAGMA cache_size=-'+this.#cache);
      const version=db.prepare('PRAGMA user_version').get().user_version;
      const app=db.prepare('PRAGMA application_id').get().application_id;
      if((version!==1 || app!==1447123268) &&
         (version!==0 || app!==0 || this.#readonly || db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()))
        throw new Error('Unsupported partition format');
      if(!this.#readonly) {
        db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA wal_autocheckpoint=256; PRAGMA journal_size_limit=1048576');
        if(!stat || db.prepare('PRAGMA user_version').get().user_version===0) {
          const start=index*width;
          const end=start+width-1n>maximum ? maximum : start+width-1n;
          db.exec('BEGIN IMMEDIATE; CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY CHECK(id BETWEEN '+start+' AND '+end+'),tag TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body))) STRICT; CREATE INDEX IF NOT EXISTS by_tag ON records(tag,id); PRAGMA application_id=1447123268; PRAGMA user_version=1; COMMIT');
        }
      }
      if(db.prepare('PRAGMA user_version').get().user_version!==1) throw new Error('Unsupported partition format');
      const statements=new Map();
      const part={db,prepare(sql) {
        if(!statements.has(sql)) statements.set(sql,db.prepare(sql));
        return statements.get(sql);
      }};
      this.#open.set(name,part);
      return part;
    } catch(error) {db.close();throw error;}
  }
  putMany(rows) {
    this.#check(true);
    if(!Array.isArray(rows)) throw new TypeError('Expected rows');
    bounded(rows.length,10000);
    const index=key(rows[0].id)/width;
    let bytes=0;
    const values=rows.map(({id,tag='',value})=>{
      const n=key(id);
      if(n/width!==index) throw new Error('Atomic batch crosses partition boundary');
      const body=JSON.stringify(value,(_,v)=>{
        if(typeof v==='number' && !Number.isFinite(v) || ['undefined','function','symbol'].includes(typeof v))
          throw new TypeError('Expected JSON-compatible values');
        return v;
      });
      if(!body || Buffer.byteLength(body)>65536 || (bytes+=Buffer.byteLength(body))>8388608)
        throw new Error('Value or batch too large');
      return [n,tagOf(tag),body];
    });
    const part=this.#partition(index,true);
    const stmt=part.prepare(upsert);
    part.db.exec('BEGIN IMMEDIATE');
    try {
      for(const row of values) stmt.run(...row);
      part.db.exec('COMMIT');
      return rows.length;
    } catch(error) {part.db.exec('ROLLBACK');throw error;}
  }
  put(id,value,tag='') {return this.putMany([{id,value,tag}]);}
  get(id) {
    const n=key(id);
    return decode(this.#partition(n/width)?.prepare('SELECT '+columns+' FROM records WHERE id=?').get(n));
  }
  remove(id) {
    this.#check(true);
    const n=key(id);
    return !!this.#partition(n/width)?.prepare('DELETE FROM records WHERE id=?').run(n).changes;
  }
  #indices() {
    this.#check();
    return readdirSync(this.#root).filter(f=>/^v1-(0|[1-9][0-9]{0,12})\.sqlite$/.test(f))
      .map(f=>BigInt(f.slice(3,-7))).filter(i=>i<=maximum/width).sort((a,b)=>a<b?-1:a>b?1:0);
  }
  check() {
    const results=[];
    for(const index of this.#indices()) {
      const db=this.#partition(index).db;
      const integrity=db.prepare('PRAGMA quick_check').all();
      if(integrity.length!==1 || integrity[0].quick_check!=='ok') throw new Error('Integrity failure in partition '+index);
      results.push({partition:String(index),rows:db.prepare('SELECT count(*) AS n FROM records').get().n});
    }
    return results;
  }
  async backup(directory) {
    this.#check();
    const target=resolve(directory);
    mkdirSync(target,{mode:0o700});
    const indices=this.#indices();
    for(const index of indices) {
      const db=this.#partition(index).db;
      this.#busy=true;
      try { await backup(db,join(target,'v1-'+index+'.sqlite')); }
      finally { this.#busy=false; }
    }
    const copy=new VayDB(target,{readOnly:true});
    try {return copy.check();} finally {copy.close();}
  }
  page({after=null,limit=100,tag}={}) {
    this.#check();
    bounded(limit,1000);
    if(tag!==undefined) tagOf(tag);
    const cursor=after===null ? -1n : key(after);
    const indices=this.#indices().filter(i=>i>=cursor/width);
    const result=[];
    for(const i of indices) {
      const sql='SELECT '+columns+' FROM records WHERE id>?'+(tag===undefined?'':' AND tag=?')+' ORDER BY id LIMIT ?';
      const params=tag===undefined?[cursor]:[cursor,tag];
      const rows=this.#partition(i).prepare(sql).all(...params,limit-result.length);
      result.push(...rows.map(decode));
      if(result.length===limit)break;
    }
    return result;
  }
  // SQL is an explicit trusted host API. Always use a separate read-only connection.
  query(sql,args=[],partitionKey=0,limit=1000) {
    this.#check();
    if(!this.#readonly || !/^\s*SELECT\s/i.test(sql) || typeof sql!=='string' || !Array.isArray(args))
      throw new Error('SELECT requires a read-only VayDB and positional bindings');
    bounded(limit,1000);
    const part=this.#partition(key(partitionKey)/width);
    if(!part) return [];
    const statement=part.db.prepare(sql);
    statement.setReadBigInts(true);
    const rows=[];
    for(const row of statement.iterate(...args)) {
      rows.push(Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='bigint'?String(v):v])));
      if(rows.length===limit)break;
    }
    return rows;
  }
  stats(){return {open:this.#open.size,hits:this.#hits,misses:this.#misses,cacheKiB:this.#cache};}
  close(){if(this.#busy) throw new Error("Backup in progress");for(const part of this.#open.values())part.db.close();this.#open.clear();this.#closed=true;}
}

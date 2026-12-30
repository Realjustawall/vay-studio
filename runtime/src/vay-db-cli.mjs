import {VayDB} from './vay-db.mjs';

export async function dbCommand([action,dir,...args]) {
  const limits=new Map([['put',[2,3]],['get',[1,1]],['remove',[1,1]],['page',[0,3]],
    ['check',[0,0]],['backup',[1,1]],['select',[1,3]]]);
  const range=limits.get(action);
  if(!dir || !range || args.length<range[0] || args.length>range[1])
    throw new Error('Usage: vay db put|get|remove|page|select|check|backup DIRECTORY [arguments]');
  const db=new VayDB(dir,{readOnly:!['put','remove'].includes(action)});
  try {
    switch(action) {
      case 'put': return db.put(args[0],JSON.parse(args[1]),args[2]);
      case 'remove': return db.remove(args[0]);
      case 'get': return db.get(args[0]);
      case 'page': return db.page({limit:Number(args[0]??100),after:args[1]==='-'?null:args[1],tag:args[2]});
      case 'select': return db.query(args[0],JSON.parse(args[1]??'[]'),args[2]);
      case 'check': return db.check();
      case 'backup': return await db.backup(args[0]);
    }
  } finally {db.close();}
}

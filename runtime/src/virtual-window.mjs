export const virtualLimit = 100000;

export function virtualWindow({count,rowHeight,columns,top,height,overscan}) {
  const rows=Math.ceil(count/columns);
  const first=Math.min(rows,Math.max(0,Math.floor(top/rowHeight)-overscan));
  const last=Math.min(rows,Math.max(first,Math.ceil((top+height)/rowHeight)+overscan));
  return {start:Math.min(count,first*columns),end:Math.min(count,last*columns),height:rows*rowHeight};
}

/** Read all pages in a stable order. The cursor comes only from the database. */
export async function readVintagePages<T extends {id:string;created_at:string}>(
  fetchPage:(cursor:{id:string;created_at:string}|null,limit:number)=>Promise<T[]>,
  pageSize=500,
):Promise<T[]> {
  const rows:T[]=[]; const seen=new Set<string>();
  let cursor:{id:string;created_at:string}|null=null;
  for (;;) {
    const page=await fetchPage(cursor,pageSize);
    if (!Array.isArray(page) || page.length>pageSize) throw new Error('Invalid board page');
    for (const row of page) {
      if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.id) || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(row.created_at) || seen.has(row.id)) throw new Error('Invalid board cursor');
      seen.add(row.id); rows.push(row);
    }
    if (rows.length>20000) throw new Error('Board is too large to load safely');
    if (page.length<pageSize) return rows;
    const last=page[page.length-1]; cursor={id:last.id,created_at:last.created_at};
  }
}

/** Filter a timestamp/id cursor without embedding arbitrary text in PostgREST. */
export function vintageCursorFilter(cursor:{id:string;created_at:string},descending:boolean):string {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(cursor.id) || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(cursor.created_at)) throw new Error('Invalid board cursor');
  const op=descending?'lt':'gt';
  return `created_at.${op}."${cursor.created_at}",and(created_at.eq."${cursor.created_at}",id.${op}.${cursor.id})`;
}

// Legacy HIVE member endpoint. Never read the incoming body, access a record or start a delivery.
Deno.serve(() => Response.json({ error: "closed" }, {
  status: 410,
  headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" }
}));

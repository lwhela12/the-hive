// No auth exchange, data lookup or redirect for retired member API requests.
export default function closed(_request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  return response.status(410).json({error:'closed'});
}

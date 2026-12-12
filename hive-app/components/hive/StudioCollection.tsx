import type { ReactNode } from 'react';

// Web-only list, search and retry controls inside the Studio workspace.
export function StudioCollection({ title, branch, tech, label, query, onSearch, loading, failed, retry, children }: {
  title: string; branch: string; tech: boolean; label: string; query: string; onSearch: (value: string) => void;
  loading: boolean; failed: boolean; retry: () => void; children: ReactNode;
}) {
  return <section className="hc" data-tech={tech} aria-label={title}>
    <style>{styles}</style>
    <header>
      <div><span>{branch}</span><h2>{title}</h2></div>
      <input type="search" aria-label={label} placeholder={label} value={query} onChange={e => onSearch(e.target.value)} />
    </header>
    {failed ? <div role="alert">We couldn’t load {title.toLowerCase()}. <button onClick={retry}>Try again</button></div>
      : loading ? <p role="status">Loading {title.toLowerCase()}…</p> : children}
  </section>;
}

const styles = `
.hc {
  --edge:#ce9e47; --card:linear-gradient(160deg,#fdf6e8,#eee2ca); --ink:#292331;
  color:#f9f1e4; font:15px/1.45 Lato_400Regular,system-ui,sans-serif; overflow:auto;
  padding:22px 24px max(22px,env(safe-area-inset-bottom)); flex:1; min-height:0;
  background:linear-gradient(115deg,#391d0bd9,#532c0c93),url('/world/scenes/hive-legacy-2027.webp') center / cover #573318; overflow-wrap:anywhere
}
.hc[data-tech=true] { --edge:#30465c; background-image:linear-gradient(115deg,#341f0ff5,#91592088),url('/world/scenes/hive-tech-2027.webp') }
.hc * { box-sizing:border-box }
.hc h2,.hc h3,.hc p { margin:0 }
.hc>header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:20px }
.hc>header span { color:#f6dcaa; font:12px/1.6 Lato_700Bold,system-ui,sans-serif; letter-spacing:.1em; text-transform:uppercase }
.hc h2 { font:24px/1.5 LibreBaskerville_700Bold,Georgia,serif }
.hc h3 { font:18px/1.45 LibreBaskerville_700Bold,Georgia,serif }
.hc input,.hc button { font:inherit; background:#382313; color:inherit; border-radius:24px; border:1px solid #e2c18966; padding:9px 15px; min-height:44px }
.hc button { cursor:pointer }
.hc input { width:min(100%,330px); min-width:0 }
.hc input::placeholder { color:#f2dfb8 }
.hc :focus-visible { outline:3px solid #ffb950; outline-offset:2px }
.hc-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,296px),1fr)); gap:15px; align-items:start }
.hc-board { padding:18px; background:linear-gradient(160deg,#75491d,#452917); border:1px solid #e2c1894d; border-radius:18px }
.hc-board>p { font-size:14px; color:#fcf1da; margin:6px 0 16px }
.hc .hc-topic { padding:15px; background:var(--card); color:var(--ink); border-left:4px solid var(--edge); border-radius:14px }
.hc .hc-topic { display:block; text-align:left; width:100%; margin-top:10px }
.hc .hc-topic:hover { box-shadow:0 0 0 2px var(--edge) }
.hc .hc-topic strong { font:16px/1.45 Lato_700Bold,system-ui,sans-serif }
.hc-topic span { display:flex; align-items:center; justify-content:space-between; gap:6px }
.hc-topic small { color:#5f535d; font-size:13px }
.hc-topic em { display:block; font-style:normal; font-size:14px; border-top:1px solid #39274420; margin-top:9px; padding-top:9px }
@media(max-width:650px) {
  .hc { padding:16px 12px max(16px,env(safe-area-inset-bottom)) }
  .hc>header { gap:9px; margin-bottom:13px }
  .hc input { width:100%; font-size:16px }
  .hc-board { padding:15px }
  .hc-board>p { margin-bottom:10px }
  .hc h2 { font-size:21px }
  .hc h3 { font-size:16px }
}
`;

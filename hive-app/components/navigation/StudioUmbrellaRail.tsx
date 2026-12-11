import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useAuth } from '../../lib/hooks/useAuth';

type StudioPlanet = {
  slug: string;
  label: string;
  href: string;
  icon: string;
  accent: string;
  active?: boolean;
};

type StudioShellData = {
  planets: StudioPlanet[];
  studioHomeHref: string | null;
  planningBoardHref: string | null;
};

const SYAS_ORB = 'https://savedyouaseatstudios.com/orbs/syas.webp';

/**
 * Web-only Saved You a Seat Studios Left Planet Rail for multi-planet members.
 * Fetches the authenticated user's exact authorized planets from /api/studio-shell
 * so zero private Studio planet names ever enter HIVE's client JS bundle.
 */
export function StudioUmbrellaRail() {
  const { session } = useAuth();
  const [data, setData] = useState<StudioShellData | null>(null);
  const [hovered, setHovered] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const sync = () => setIsNarrow(window.innerWidth < 760 || window.innerHeight < 500);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const accessToken = session?.access_token;
    if (!accessToken) {
      setData(null);
      return;
    }
    let alive = true;
    fetch('/api/studio-shell', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: StudioShellData | null) => {
        if (alive && json) setData(json);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [session?.access_token]);

  if (Platform.OS !== 'web' || !data) return null;
  const planets = data.planets || [];
  if (!planets.length && !data.planningBoardHref) return null;

  // Desktop left rail sits directly in the (app) flex row ahead of HIVE's SideRail
  if (!isNarrow && planets.length > 0) {
    return (
      <View
        style={{
          width: 56,
          flexShrink: 0,
          zIndex: 80,
          position: 'relative',
        }}
      >
        <div
          aria-label="Saved You a Seat Studios planets"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            bottom: 0,
            width: hovered ? 236 : 56,
            backgroundColor: '#090d1e',
            color: '#f8f0e1',
            borderRight: '1px solid rgba(226,193,137,0.22)',
            boxShadow: hovered ? '10px 0 32px rgba(3,5,12,0.62)' : 'none',
            zIndex: 85,
            display: 'flex',
            flexDirection: 'column',
            padding: 'calc(10px + env(safe-area-inset-top, 0px)) 8px 12px',
            transition: 'width 160ms ease',
            overflow: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          <a
            href={data.studioHomeHref || 'https://savedyouaseatstudios.com/sun'}
            title="Saved You a Seat Studios"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              height: 44,
              padding: '0 5px',
              color: '#f6dcaa',
              textDecoration: 'none',
              flexShrink: 0,
              borderBottom: '1px solid rgba(226,193,137,0.18)',
              marginBottom: 8,
              overflow: 'hidden',
            }}
          >
            <img
              src={SYAS_ORB}
              alt=""
              width={28}
              height={28}
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                objectFit: 'cover',
                flexShrink: 0,
                boxShadow: '0 0 12px rgba(227,194,139,0.45)',
              }}
            />
            {hovered ? (
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05, whiteSpace: 'nowrap' }}>
                <strong style={{ fontSize: 11, letterSpacing: '1.4px', color: '#f6dcaa' }}>SAVED YOU A SEAT</strong>
                <span style={{ fontSize: 8.5, letterSpacing: '2.4px', color: 'rgba(227,194,139,0.78)', marginTop: 2 }}>
                  STUDIOS
                </span>
              </span>
            ) : null}
          </a>

          <nav
            aria-label="Your Studio planets"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              flex: '1 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              scrollbarWidth: 'none',
            }}
          >
            {planets.map((p) => {
              const shadow = p.active
                ? `0 0 14px ${p.accent}99, 0 0 0 2px #e2c189`
                : `0 0 10px ${p.accent}55`;
              const rowStyle = {
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                height: 40,
                minHeight: 40,
                padding: '0 5px',
                borderRadius: 11,
                color: p.active ? '#f6dcaa' : '#ece6da',
                backgroundColor: p.active ? 'rgba(226,193,137,0.15)' : 'transparent',
                border: p.active ? '1px solid rgba(226,193,137,0.45)' : '1px solid transparent',
                textDecoration: 'none',
                whiteSpace: 'nowrap' as const,
                overflow: 'hidden',
                flexShrink: 0,
              };
              const inner = (
                <>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: shadow,
                    }}
                  >
                    <img
                      src={p.icon}
                      alt=""
                      width={28}
                      height={28}
                      style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                    />
                  </span>
                  {hovered ? (
                    <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.label}
                    </span>
                  ) : null}
                </>
              );
              return p.active ? (
                <span key={p.slug} style={rowStyle} title={`${p.label} (current)`}>
                  {inner}
                </span>
              ) : (
                <a key={p.slug} href={p.href} style={rowStyle} title={p.label} aria-label={p.label}>
                  {inner}
                </a>
              );
            })}
          </nav>

          {data.planningBoardHref ? (
            <div
              style={{
                flexShrink: 0,
                borderTop: '1px solid rgba(226,193,137,0.18)',
                paddingTop: 8,
                marginTop: 6,
              }}
            >
              <a
                href={data.planningBoardHref}
                title="HIVE Planning Board in Studio"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: hovered ? 'flex-start' : 'center',
                  gap: 8,
                  height: 36,
                  padding: hovered ? '0 10px' : '0',
                  borderRadius: 10,
                  border: '1px solid rgba(226,193,137,0.28)',
                  backgroundColor: '#10162e',
                  color: '#e3c28b',
                  textDecoration: 'none',
                  fontSize: 12,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                }}
              >
                <span aria-hidden="true">📋</span>
                {hovered ? <span>Planning Board</span> : null}
              </a>
            </div>
          ) : null}
        </div>
      </View>
    );
  }

  // Mobile floating compact switcher pill + solid obsidian-gold slide-over drawer (zero blur)
  return (
    <>
      <div
        style={{
          position: 'fixed',
          top: 'calc(8px + env(safe-area-inset-top, 0px))',
          right: 10,
          zIndex: 90,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        {planets.length > 0 ? (
          <button
            type="button"
            aria-label="Switch Saved You a Seat Studios planet"
            onClick={() => setDrawerOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              minHeight: 34,
              padding: '0 10px 0 6px',
              borderRadius: 999,
              border: '1px solid rgba(226,193,137,0.48)',
              backgroundColor: '#090d1e',
              color: '#f6dcaa',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <img
              src={SYAS_ORB}
              alt=""
              width={22}
              height={22}
              style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover' }}
            />
            <span>Planets</span>
          </button>
        ) : null}
        {data.planningBoardHref ? (
          <a
            href={data.planningBoardHref}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: 34,
              padding: '0 11px',
              borderRadius: 999,
              border: '1px solid rgba(226,193,137,0.48)',
              backgroundColor: '#090d1e',
              color: '#f6dcaa',
              fontSize: 12,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Board ↗
          </a>
        ) : null}
      </div>

      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved You a Seat Studios planets"
          onClick={() => setDrawerOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            backgroundColor: 'rgba(3,5,12,0.78)',
            display: 'flex',
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              height: '100%',
              width: 284,
              maxWidth: '84vw',
              backgroundColor: '#090d1e',
              color: '#f8f0e1',
              borderRight: '1px solid rgba(226,193,137,0.28)',
              boxShadow: '12px 0 40px rgba(0,0,0,0.72)',
              display: 'flex',
              flexDirection: 'column',
              padding: 'calc(10px + env(safe-area-inset-top, 0px)) 12px calc(14px + env(safe-area-inset-bottom, 0px))',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: 10,
                marginBottom: 8,
                borderBottom: '1px solid rgba(226,193,137,0.2)',
              }}
            >
              <a
                href={data.studioHomeHref || 'https://savedyouaseatstudios.com/sun'}
                style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}
              >
                <img src={SYAS_ORB} alt="" width={28} height={28} style={{ borderRadius: '50%' }} />
                <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
                  <strong style={{ fontSize: 11, letterSpacing: '1.4px', color: '#f6dcaa' }}>SAVED YOU A SEAT</strong>
                  <span style={{ fontSize: 8.5, letterSpacing: '2.4px', color: 'rgba(227,194,139,0.78)' }}>STUDIOS</span>
                </span>
              </a>
              <button
                type="button"
                aria-label="Close Studio navigation"
                onClick={() => setDrawerOpen(false)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: '1px solid rgba(226,193,137,0.25)',
                  backgroundColor: '#111733',
                  color: '#ece6da',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 auto', overflowY: 'auto' }}>
              {planets.map((p) => (
                <a
                  key={p.slug}
                  href={p.href}
                  onClick={() => setDrawerOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    height: 42,
                    padding: '0 8px',
                    borderRadius: 11,
                    color: p.active ? '#f6dcaa' : '#ece6da',
                    backgroundColor: p.active ? 'rgba(226,193,137,0.15)' : 'transparent',
                    border: p.active ? '1px solid rgba(226,193,137,0.45)' : '1px solid transparent',
                    textDecoration: 'none',
                  }}
                >
                  <img
                    src={p.icon}
                    alt=""
                    width={28}
                    height={28}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      boxShadow: p.active ? `0 0 14px ${p.accent}99, 0 0 0 2px #e2c189` : `0 0 10px ${p.accent}55`,
                    }}
                  />
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{p.label}</span>
                </a>
              ))}
            </nav>
          </aside>
        </div>
      ) : null}
    </>
  );
}

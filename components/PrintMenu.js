'use client';
import { useState } from 'react';
import { openDocument } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/**
 * Menu « Documents » : liste d'impressions PDF réglementaires.
 * items: [{ label, path, params?, roles? }] — `roles` reflète les droits du backend ; le
 * Super administrateur voit tout. Le backend reste la source de vérité (403 sinon).
 */
export default function PrintMenu({ items, label = 'Documents' }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const list = items.filter((i) => !i.roles || user?.role === 'super_admin' || i.roles.includes(user?.role));
  if (!list.length) return null;

  const run = async (item) => {
    setBusy(item.label); setOpen(false);
    try { await openDocument(item.path, item.params); }
    catch (e) { alert(e.message || 'Impression impossible.'); }
    finally { setBusy(''); }
  };

  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button className="btn btn-outline btn-sm" onClick={() => setOpen((o) => !o)} disabled={!!busy}>{busy ? 'Préparation…' : `${label} ▾`}</button>
      {open ? (
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
          <div style={{ position: 'absolute', right: 0, top: '110%', zIndex: 41, minWidth: 250, background: 'var(--surface, #fff)', border: '1px solid var(--line, #dfe3ee)', borderRadius: 10, boxShadow: '0 8px 24px rgba(20,30,80,.15)', padding: 6 }}>
            {list.map((item) => (
              <button key={item.label} onClick={() => run(item)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', background: 'transparent', border: 0, borderRadius: 6, cursor: 'pointer', fontSize: 13, color: 'var(--ink, #171F6B)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(36,80,232,.08)'; }} onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </span>
  );
}

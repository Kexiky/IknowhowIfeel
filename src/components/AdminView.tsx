import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Crown,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  createAdminInvite,
  fetchAdminAccess,
  revokeAdminInvite,
  revokeAdminUser,
  type AdminInvite,
  type AdminUser,
} from '../api/client';
import { copyToClipboard } from '../utils/chatExport';
import { openTelegramShare } from '../utils/telegram';

interface AdminViewProps {
  onToast: (msg: string) => void;
}

const SHARE_TEXT = 'Приглашаю в интерактивную рабочую тетрадь «Осознанное самосострадание» 🌿';

function formatUserLabel(u: AdminUser): string {
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  const handle = u.username ? `@${u.username}` : '';
  return [name, handle].filter(Boolean).join(' ') || `ID ${u.id}`;
}

export const AdminView: React.FC<AdminViewProps> = ({ onToast }) => {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [botUsername, setBotUsername] = useState('');
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);

  // Create invite form
  const [label, setLabel] = useState('');
  const [multi, setMulti] = useState(false);
  const [maxUsesInput, setMaxUsesInput] = useState('5');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [createdLabel, setCreatedLabel] = useState<string>('');

  // Two-step inline revoke confirmation for users
  const [confirmUserId, setConfirmUserId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAccess();
      setBotUsername(res.botUsername || '');
      setInvites(res.invites || []);
      setUsers(res.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить список доступа.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const buildInviteUrl = (code: string) =>
    botUsername ? `https://t.me/${botUsername}?start=inv_${code}` : `inv_${code}`;

  const handleCopy = async (url: string) => {
    const ok = await copyToClipboard(url);
    onToast(ok ? 'Ссылка скопирована' : 'Не удалось скопировать — выделите ссылку вручную');
  };

  const clampMaxUses = (raw: string) => {
    const parsed = Math.floor(Number(raw));
    if (!Number.isFinite(parsed)) return 2;
    return Math.max(2, Math.min(50, parsed));
  };

  const handleCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      const safeMaxUses = multi ? clampMaxUses(maxUsesInput) : 1;
      if (multi) setMaxUsesInput(String(safeMaxUses));
      const res = await createAdminInvite({
        label: label.trim(),
        maxUses: safeMaxUses,
        expiresInDays,
      });
      setBotUsername(res.botUsername || botUsername);
      setInvites(res.invites || []);
      setUsers(res.users || []);
      if (res.inviteUrl) {
        setCreatedUrl(res.inviteUrl);
        setCreatedLabel(res.invite?.label || '');
      }
      setLabel('');
      onToast('Инвайт-ссылка создана');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось создать ссылку';
      setError(msg);
      onToast(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    setBusy(true);
    try {
      const res = await revokeAdminInvite(code);
      setInvites(res.invites || []);
      setUsers(res.users || []);
      if (createdUrl && createdUrl.endsWith(`inv_${code}`)) {
        setCreatedUrl(null);
      }
      onToast('Инвайт-ссылка отозвана');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Не удалось отозвать ссылку');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeUser = async (targetUserId: number) => {
    setBusy(true);
    try {
      const res = await revokeAdminUser(targetUserId);
      setInvites(res.invites || []);
      setUsers(res.users || []);
      setConfirmUserId(null);
      onToast('Доступ пользователя отозван');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Не удалось отозвать доступ');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="content-container">
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 8,
        }}
      >
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Shield size={26} style={{ color: 'var(--sage)' }} />
            Доступ и инвайты
          </h1>
          <p className="page-subtitle" style={{ marginBottom: 16 }}>
            Раздел доступен только владельцу бота. У каждого приглашённого свои приватные записи и прогресс.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={loading || busy}
          onClick={() => void loadData()}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          Обновить
        </button>
      </div>

      {error && (
        <div className="callout callout-safety" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* Создание инвайт-ссылки */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 20,
            margin: '0 0 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <UserPlus size={19} style={{ color: 'var(--sage)' }} />
          Создать инвайт-ссылку
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label
              htmlFor="admin-invite-label"
              style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}
            >
              Метка (необязательно)
            </label>
            <input
              id="admin-invite-label"
              type="text"
              className="input"
              placeholder="Например: Маша или Группа друзей"
              value={label}
              maxLength={80}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>
                Количество использований
              </div>
              <div className="m3-segmented">
                <button
                  type="button"
                  className={!multi ? 'active' : ''}
                  onClick={() => setMulti(false)}
                >
                  1 человек
                </button>
                <button
                  type="button"
                  className={multi ? 'active' : ''}
                  onClick={() => setMulti(true)}
                >
                  Несколько
                </button>
              </div>
            </div>

            {multi && (
              <div>
                <label
                  htmlFor="admin-invite-max"
                  style={{ display: 'block', fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}
                >
                  Лимит (2–50)
                </label>
                <input
                  id="admin-invite-max"
                  type="number"
                  min={2}
                  max={50}
                  className="input"
                  style={{ width: 96, padding: '8px 12px' }}
                  value={maxUsesInput}
                  onChange={(e) => setMaxUsesInput(e.target.value)}
                  onBlur={() => setMaxUsesInput(String(clampMaxUses(maxUsesInput)))}
                />
              </div>
            )}

            <div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>
                Срок действия
              </div>
              <div className="chip-group">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`btn btn-sm ${expiresInDays === d ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setExpiresInDays(d)}
                  >
                    {d} дн.
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void handleCreate()}
            >
              {busy ? <Loader2 size={15} className="spin" /> : <Link2 size={15} />}
              Создать ссылку
            </button>
          </div>

          {createdUrl && (
            <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--sage)' }}>
                Ссылка готова{createdLabel ? ` · ${createdLabel}` : ''}:
              </div>
              <code
                style={{
                  fontSize: 13,
                  wordBreak: 'break-all',
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--md-sys-color-surface)',
                  border: '1px solid var(--border)',
                }}
              >
                {createdUrl}
              </code>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void handleCopy(createdUrl)}
                >
                  <Copy size={14} /> Скопировать
                </button>
                <button
                  type="button"
                  className="btn btn-warm btn-sm"
                  onClick={() => openTelegramShare(createdUrl, SHARE_TEXT)}
                >
                  <Send size={14} /> Поделиться в Telegram
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Активные инвайт-ссылки */}
      <div className="card" style={{ marginBottom: 18 }}>
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 20,
            margin: '0 0 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Link2 size={19} style={{ color: 'var(--sage)' }} />
          Активные инвайт-ссылки ({invites.length})
        </h2>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 14 }}>
            <Loader2 size={15} className="spin" /> Загрузка…
          </div>
        ) : invites.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Активных ссылок пока нет — создайте новую выше или кнопкой «Пригласить друга» в чате бота.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {invites.map((inv) => {
              const url = buildInviteUrl(inv.code);
              const exp = new Date(inv.expiresAt).toLocaleDateString('ru-RU');
              return (
                <div
                  key={inv.code}
                  className="card-soft"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: 14.5, fontWeight: 500 }}>
                      {inv.label || <code>{inv.code}</code>}
                    </div>
                    <span className="badge badge-sage">
                      {inv.uses}/{inv.maxUses} · до {exp}
                    </span>
                  </div>
                  <code style={{ fontSize: 12.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                    {url}
                  </code>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => void handleCopy(url)}
                    >
                      <Copy size={13} /> Скопировать
                    </button>
                    {botUsername && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openTelegramShare(url, SHARE_TEXT)}
                      >
                        <Send size={13} /> Поделиться
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--md-sys-color-error)', marginLeft: 'auto' }}
                      disabled={busy}
                      onClick={() => void handleRevokeInvite(inv.code)}
                    >
                      <Trash2 size={13} /> Отозвать
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Пользователи с доступом */}
      <div className="card">
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 20,
            margin: '0 0 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Users size={19} style={{ color: 'var(--sage)' }} />
          Пользователи с доступом ({users.length})
        </h2>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 14 }}>
            <Loader2 size={15} className="spin" /> Загрузка…
          </div>
        ) : users.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Приглашённых пользователей пока нет.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {users.map((u) => (
              <div
                key={u.id}
                className="card-soft"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {formatUserLabel(u)}
                    {u.isOwner && (
                      <span className="badge badge-sage" style={{ fontSize: 11.5 }}>
                        <Crown size={11} /> Владелец
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    ID: <code>{u.id}</code>
                    {u.inviteLabel ? ` · ${u.inviteLabel}` : ''}
                    {u.joinedAt ? ` · с ${new Date(u.joinedAt).toLocaleDateString('ru-RU')}` : ''}
                  </div>
                </div>

                {!u.isOwner && (
                  confirmUserId === u.id ? (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: 'var(--md-sys-color-error)',
                          color: 'var(--md-sys-color-on-error)',
                        }}
                        disabled={busy}
                        onClick={() => void handleRevokeUser(u.id)}
                      >
                        Точно отозвать?
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => setConfirmUserId(null)}
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--md-sys-color-error)' }}
                      disabled={busy}
                      onClick={() => setConfirmUserId(u.id)}
                    >
                      Отозвать доступ
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

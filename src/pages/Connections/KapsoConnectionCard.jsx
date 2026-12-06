// File: src/pages/Connections/KapsoConnectionCard.jsx
import React, { useState, useEffect } from 'react';

export default function KapsoConnectionCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const [apiKey, setApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState('1433497993188296');
  const [wabaId, setWabaId] = useState('1150884580867044');
  const [configId, setConfigId] = useState('d472b5c1-af21-44c3-8927-55e03005cdfd');
  const [displayPhone, setDisplayPhone] = useState('+1 202-908-1770');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [hasWebhookSecret, setHasWebhookSecret] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [phoneNumbers, setPhoneNumbers] = useState([]);
  const [apiError, setApiError] = useState(null);

  const [testTo, setTestTo] = useState('');
  const [testMsg, setTestMsg] = useState('Olá! Teste de envio via API Oficial Kapso (Unne).');
  const [feedback, setFeedback] = useState(null);

  const loadKapso = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/connections/kapso', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data.success && data.config) {
        setApiKey(data.config.api_key || '');
        setHasApiKey(Boolean(data.config.has_api_key));
        setPhoneNumberId(data.config.phone_number_id || '1433497993188296');
        setWabaId(data.config.business_account_id || '1150884580867044');
        setConfigId(data.config.config_id || 'd472b5c1-af21-44c3-8927-55e03005cdfd');
        setDisplayPhone(data.config.display_phone_number || '+1 202-908-1770');
        setHasWebhookSecret(Boolean(data.config.has_webhook_secret));
        setEnabled(Boolean(data.config.enabled));
        setPhoneNumbers(data.phone_numbers || []);
        if (data.api_error) setApiError(data.api_error);
      }
    } catch (err) {
      setApiError('Erro ao carregar configuração do Kapso.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKapso();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const selectedPhone = phoneNumbers.find(p => p.phone_number_id === phoneNumberId);
      const res = await fetch('/api/connections/kapso', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          api_key: apiKey,
          phone_number_id: phoneNumberId,
          business_account_id: selectedPhone?.business_account_id || wabaId,
          config_id: selectedPhone?.internal_id || configId,
          display_phone_number: selectedPhone?.display_phone_number || displayPhone,
          ...(webhookSecret.trim() ? { webhook_secret: webhookSecret.trim() } : {}),
          enabled
        })
      });
      const data = await res.json();
      if (data.success) {
        setWebhookSecret('');
        setFeedback({ type: 'success', text: 'Configuração do Kapso salva com sucesso!' });
        loadKapso();
      } else {
        setFeedback({ type: 'error', text: data.error || 'Erro ao salvar configuração.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: 'Erro de conexão ao salvar Kapso.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testTo.trim() || !testMsg.trim()) {
      setFeedback({ type: 'error', text: 'Informe o número de destino e a mensagem de teste.' });
      return;
    }
    setTesting(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/connections/kapso/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ to: testTo, message: testMsg })
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: 'success', text: 'Mensagem de teste enviada via API Oficial Kapso!' });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Falha ao enviar mensagem de teste.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: 'Erro de rede ao testar envio.' });
    } finally {
      setTesting(false);
    }
  };

  const isActive = hasApiKey && Boolean(phoneNumberId);

  return (
    <div className="connection-card" style={{ border: '1px solid #e2e8f0', borderRadius: '16px', padding: '22px', background: '#fff', marginTop: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            🟢 WhatsApp Oficial (Kapso / Meta Cloud API)
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: '#64748b' }}>
            Canal independente via API Oficial — não interfere nas linhas do WhatsApp via QR Code (Baileys).
          </p>
        </div>

        <span style={{
          padding: '4px 12px',
          borderRadius: '999px',
          fontSize: '0.78rem',
          fontWeight: 700,
          background: isActive ? '#dcfce7' : '#fef3c7',
          color: isActive ? '#15803d' : '#92400e'
        }}>
          {isActive ? `Ativo (${displayPhone})` : (!hasApiKey ? 'Aguardando API Key' : 'Desativado')}
        </span>
      </div>

      {/* Resumo da conta conectada no projeto Unne */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '10px',
        padding: '12px 14px',
        borderRadius: '10px',
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        marginBottom: '14px',
        fontSize: '0.78rem',
        color: '#334155'
      }}>
        <div><strong>Número Conectado:</strong><br />{displayPhone}</div>
        <div><strong>Phone Number ID:</strong><br /><code>{phoneNumberId}</code></div>
        <div><strong>WABA ID:</strong><br /><code>{wabaId}</code></div>
        <div><strong>Webhook Endpoint:</strong><br /><code>/api/webhooks/kapso</code> {hasWebhookSecret ? '🔒' : ''}</div>
      </div>

      {loading ? (
        <p style={{ fontSize: '0.86rem', color: '#64748b' }}>Carregando configuração do Kapso...</p>
      ) : (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!hasApiKey && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.82rem' }}>
              🔑 Crie uma nova API Key no painel da Kapso (<strong>Integrations &gt; API Keys</strong>) e cole abaixo (ou em <code>KAPSO_API_KEY</code> no <code>backend/.env</code>) para ativar envios.
            </div>
          )}

          {apiError && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.82rem' }}>
              ⚠️ {apiError}
            </div>
          )}

          {feedback && (
            <div style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: feedback.type === 'success' ? '#f0fdf4' : '#fef2f2',
              border: `1px solid ${feedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
              color: feedback.type === 'success' ? '#15803d' : '#dc2626',
              fontSize: '0.82rem'
            }}>
              {feedback.text}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Kapso API Key (X-API-Key):
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => {
                  const v = e.target.value;
                  setApiKey(v);
                  if (v.trim() && !v.includes('...')) setEnabled(true);
                }}
                placeholder="Cole a nova chave da Kapso..."
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Phone Number ID (Meta):
              </label>
              {phoneNumbers.length > 0 ? (
                <select
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem', background: '#fff' }}
                >
                  {phoneNumbers.map(p => (
                    <option key={p.phone_number_id} value={p.phone_number_id}>
                      {p.display_name || p.name} ({p.display_phone_number}) — {p.kind || 'prod'}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  placeholder="Ex: 1433497993188296"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
                />
              )}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Webhook Secret (opcional — já salvo no .env):
              </label>
              <input
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder={hasWebhookSecret ? '•••••••• (configurado)' : 'Cole o secret_key do webhook...'}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem', color: '#334155' }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              Ativar canal independente Kapso (API Oficial — isolado do Baileys)
            </label>

            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: 'none',
                background: '#4f46e5',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer'
              }}
            >
              {saving ? 'Salvando...' : 'Salvar Configuração Kapso'}
            </button>
          </div>

          {/* Teste rápido */}
          <div style={{ marginTop: '6px', paddingTop: '14px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="Número teste (ex: 5561999999999)"
              style={{ flex: '1 1 180px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
            />
            <input
              type="text"
              value={testMsg}
              onChange={(e) => setTestMsg(e.target.value)}
              placeholder="Mensagem de teste..."
              style={{ flex: '2 1 240px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
            />
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || !hasApiKey}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: hasApiKey ? 'pointer' : 'not-allowed',
                opacity: hasApiKey ? 1 : 0.6
              }}
            >
              {testing ? 'Enviando...' : 'Testar Envio'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

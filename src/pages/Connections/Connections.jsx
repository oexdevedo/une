import React, { useState, useEffect } from 'react';
import './Connections.css';
import {
  Smartphone,
  Send,
  QrCode,
  CheckDouble,
  Refresh,
  Close,
  Algorithm,
  Calendar as CalendarIcon,
  Users
} from 'pixelarticons/react';
import { QRCodeSVG } from 'qrcode.react';
import EmailConnectionCard from './EmailConnectionCard';
import KapsoConnectionCard from './KapsoConnectionCard';
import DatabaseConnectionCard from './DatabaseConnectionCard';
import PhoneInput, { COUNTRIES } from '../../components/PhoneInput/PhoneInput';
import { getWorkspaceId, getCurrentUser, isUserAdmin } from '../../utils/workspace';

export default function Connections({ isSubpage = false }) {
  const workspaceId = getWorkspaceId();
  const currentUser = getCurrentUser();
  const isAdmin = isUserAdmin(currentUser);

  const [waStatus, setWaStatus] = useState('disconnected');
  const [waQR, setWaQR] = useState('');
  const [activeWaSlot, setActiveWaSlot] = useState(1);
  const [waSlots, setWaSlots] = useState([
    { slot: 1, label: 'Linha 1 (Principal)', status: 'disconnected', qr: '', phone: '', name: '' },
    { slot: 2, label: 'Linha 2', status: 'disconnected', qr: '', phone: '', name: '' },
    { slot: 3, label: 'Linha 3', status: 'disconnected', qr: '', phone: '', name: '' },
    { slot: 4, label: 'Linha 4', status: 'disconnected', qr: '', phone: '', name: '' },
    { slot: 5, label: 'Linha 5', status: 'disconnected', qr: '', phone: '', name: '' }
  ]);
  const [waConnectedCount, setWaConnectedCount] = useState(0);
  const [isLoadingWA, setIsLoadingWA] = useState(false);

  const [tgToken, setTgToken] = useState(() => localStorage.getItem(`unne_tg_token_ws_${workspaceId}`) || '');
  const [tgStatus, setTgStatus] = useState('disconnected');
  const [tgBotInfo, setTgBotInfo] = useState(null);
  const [isLoadingTG, setIsLoadingTG] = useState(false);
  const [isReconnectingAll, setIsReconnectingAll] = useState(false);

  // Estados da Conta Pessoal do Telegram (Userbot / MTProto — Até 5 Contas em Rodízio)
  const [tgTab, setTgTab] = useState('user'); // 'user' | 'bot'
  const [activeTgSlot, setActiveTgSlot] = useState(1);
  const [tgSlots, setTgSlots] = useState([
    { slot: 1, label: 'Conta 1 (Principal)', connected: false, phone: '', firstName: '', username: '' },
    { slot: 2, label: 'Conta 2', connected: false, phone: '', firstName: '', username: '' },
    { slot: 3, label: 'Conta 3', connected: false, phone: '', firstName: '', username: '' },
    { slot: 4, label: 'Conta 4', connected: false, phone: '', firstName: '', username: '' },
    { slot: 5, label: 'Conta 5', connected: false, phone: '', firstName: '', username: '' }
  ]);
  const [tgConnectedCount, setTgConnectedCount] = useState(0);
  const [tgUserStatus, setTgUserStatus] = useState({ connected: false, totalContacts: 0 });
  const [tgUserPhone, setTgUserPhone] = useState('');
  const [tgUserCode, setTgUserCode] = useState('');
  const [tgUserPassword, setTgUserPassword] = useState('');
  const [tgCodeSent, setTgCodeSent] = useState(false);
  const [tgNeedPassword, setTgNeedPassword] = useState(false);
  const [tgIsSendingCode, setTgIsSendingCode] = useState(false);
  const [tgIsSigningIn, setTgIsSigningIn] = useState(false);
  const [tgIsSyncing, setTgIsSyncing] = useState(false);
  const [tgShowAdvanced, setTgShowAdvanced] = useState(false);
  const [tgCustomApiId, setTgCustomApiId] = useState('');
  const [tgCustomApiHash, setTgCustomApiHash] = useState('');

  const [calToken, setCalToken] = useState(() => localStorage.getItem(`unne_cal_api_key_ws_${workspaceId}`) || '');
  const [calStatus, setCalStatus] = useState(() => localStorage.getItem(`unne_cal_api_key_ws_${workspaceId}`) ? 'connected' : 'disconnected');
  const [isLoadingCal, setIsLoadingCal] = useState(false);

  const [settings, setSettings] = useState({
    allow_stories: true,
    allow_ephemeral: true,
    allow_groups: true,
    ai_provider: 'openai',
    ai_api_key: '',
    ai_base_url: '',
    ai_model: '',
    default_country: 'TH',
    default_ddi: '66'
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState(null);

  // Poll WhatsApp status every 3 seconds
  useEffect(() => {
    const interval = setInterval(() => fetchWAStatus(activeWaSlot), 3000);
    return () => clearInterval(interval);
  }, [activeWaSlot, workspaceId]);

  const fetchWAStatus = async (slotToFetch = activeWaSlot) => {
    try {
      const res = await fetch(`/api/connections/whatsapp?workspace_id=${workspaceId}&slot=${slotToFetch}`);
      const data = await res.json();
      setWaStatus(data.status || 'disconnected');
      setWaQR(data.qr || '');
      if (Array.isArray(data.slots)) {
        setWaSlots(data.slots);
      }
      if (typeof data.connectedCount === 'number') {
        setWaConnectedCount(data.connectedCount);
      }
      window.dispatchEvent(new Event('channels-updated'));
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTGStatus = async (slotToFetch = activeTgSlot) => {
    try {
      const [botRes, userRes] = await Promise.all([
        fetch(`/api/connections/telegram?workspace_id=${workspaceId}`),
        fetch(`/api/connections/telegram-user?workspace_id=${workspaceId}&slot=${slotToFetch}`)
      ]);
      const botData = await botRes.json();
      const userData = await userRes.json();

      setTgUserStatus(userData || { connected: false, totalContacts: 0 });
      if (Array.isArray(userData?.slots)) {
        setTgSlots(userData.slots);
      }
      if (typeof userData?.connectedCount === 'number') {
        setTgConnectedCount(userData.connectedCount);
      }

      // Se alguma conta de usuário estiver conectada ou o bot estiver conectado
      if (userData && (userData.anyConnected || userData.connected)) {
        setTgStatus('connected');
      } else if (botData && botData.status === 'connected') {
        setTgStatus('connected');
      } else {
        setTgStatus('disconnected');
      }

      if (botData.botInfo) {
        setTgBotInfo(botData.botInfo);
      }
      if (botData.token) {
        setTgToken(botData.token);
        localStorage.setItem(`unne_tg_token_ws_${workspaceId}`, botData.token);
      } else {
        setTgToken('');
        localStorage.removeItem(`unne_tg_token_ws_${workspaceId}`);
      }
      window.dispatchEvent(new Event('channels-updated'));
    } catch (e) {
      console.error('Erro ao buscar status do Telegram:', e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/settings`, {
        headers: {
          'x-user-id': String(currentUser?.id || '')
        }
      });
      const data = await res.json();
      setSettings({
        allow_stories: Boolean(data.allow_stories),
        allow_ephemeral: Boolean(data.allow_ephemeral),
        allow_groups: Boolean(data.allow_groups),
        ai_provider: data.ai_provider || 'openai',
        ai_api_key: data.ai_api_key || '',
        ai_base_url: data.ai_base_url || '',
        ai_model: data.ai_model || '',
        default_country: data.default_country || 'TH',
        default_ddi: data.default_ddi || '66'
      });

      // Carrega Cal.com do banco de dados
      const calRes = await fetch(`/api/calendar/settings?workspace_id=${workspaceId}`);
      const calData = await calRes.json();
      if (calData && calData.cal_api_key && calData.cal_api_key.trim()) {
        setCalToken(calData.cal_api_key.trim());
        setCalStatus('connected');
        localStorage.setItem(`unne_cal_api_key_ws_${workspaceId}`, calData.cal_api_key.trim());
      } else {
        setCalToken('');
        setCalStatus('disconnected');
        localStorage.removeItem(`unne_cal_api_key_ws_${workspaceId}`);
        localStorage.removeItem('unne_cal_api_key');
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchWAStatus();
    fetchTGStatus();
    fetchSettings();
  }, [workspaceId]);

  const startWhatsApp = async (forceNew = false, slot = activeWaSlot) => {
    setIsLoadingWA(true);
    try {
      const res = await fetch('/api/connections/whatsapp/start', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, force_new: forceNew, slot })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Erro ao inicializar o WhatsApp no servidor.');
      }
      await fetchWAStatus(slot);
    } catch (e) {
      console.error(e);
      alert('Não foi possível se comunicar com o backend (porta 3001). Verifique se o servidor backend está iniciado.');
    }
    setIsLoadingWA(false);
  };

  const disconnectWhatsApp = async (slot = activeWaSlot) => {
    if (!window.confirm(`Deseja realmente desconectar a Linha #${slot} do WhatsApp?`)) return;
    setIsLoadingWA(true);
    try {
      const res = await fetch('/api/connections/whatsapp/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, slot })
      });
      const data = await res.json();
      if (data.success) {
        setWaStatus('disconnected');
        setWaQR('');
        await fetchWAStatus(slot);
      } else {
        alert('Erro ao desconectar WhatsApp: ' + (data.error || 'Erro desconhecido'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro de comunicação com o servidor ao desconectar WhatsApp.');
    }
    setIsLoadingWA(false);
  };

  const connectTelegram = async () => {
    if (!tgToken.trim()) return;
    setIsLoadingTG(true);
    try {
      const res = await fetch('/api/connections/telegram/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tgToken.trim(), workspace_id: workspaceId })
      });
      const data = await res.json();
      if (data.success) {
        setTgStatus('connected');
        if (data.botInfo) setTgBotInfo(data.botInfo);
        localStorage.setItem(`unne_tg_token_ws_${workspaceId}`, tgToken.trim());
        await fetchTGStatus();
      } else {
        alert('Erro ao conectar o Telegram: ' + (data.error || 'Token inválido'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro de comunicação com o servidor ao conectar o Telegram.');
    }
    setIsLoadingTG(false);
  };

  const disconnectTelegram = async (clearToken = false) => {
    const confirmMsg = clearToken 
      ? 'Deseja realmente remover o token do Telegram do banco de dados?' 
      : 'Deseja desconectar a sessão do bot? O token permanecerá salvo no banco para reconectar quando quiser.';
    if (!window.confirm(confirmMsg)) return;

    setIsLoadingTG(true);
    try {
      const res = await fetch('/api/connections/telegram/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, clear_token: clearToken })
      });
      const data = await res.json();
      if (data.success) {
        if (clearToken) {
          localStorage.removeItem(`unne_tg_token_ws_${workspaceId}`);
          setTgToken('');
        }
        setTgStatus('disconnected');
        setTgBotInfo(null);
        await fetchTGStatus();
      } else {
        alert('Erro ao desconectar: ' + (data.error || 'Erro desconhecido'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro ao desconectar o bot do Telegram.');
    }
    setIsLoadingTG(false);
  };

  const saveTelegramTokenOnly = async () => {
    if (!tgToken.trim()) return alert('Insira um token válido.');
    setIsLoadingTG(true);
    try {
      const res = await fetch('/api/connections/telegram/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, token: tgToken.trim() })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem(`unne_tg_token_ws_${workspaceId}`, tgToken.trim());
        alert('Token do Telegram salvo no banco de dados com sucesso!');
      } else {
        alert('Erro ao salvar token: ' + (data.error || 'Erro desconhecido'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro ao salvar token do Telegram.');
    }
    setIsLoadingTG(false);
  };

  // --- Handlers da Conta de Usuário (Userbot MTProto — Até 5 Contas) ---
  const handleSendTgCode = async () => {
    if (!tgUserPhone || !tgUserPhone.trim()) {
      alert('Por favor, informe seu número de telefone com DDI (ex: +55 61 98168-4300).');
      return;
    }
    setTgIsSendingCode(true);
    try {
      const res = await fetch('/api/connections/telegram-user/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          slot: activeTgSlot,
          phone: tgUserPhone,
          api_id: tgCustomApiId || undefined,
          api_hash: tgCustomApiHash || undefined
        })
      });
      const data = await res.json();
      if (data.success) {
        setTgCodeSent(true);
        alert(data.message || `Código enviado para a Conta #${activeTgSlot}! Verifique as notificações dentro do seu aplicativo oficial do Telegram.`);
      } else {
        alert('Erro ao solicitar código: ' + (data.error || 'Verifique o número e tente novamente.'));
      }
    } catch (e) {
      alert('Falha na comunicação ao solicitar código do Telegram.');
    } finally {
      setTgIsSendingCode(false);
    }
  };

  const handleSignInTg = async () => {
    const cleanCode = tgUserCode.replace(/\D/g, '') || tgUserCode.trim();
    if (!cleanCode) {
      alert('Por favor, digite o código de 5 dígitos recebido no seu Telegram.');
      return;
    }
    if (tgNeedPassword && !tgUserPassword.trim()) {
      alert('Por favor, informe a senha de 2FA (Verificação em Duas Etapas) da sua conta do Telegram.');
      return;
    }
    setTgIsSigningIn(true);
    try {
      const res = await fetch('/api/connections/telegram-user/sign-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          slot: activeTgSlot,
          code: cleanCode,
          password: tgUserPassword || undefined
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(`🎉 Conta #${activeTgSlot} do Telegram conectada com sucesso!\n\nSeus contatos já estão sendo lidos e sincronizados automaticamente na lista do CRM.`);
        setTgCodeSent(false);
        setTgUserCode('');
        setTgUserPassword('');
        setTgNeedPassword(false);
        await fetchTGStatus(activeTgSlot);
      } else if (data.needPassword) {
        setTgNeedPassword(true);
        alert(data.error || 'Esta conta possui senha de Verificação em Duas Etapas (2FA). Por favor, informe sua senha.');
      } else {
        alert('Erro ao conectar: ' + (data.error || 'Código incorreto ou expirado.'));
      }
    } catch (e) {
      alert('Falha na comunicação ao autenticar no Telegram.');
    } finally {
      setTgIsSigningIn(false);
    }
  };

  const handleSyncTgContacts = async () => {
    setTgIsSyncing(true);
    try {
      const res = await fetch('/api/connections/telegram-user/sync-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, slot: activeTgSlot })
      });
      const data = await res.json();
      if (data.success) {
        alert(
          `✅ Sincronização da Conta #${activeTgSlot} do Telegram concluída com sucesso!\n\n` +
          `📋 1. Lista de Agenda: "${data.listName}"\n` +
          `• ${data.totalTelegram} contatos lidos (${data.inserted} novos adicionados)\n\n` +
          `💬 2. Lista de Interações Recentes: "${data.recentListName}"\n` +
          `• ${data.recentTotal || 0} pessoas interagidas nos últimos 30 dias (${data.recentInserted || 0} novos adicionados)`
        );
        await fetchTGStatus(activeTgSlot);
      } else {
        alert('Erro ao sincronizar contatos: ' + (data.error || 'Tente novamente'));
      }
    } catch (e) {
      alert('Falha ao comunicar com servidor para sincronizar contatos.');
    } finally {
      setTgIsSyncing(false);
    }
  };

  const handleDisconnectTgUser = async () => {
    if (!confirm(`Deseja realmente desconectar a Conta #${activeTgSlot} do Telegram deste Workspace?`)) return;
    try {
      await fetch('/api/connections/telegram-user/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, slot: activeTgSlot })
      });
      setTgCodeSent(false);
      await fetchTGStatus(activeTgSlot);
    } catch (e) {
      console.error(e);
    }
  };

  const reconnectAllServices = async () => {
    setIsReconnectingAll(true);
    try {
      const res = await fetch('/api/connections/reconnect-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId })
      });
      const data = await res.json();
      if (data.success) {
        await fetchWAStatus();
        await fetchTGStatus();
        await fetchSettings();
      }
    } catch (e) {
      console.error('Erro ao reconectar todos os canais:', e);
    }
    setIsReconnectingAll(false);
  };

  const handleFilterChange = async (e) => {
    const { name, checked } = e.target;
    const newSettings = { ...settings, [name]: checked };
    setSettings(newSettings);
    
    setIsSavingSettings(true);
    try {
      await fetch(`/api/workspaces/${workspaceId}/settings`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': String(currentUser?.id || '')
        },
        body: JSON.stringify(newSettings)
      });
    } catch (err) {
      console.error(err);
    }
    setIsSavingSettings(false);
  };

  const handleCountryDdiChange = async (e) => {
    const selectedCode = e.target.value;
    const countryObj = COUNTRIES.find(c => c.code === selectedCode);
    const newSettings = {
      ...settings,
      default_country: selectedCode,
      default_ddi: countryObj ? countryObj.ddi : '66'
    };
    setSettings(newSettings);
    setIsSavingSettings(true);
    try {
      await fetch(`/api/workspaces/${workspaceId}/settings`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': String(currentUser?.id || '')
        },
        body: JSON.stringify(newSettings)
      });
    } catch (err) {
      console.error(err);
    }
    setIsSavingSettings(false);
  };

  const connectCalCom = async () => {
    if (!calToken.trim()) return;
    setIsLoadingCal(true);
    try {
      const res = await fetch('/cal-api/v2/event-types', {
        headers: { 'Authorization': `Bearer ${calToken}`, 'cal-api-version': '2024-06-14' }
      });
      if (!res.ok) throw new Error('API Key inválida');
      localStorage.setItem(`unne_cal_api_key_ws_${workspaceId}`, calToken);
      
      // Persiste no banco de dados SQLite
      await fetch('/api/calendar/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, cal_api_key: calToken })
      });

      setCalStatus('connected');
      window.dispatchEvent(new Event('channels-updated'));
      alert('Conta do Cal.com conectada e salva no banco de dados com sucesso!');
    } catch (e) {
      alert('Erro ao conectar: ' + e.message);
      setCalStatus('disconnected');
    }
    setIsLoadingCal(false);
  };

  const handleLocalChange = (e) => {
    const { name, value } = e.target;
    setSettings({ ...settings, [name]: value });
  };

  const saveSettings = async () => {
    setIsSavingSettings(true);
    try {
      await fetch(`/api/workspaces/${workspaceId}/settings`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': String(currentUser?.id || '')
        },
        body: JSON.stringify(settings)
      });
      alert('Configurações salvas com sucesso!');
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar configurações.');
    }
    setIsSavingSettings(false);
  };

  const handleTestAi = async () => {
    setIsTestingAi(true);
    setAiTestResult(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/ai/test`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': String(currentUser?.id || '')
        },
        body: JSON.stringify(settings)
      });
      const data = await res.json();
      setAiTestResult(data);
    } catch (err) {
      setAiTestResult({ success: false, error: err.message });
    } finally {
      setIsTestingAi(false);
    }
  };

  return (
    <div className={`connections-container ${isSubpage ? 'is-subpage' : ''}`}>
      {!isSubpage && (
        <header className="connections-header">
          <h1>Conexões e Integrações</h1>
          <p>Gerencie as conexões de WhatsApp, Telegram, E-mail e Agenda do seu CRM para enviar e receber mensagens.</p>
        </header>
      )}

      {/* Barra de Ações Rápidas de Sincronização */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: '#FFFFFF',
        border: '1px solid #E4E4E7',
        borderRadius: '12px',
        padding: '14px 20px',
        marginBottom: '20px',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: '#18181B' }}>
            Persistência Automática das Contas
          </h4>
          <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#71717A' }}>
            Suas chaves e tokens ficam salvos no banco SQLite e conectam WhatsApp, Telegram, Cal.com e E-mail a cada login.
          </p>
        </div>
        <button
          className="btn-secondary"
          onClick={reconnectAllServices}
          disabled={isReconnectingAll}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 16px', fontWeight: 600, fontSize: '0.85rem' }}
        >
          <Refresh size={16} />
          {isReconnectingAll ? 'Reconectando...' : 'Reconectar Todas as Contas'}
        </button>
      </div>

      <div className="connections-grid">
        {/* WhatsApp Card (Suporte a até 5 Números em Rodízio) */}
        <div className="connection-card">
          <div className="connection-card-header">
            <div className="connection-icon" style={{ backgroundColor: '#DCFCE7', color: '#16A34A' }}>
              <Smartphone size={24} />
            </div>
            <div className="connection-title" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2>WhatsApp (Até 5 Linhas)</h2>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  backgroundColor: waConnectedCount > 0 ? '#DCFCE7' : '#F4F4F5',
                  color: waConnectedCount > 0 ? '#15803D' : '#71717A'
                }}>
                  {waConnectedCount}/5 conectados
                </span>
              </div>
              <span className={`status-badge status-${waStatus}`}>
                Linha #{activeWaSlot}: {waStatus === 'connected' ? 'Conectado' : waStatus === 'connecting' ? 'Aguardando QR Code' : 'Desconectado'}
              </span>
            </div>
          </div>

          {/* Seletor das 5 Linhas de WhatsApp */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))',
            gap: '6px',
            marginBottom: '16px',
            background: '#F8FAFC',
            padding: '6px',
            borderRadius: '12px',
            border: '1px solid #E2E8F0'
          }}>
            {[1, 2, 3, 4, 5].map((slotNum) => {
              const slotObj = waSlots.find(s => s.slot === slotNum) || { slot: slotNum, status: 'disconnected', phone: '' };
              const isSelected = activeWaSlot === slotNum;
              const isSlotConnected = slotObj.status === 'connected';
              const isSlotConnecting = slotObj.status === 'connecting';
              const isSlotBanned = Boolean(slotObj.isBanned);
              return (
                <button
                  key={slotNum}
                  type="button"
                  onClick={() => {
                    setActiveWaSlot(slotNum);
                    setWaStatus(slotObj.status || 'disconnected');
                    setWaQR(slotObj.qr || '');
                    fetchWAStatus(slotNum);
                  }}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '8px',
                    border: isSelected ? '2px solid #16A34A' : '1px solid transparent',
                    backgroundColor: isSelected ? '#FFFFFF' : 'transparent',
                    boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, fontSize: '0.78rem', color: '#18181B' }}>
                    <span style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: isSlotConnected ? '#16A34A' : isSlotConnecting ? '#F59E0B' : isSlotBanned ? '#EF4444' : '#CBD5E1'
                    }} />
                    Linha #{slotNum}
                  </div>
                  <span style={{ fontSize: '0.68rem', color: isSlotConnected ? '#15803D' : isSlotBanned ? '#DC2626' : '#64748B', fontWeight: 600 }}>
                    {isSlotConnected ? (slotObj.phone ? `+${slotObj.phone}` : 'Conectado') : isSlotConnecting ? 'QR Code' : isSlotBanned ? 'Bloqueada' : 'Livre'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="connection-body">
            {waStatus === 'connected' ? (
              <div className="success-state">
                <CheckDouble size={48} color="#16A34A" />
                <p>
                  <strong>Linha #{activeWaSlot}</strong> conectada
                  {(() => {
                    const cur = waSlots.find(s => s.slot === activeWaSlot);
                    return cur?.phone ? ` (+${cur.phone})` : '';
                  })()} e pronta para envio!
                </p>
                <p style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '4px' }}>
                  {waConnectedCount > 1
                    ? `🔄 Rodízio automático ativo entre ${waConnectedCount} números nos disparos em massa.`
                    : 'Você pode conectar até 5 números nas abas Linha #1 a Linha #5 acima para rodízio.'}
                </p>
                <div style={{ display: 'flex', gap: '8px', marginTop: '16px', justifyContent: 'center' }}>
                  <button className="btn-secondary" onClick={() => startWhatsApp(false, activeWaSlot)}>
                    <Refresh size={16} /> Reconectar Linha #{activeWaSlot}
                  </button>
                  <button 
                    className="btn-secondary" 
                    style={{ borderColor: '#EF4444', color: '#EF4444' }} 
                    onClick={() => disconnectWhatsApp(activeWaSlot)}
                    disabled={isLoadingWA}
                  >
                    <Close size={16} /> Desconectar
                  </button>
                </div>
              </div>
            ) : waStatus === 'connecting' && waQR ? (
              <div className="qr-state">
                <p>Escaneie o QR Code abaixo para conectar a <strong>Linha #{activeWaSlot}</strong>:</p>
                <div className="qr-box">
                  <QRCodeSVG value={waQR} size={200} />
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px', justifyContent: 'center' }}>
                  <button className="btn-secondary" onClick={() => startWhatsApp(true, activeWaSlot)} disabled={isLoadingWA}>
                    <Refresh size={14} /> Novo QR Code
                  </button>
                  <button className="btn-secondary" style={{ borderColor: '#EF4444', color: '#EF4444' }} onClick={() => disconnectWhatsApp(activeWaSlot)}>
                    <Close size={14} /> Cancelar
                  </button>
                </div>
              </div>
            ) : waStatus === 'connecting' ? (
              <div className="empty-state">
                <QrCode size={48} color="#F59E0B" />
                <p>Conectando <strong>Linha #{activeWaSlot}</strong> ao WhatsApp e gerando QR Code...</p>
                <p style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '4px' }}>
                  Aguarde alguns segundos. Se demorar, verifique se o servidor backend tem acesso à internet.
                </p>
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px', justifyContent: 'center' }}>
                  <button className="btn-secondary" onClick={() => startWhatsApp(true, activeWaSlot)} disabled={isLoadingWA}>
                    <Refresh size={14} /> Tentar Novamente
                  </button>
                  <button className="btn-secondary" style={{ borderColor: '#EF4444', color: '#EF4444' }} onClick={() => disconnectWhatsApp(activeWaSlot)}>
                    <Close size={14} /> Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <QrCode size={48} color="#A1A1AA" />
                <p>A <strong>Linha #{activeWaSlot}</strong> do WhatsApp está livre.</p>
                {(() => {
                  const currentSlot = waSlots.find(s => s.slot === activeWaSlot);
                  if (currentSlot?.isBanned) {
                    return (
                      <div style={{ margin: '8px 0 16px', padding: '10px 14px', borderRadius: '10px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.82rem', textAlign: 'left', lineHeight: '1.4' }}>
                        <strong>⚠️ Alerta de Bloqueio/Desconexão:</strong> {currentSlot.banReason || 'A sessão desta linha foi desconectada ou bloqueada pela Meta.'} Se o chip foi banido no WhatsApp, use outro número para reconectar.
                      </div>
                    );
                  }
                  return null;
                })()}
                <button className="btn-primary" onClick={() => startWhatsApp(true, activeWaSlot)} disabled={isLoadingWA}>
                  {isLoadingWA ? 'Iniciando...' : `Gerar QR Code (Linha #${activeWaSlot})`}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Telegram Card (Suporte a até 5 Contas em Rodízio) */}
        <div className="connection-card">
          <div className="connection-card-header">
            <div className="connection-icon" style={{ backgroundColor: '#E0F2FE', color: '#0284C7' }}>
              <Send size={24} />
            </div>
            <div className="connection-title" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2>Telegram (Até 5 Contas)</h2>
                <span style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '999px',
                  backgroundColor: tgConnectedCount > 0 ? '#E0F2FE' : '#F4F4F5',
                  color: tgConnectedCount > 0 ? '#0369A1' : '#71717A'
                }}>
                  {tgConnectedCount}/5 conectados
                </span>
              </div>
              <span className={`status-badge status-${tgStatus}`}>
                {tgTab === 'user'
                  ? `Conta #${activeTgSlot}: ${tgUserStatus.connected ? 'Conectada' : 'Desconectada'}`
                  : (tgStatus === 'connected' ? 'Bot Conectado' : 'Desconectado')}
              </span>
            </div>
          </div>

          <div className="connection-body">
            {/* Seletor de Modo: Conta de Usuário vs BotFather */}
            <div className="tg-tabs">
              <button 
                type="button" 
                className={`tg-tab-btn ${tgTab === 'user' ? 'active' : ''}`}
                onClick={() => setTgTab('user')}
              >
                <Users size={14} /> Minhas Contas ({tgConnectedCount}/5)
              </button>
              <button 
                type="button" 
                className={`tg-tab-btn ${tgTab === 'bot' ? 'active' : ''}`}
                onClick={() => setTgTab('bot')}
              >
                <Algorithm size={14} /> BotFather (API)
              </button>
            </div>

            {/* ABA 1: CONTAS DE USUÁRIO (USERBOT MTPROTO — ATÉ 5 CONTAS EM RODÍZIO) */}
            {tgTab === 'user' && (
              <div>
                {/* Seletor das 5 Contas de Telegram */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))',
                  gap: '6px',
                  marginBottom: '16px',
                  background: '#F8FAFC',
                  padding: '6px',
                  borderRadius: '12px',
                  border: '1px solid #E2E8F0'
                }}>
                  {[1, 2, 3, 4, 5].map((slotNum) => {
                    const slotObj = tgSlots.find(s => s.slot === slotNum) || { slot: slotNum, connected: false, phone: '', username: '' };
                    const isSelected = activeTgSlot === slotNum;
                    const isSlotConnected = Boolean(slotObj.connected);
                    return (
                      <button
                        key={slotNum}
                        type="button"
                        onClick={() => {
                          setActiveTgSlot(slotNum);
                          setTgCodeSent(false);
                          setTgNeedPassword(false);
                          setTgUserCode('');
                          setTgUserPassword('');
                          fetchTGStatus(slotNum);
                        }}
                        style={{
                          padding: '8px 6px',
                          borderRadius: '8px',
                          border: isSelected ? '2px solid #0284C7' : '1px solid transparent',
                          backgroundColor: isSelected ? '#FFFFFF' : 'transparent',
                          boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '2px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, fontSize: '0.78rem', color: '#18181B' }}>
                          <span style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: isSlotConnected ? '#0284C7' : '#CBD5E1'
                          }} />
                          Conta #{slotNum}
                        </div>
                        <span style={{ fontSize: '0.68rem', color: isSlotConnected ? '#0369A1' : '#64748B', fontWeight: 600, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {isSlotConnected ? (slotObj.username ? `@${slotObj.username}` : (slotObj.phone || 'Conectada')) : 'Livre'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {tgUserStatus.connected ? (
                  <div className="success-state" style={{ padding: '8px 0' }}>
                    <div className="tg-user-profile-box">
                      <div className="tg-user-header">
                        <div className="tg-user-avatar">
                          {(tgUserStatus.firstName || 'T').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a' }}>
                            Conta #{activeTgSlot}: {tgUserStatus.firstName}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                            {tgUserStatus.username ? `@${tgUserStatus.username}` : ''} {tgUserStatus.phone ? `(${tgUserStatus.phone})` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                        <span className="tg-stat-pill">
                          <Users size={14} /> {tgUserStatus.totalContacts ? `${tgUserStatus.totalContacts} contatos na agenda` : 'Agenda sincronizada na nuvem'}
                        </span>
                        {tgUserStatus.totalRecentContacts > 0 && (
                          <span className="tg-stat-pill" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                            💬 {tgUserStatus.totalRecentContacts} interagidos (30 dias)
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: '0.76rem', color: '#0369a1', marginTop: '8px', marginBottom: 0 }}>
                        {tgConnectedCount > 1
                          ? `🔄 Rodízio automático ativo entre ${tgConnectedCount} contas de Telegram nos disparos em massa.`
                          : 'Você pode conectar até 5 contas nas abas Conta #1 a Conta #5 acima para rodízio.'}
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', width: '100%', flexWrap: 'wrap' }}>
                      <button 
                        className="btn-primary" 
                        style={{ flex: 1, backgroundColor: '#0284c7' }}
                        onClick={handleSyncTgContacts}
                        disabled={tgIsSyncing}
                      >
                        <Refresh size={16} /> {tgIsSyncing ? 'Sincronizando contatos...' : `Sincronizar Contatos (Conta #${activeTgSlot})`}
                      </button>
                      <button 
                        className="btn-secondary"
                        style={{ color: '#ef4444', borderColor: '#fca5a5' }}
                        onClick={handleDisconnectTgUser}
                        title="Desconectar sessão desta conta"
                      >
                        <Close size={16} /> Sair
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="form-state">
                    <p style={{ color: '#64748b', fontSize: '0.86rem', marginBottom: '14px', lineHeight: 1.4 }}>
                      Conecte a <strong>Conta #{activeTgSlot}</strong> do Telegram para <strong>puxar automaticamente seus contatos</strong> e disparar mensagens em rodízio.
                    </p>

                    {!tgCodeSent ? (
                      <div>
                        <div className="form-group" style={{ marginBottom: '16px' }}>
                          <label>Seu Telefone do Telegram</label>
                          <PhoneInput 
                            value={tgUserPhone}
                            onChange={(e164) => setTgUserPhone(e164)}
                            placeholder="Telefone da conta"
                          />
                        </div>

                        {/* Configurações Avançadas Opcionais */}
                        <div style={{ marginBottom: '14px' }}>
                          <button
                            type="button"
                            onClick={() => setTgShowAdvanced(!tgShowAdvanced)}
                            style={{ background: 'none', border: 'none', color: '#0284c7', fontSize: '0.78rem', cursor: 'pointer', padding: 0 }}
                          >
                            {tgShowAdvanced ? '▲ Ocultar API ID/Hash próprio' : '▼ Usar API ID / Hash próprio (Opcional)'}
                          </button>
                          {tgShowAdvanced && (
                            <div style={{ marginTop: '10px', padding: '10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                              <div style={{ marginBottom: '8px' }}>
                                <label style={{ fontSize: '0.75rem', color: '#475569', display: 'block', marginBottom: '4px' }}>Custom API ID</label>
                                <input 
                                  type="text" 
                                  placeholder="Ex: 2040 (padrão)" 
                                  value={tgCustomApiId} 
                                  onChange={e => setTgCustomApiId(e.target.value)}
                                  style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                />
                              </div>
                              <div>
                                <label style={{ fontSize: '0.75rem', color: '#475569', display: 'block', marginBottom: '4px' }}>Custom API Hash</label>
                                <input 
                                  type="text" 
                                  placeholder="Ex: b18441a1... (padrão)" 
                                  value={tgCustomApiHash} 
                                  onChange={e => setTgCustomApiHash(e.target.value)}
                                  style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <button 
                          className="btn-primary" 
                          style={{ width: '100%', backgroundColor: '#0284c7' }}
                          onClick={handleSendTgCode}
                          disabled={tgIsSendingCode || !tgUserPhone}
                        >
                          <Send size={16} /> {tgIsSendingCode ? 'Enviando Código...' : 'Enviar Código de Acesso'}
                        </button>
                      </div>
                    ) : (
                      <div>
                        <div style={{ backgroundColor: '#e0f2fe', padding: '10px 12px', borderRadius: '8px', color: '#0369a1', fontSize: '0.82rem', marginBottom: '14px' }}>
                          Enviamos um código de 5 dígitos para o aplicativo oficial do Telegram no seu celular ({tgUserPhone}).
                        </div>

                        <div className="form-group" style={{ marginBottom: '14px' }}>
                          <label>Código de Confirmação (5 dígitos)</label>
                          <input 
                            type="text" 
                            placeholder="Ex: 12345" 
                            value={tgUserCode}
                            onChange={(e) => setTgUserCode(e.target.value)}
                            autoFocus
                            style={{ letterSpacing: '4px', fontSize: '1.1rem', textAlign: 'center', fontWeight: 700 }}
                          />
                        </div>

                        {tgNeedPassword && (
                          <div className="form-group" style={{ marginBottom: '14px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0369a1', fontWeight: 600 }}>
                              <span>🔒</span> Senha de Duas Etapas (2FA Cloud Password)
                            </label>
                            <input 
                              type="password" 
                              placeholder="Digite sua senha 2FA do Telegram" 
                              value={tgUserPassword}
                              onChange={(e) => setTgUserPassword(e.target.value)}
                              autoFocus
                              style={{ border: '1.5px solid #0284c7', backgroundColor: '#f0f9ff' }}
                            />
                            <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                              Esta é a senha em nuvem definida nas configurações de privacidade e segurança do seu Telegram.
                            </p>
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button 
                            className="btn-primary" 
                            style={{ flex: 1, backgroundColor: '#0284c7' }}
                            onClick={handleSignInTg}
                            disabled={tgIsSigningIn || !tgUserCode.trim()}
                          >
                            <CheckDouble size={16} /> {tgIsSigningIn ? 'Conectando...' : 'Confirmar e Conectar'}
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => { setTgCodeSent(false); setTgNeedPassword(false); }}
                            disabled={tgIsSigningIn}
                          >
                            Voltar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ABA 2: BOTFATHER (BOT API TRADICIONAL) */}
            {tgTab === 'bot' && (
              <div>
                {tgStatus === 'connected' && tgBotInfo ? (
                  <div className="success-state">
                    <CheckDouble size={48} color="#0284C7" />
                    <p>Seu Bot do Telegram está online e recebendo mensagens!</p>
                    <div style={{ marginTop: '-8px', marginBottom: '16px', fontSize: '0.9rem', color: '#0284C7', fontWeight: 600 }}>
                      @{tgBotInfo.username} {tgBotInfo.first_name ? `(${tgBotInfo.first_name})` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '8px', flexWrap: 'wrap' }}>
                      <button 
                        className="btn-secondary" 
                        onClick={() => disconnectTelegram(false)}
                        disabled={isLoadingTG}
                        title="Desconecta a sessão em tempo real mas mantém o token no banco"
                      >
                        <Refresh size={16} /> {isLoadingTG ? 'Aguarde...' : 'Desconectar Bot'}
                      </button>
                      <button 
                        className="btn-secondary" 
                        style={{ color: '#EF4444', borderColor: '#FCA5A5' }}
                        onClick={() => disconnectTelegram(true)}
                        disabled={isLoadingTG}
                        title="Exclui o token permanentemente do banco"
                      >
                        <Close size={16} /> Limpar Token
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="form-state">
                    <p style={{ color: '#71717A', fontSize: '0.86rem', marginBottom: '14px', lineHeight: 1.4 }}>
                      Crie um robô no <strong>@BotFather</strong> do Telegram e cole o token abaixo para atendimento automatizado.
                    </p>
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label style={{ margin: 0 }}>Bot Token</label>
                        {tgToken && (
                          <span style={{ fontSize: '0.75rem', color: '#16A34A', fontWeight: 600 }}>
                            ● Salvo no Banco
                          </span>
                        )}
                      </div>
                      <input 
                        type="text" 
                        placeholder="Ex: 123456789:ABCdefGHI..." 
                        value={tgToken}
                        onChange={(e) => setTgToken(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button 
                        className="btn-primary" 
                        style={{ flex: 1 }}
                        onClick={connectTelegram} 
                        disabled={!tgToken.trim() || isLoadingTG}
                      >
                        {isLoadingTG ? 'Conectando...' : (tgToken ? 'Salvar & Conectar Bot' : 'Conectar Bot')}
                      </button>
                      {tgToken && (
                        <button 
                          className="btn-secondary"
                          onClick={() => disconnectTelegram(true)}
                          disabled={isLoadingTG}
                          title="Excluir token do banco"
                        >
                          <Close size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Cal.com Card */}
        <div className="connection-card">
          <div className="connection-card-header">
            <div className="connection-icon" style={{ backgroundColor: '#F3E8FF', color: '#9333EA' }}>
              <CalendarIcon size={24} />
            </div>
            <div className="connection-title">
              <h2>Cal.com / Agenda</h2>
              <span className={`status-badge status-${calStatus}`}>
                {calStatus === 'connected' ? 'Conectado' : 'Desconectado'}
              </span>
            </div>
          </div>

          <div className="connection-body">
            {calStatus === 'connected' ? (
              <div className="success-state">
                <CheckDouble size={48} color="#9333EA" />
                <p>Sua API do Cal.com está conectada e pronta para agendamentos!</p>
                <button className="btn-secondary" style={{ marginTop: '16px' }} onClick={async () => {
                  localStorage.removeItem(`unne_cal_api_key_ws_${workspaceId}`);
                  localStorage.removeItem('unne_cal_api_key');
                  setCalToken('');
                  setCalStatus('disconnected');
                  try {
                    await fetch('/api/calendar/settings', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ workspace_id: workspaceId, cal_api_key: '' })
                    });
                    window.dispatchEvent(new Event('channels-updated'));
                  } catch (e) {
                    console.error(e);
                  }
                }}>
                  <Refresh size={16} /> Desconectar
                </button>
              </div>
            ) : (
              <div className="form-state">
                <p style={{ color: '#71717A', fontSize: '0.9rem', marginBottom: '16px' }}>
                  Para conectar sua Agenda, insira sua <strong>API Key</strong> do Cal.com.
                </p>
                <div className="form-group">
                  <label>API Key</label>
                  <input 
                    type="password" 
                    placeholder="Ex: cal_live_xxxxxxxxxxxxxxxx" 
                    value={calToken}
                    onChange={(e) => setCalToken(e.target.value)}
                  />
                </div>
                <button className="btn-primary" onClick={connectCalCom} disabled={!calToken.trim() || isLoadingCal}>
                  {isLoadingCal ? 'Conectando...' : 'Conectar Conta'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* E-mail Hostinger Card */}
        <EmailConnectionCard workspaceId={workspaceId} />
        <KapsoConnectionCard />
      </div>

      {/* Database Connection & Environment Variables Card - Restrito a Admin */}
      {isAdmin && <DatabaseConnectionCard />}

      {/* Workspace Regional Settings & International DDI */}
      <div className="connection-card" style={{ marginTop: '24px' }}>
        <div className="connection-card-header">
          <div className="connection-icon" style={{ backgroundColor: '#FEF3C7', color: '#D97706' }}>
            <span style={{ fontSize: '1.4rem' }}>🌐</span>
          </div>
          <div className="connection-title">
            <h2>País e DDI Padrão do Workspace (Tailândia / Internacional)</h2>
            <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '4px' }}>
              Define as regras de DDI e telefonia para cadastros, importações e disparos de WhatsApp quando números não tiverem o código internacional (+).
            </p>
          </div>
        </div>
        <div className="connection-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>País e DDI Operacional</span>
              {isSavingSettings && <span style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>Salvando...</span>}
            </label>
            <select
              name="default_country"
              value={settings.default_country || 'TH'}
              onChange={handleCountryDdiChange}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                fontSize: '0.95rem'
              }}
            >
              {COUNTRIES.filter(c => c.code !== 'OTHER').map(c => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} (+{c.ddi}) {c.code === 'TH' ? '★ Padrão Tailândia' : ''}
                </option>
              ))}
            </select>
          </div>
          <div style={{ backgroundColor: '#F8FAFC', padding: '14px', borderRadius: '10px', fontSize: '0.85rem', color: 'var(--text-light)', border: '1px solid #E2E8F0', lineHeight: 1.5 }}>
            <strong style={{ color: '#0F172A' }}>🇹🇭 Modo Tailândia Ativo:</strong> Celulares locais (ex: <code>081-234-5678</code>) têm o zero inicial <code>0</code> removido automaticamente para o padrão E.164 (<code>+66812345678</code>), garantindo que as mensagens do WhatsApp sejam entregues sem erro. Números internacionais com <code>+</code> continuam sendo enviados para seus respectivos países.
          </div>
        </div>
      </div>

      <div className="connection-card" style={{ marginTop: '24px' }}>
        <div className="connection-card-header">
          <div className="connection-title">
            <h2>Filtro de Mensagens do WhatsApp</h2>
            <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '4px' }}>
              Selecione os tipos de interações que deseja receber no chat. O que estiver desmarcado será ignorado pelo sistema.
            </p>
          </div>
        </div>
        <div className="connection-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              name="allow_stories" 
              checked={settings.allow_stories} 
              onChange={handleFilterChange} 
              disabled={isSavingSettings}
            />
            <span>Receber respostas a <b>Stories (Status)</b></span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              name="allow_ephemeral" 
              checked={settings.allow_ephemeral} 
              onChange={handleFilterChange} 
              disabled={isSavingSettings}
            />
            <span>Receber <b>Mensagens Temporárias</b></span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              name="allow_groups" 
              checked={settings.allow_groups} 
              onChange={handleFilterChange} 
              disabled={isSavingSettings}
            />
            <span>Receber <b>Mensagens de Grupo</b></span>
          </label>
          {isSavingSettings && <span style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>Salvando...</span>}
        </div>
      </div>

      {/* Provedor de Inteligência Artificial - Restrito a Admin */}
      {isAdmin && (
        <div className="connection-card" style={{ marginTop: '24px' }}>
          <div className="connection-card-header">
            <div className="connection-icon" style={{ backgroundColor: '#F3E8FF', color: '#9333EA' }}>
              <Algorithm size={24} />
            </div>
            <div className="connection-title" style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2>Provedor de Inteligência Artificial</h2>
                  <span style={{ background: '#FEE2E2', color: '#991B1B', border: '1px solid #FECACA', padding: '3px 8px', borderRadius: '8px', fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    🔒 Apenas Admin
                  </span>
                </div>
              </div>
              <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', marginTop: '4px' }}>
                Conecte a API de IA compatível com os agentes do CRM.
              </p>
            </div>
          </div>
        <div className="connection-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div className="form-group">
            <label>Provedor de Inteligência Artificial</label>
            <select name="ai_provider" value={settings.ai_provider} onChange={handleLocalChange}>
              <option value="anythingllm">AnythingLLM (Self-hosted)</option>
              <option value="openai">OpenAI (ChatGPT / GPT-4o)</option>
              <option value="gemini">Google Gemini (Gemini 1.5 / 2.0)</option>
              <option value="custom">Custom / Outros (Groq, DeepSeek, OpenRouter, Ollama...)</option>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="bedrock">AWS Bedrock</option>
            </select>
          </div>

          {settings.ai_provider === 'anythingllm' && (
            <div style={{
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              color: '#92400E',
              padding: '12px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              lineHeight: '1.5'
            }}>
              <strong>💡 Importante sobre o AnythingLLM:</strong>
              <div style={{ marginTop: '4px' }}>
                O AnythingLLM precisa de uma chave de modelo (OpenAI, Groq, Ollama ou Gemini) configurada nas configurações internas dele (<strong>Settings &gt; LLM Preference</strong>) para conseguir gerar respostas. Caso ele esteja sem chave de LLM cadastrada lá, o chat não responderá.
              </div>
            </div>
          )}

          {settings.ai_provider === 'bedrock' && (
            <div style={{
              background: '#EFF6FF',
              border: '1px solid #BFDBFE',
              color: '#1E40AF',
              padding: '12px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              lineHeight: '1.5'
            }}>
              <strong>☁️ AWS Bedrock integrado:</strong>
              <div style={{ marginTop: '4px' }}>
                As credenciais da AWS (<code>AWS_ACCESS_KEY_ID</code> e <code>AWS_SECRET_ACCESS_KEY</code>) e a região (<code>AWS_REGION</code>) foram configuradas no arquivo <code>.env</code> do servidor. Se deixar os campos abaixo vazios, o sistema utilizará automaticamente as credenciais e o modelo padrão do servidor (<code>openai.gpt-oss-20b-1:0</code>).
              </div>
            </div>
          )}

          <div className="form-group">
            <label>
              {settings.ai_provider === 'anythingllm' ? 'Chave de API do AnythingLLM (Bearer Token)' :
               settings.ai_provider === 'openai' ? 'Chave de API OpenAI (sk-proj-...)' :
               settings.ai_provider === 'gemini' ? 'Chave de API Google AI Studio (AIzaSy...)' :
               settings.ai_provider === 'bedrock' ? 'AWS Secret Key / Credenciais (Opcional se no .env)' :
               'Chave de API (API Key)'}
            </label>
            <input 
              type="password" 
              name="ai_api_key" 
              placeholder={
                settings.ai_provider === 'anythingllm' ? 'Ex: SDD1V84-F1EMHXV-H0B7XHQ-3ZT4HS5' :
                settings.ai_provider === 'openai' ? 'Ex: sk-proj-...' :
                settings.ai_provider === 'gemini' ? 'Ex: AIzaSy...' :
                settings.ai_provider === 'bedrock' ? 'Deixe em branco para usar do .env ou ACCESS_KEY:SECRET_KEY' :
                'Ex: gsk_... ou sk-...'
              } 
              value={settings.ai_api_key} 
              onChange={handleLocalChange}
            />
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>
                {settings.ai_provider === 'anythingllm' ? 'Slug do Workspace no AnythingLLM' :
                 settings.ai_provider === 'gemini' ? 'Modelo Gemini' :
                 settings.ai_provider === 'openai' ? 'Modelo OpenAI' :
                 settings.ai_provider === 'bedrock' ? 'ID do Modelo Bedrock' :
                 'Nome do Modelo'}
              </label>
              <input 
                type="text" 
                name="ai_model" 
                placeholder={
                  settings.ai_provider === 'anythingllm' ? 'Ex: meu-workspace' :
                  settings.ai_provider === 'gemini' ? 'Ex: gemini-1.5-flash ou gemini-2.0-flash' :
                  settings.ai_provider === 'openai' ? 'Ex: gpt-4o-mini ou gpt-4o' :
                  settings.ai_provider === 'bedrock' ? 'Ex: openai.gpt-oss-20b-1:0 ou anthropic.claude-3-haiku-20240307-v1:0' :
                  'Ex: llama-3.3-70b-versatile, deepseek-chat...'
                } 
                value={settings.ai_model} 
                onChange={handleLocalChange}
              />
            </div>
            
            <div className="form-group" style={{ flex: 1 }}>
              <label>
                {settings.ai_provider === 'anythingllm' ? 'URL da API do AnythingLLM' :
                 settings.ai_provider === 'custom' ? 'Endpoint OpenAI-compatível' :
                 settings.ai_provider === 'bedrock' ? 'Região AWS (Opcional)' :
                 'Base URL (Opcional)'}
              </label>
              <input 
                type="text" 
                name="ai_base_url" 
                placeholder={
                  settings.ai_provider === 'anythingllm' ? 'Ex: https://area-51-anything-llm.mypaeg.easypanel.host/api/v1' :
                  settings.ai_provider === 'custom' ? 'Ex: https://api.groq.com/openai/v1 ou https://api.deepseek.com/v1' :
                  settings.ai_provider === 'bedrock' ? 'Ex: us-east-1 (padrão us-east-1)' :
                  'Ex: https://api.openai.com/v1'
                } 
                value={settings.ai_base_url} 
                onChange={handleLocalChange}
              />
            </div>
          </div>

          {aiTestResult && (
            <div style={{
              padding: '12px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              lineHeight: '1.5',
              background: aiTestResult.success ? '#ECFDF5' : '#FEF2F2',
              border: `1px solid ${aiTestResult.success ? '#A7F3D0' : '#FECACA'}`,
              color: aiTestResult.success ? '#065F46' : '#991B1B'
            }}>
              <strong>{aiTestResult.success ? '✅ Teste Realizado com Sucesso!' : '❌ Falha no Teste de Conexão:'}</strong>
              <div style={{ marginTop: '6px', whiteSpace: 'pre-wrap' }}>
                {aiTestResult.success ? `Resposta do Modelo (${aiTestResult.provider || settings.ai_provider}): "${aiTestResult.reply}"` : aiTestResult.error}
              </div>
            </div>
          )}
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
            <button 
              type="button"
              className="btn-secondary" 
              onClick={handleTestAi} 
              disabled={isTestingAi}
              style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #D1D5DB', background: '#F9FAFB', cursor: 'pointer', fontWeight: 500 }}
            >
              {isTestingAi ? 'Testando Conexão...' : '⚡ Testar Conexão de IA'}
            </button>
            <button className="btn-primary" onClick={saveSettings} disabled={isSavingSettings}>
              {isSavingSettings ? 'Salvando...' : 'Salvar Configurações de IA'}
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Alerta de Acesso Restrito para Perfis Não-Admin */}
      {!isAdmin && (
        <div style={{
          marginTop: '24px',
          padding: '16px 20px',
          backgroundColor: '#F8FAFC',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: '#64748B',
          fontSize: '0.9rem'
        }}>
          <span style={{ fontSize: '1.3rem' }}>🔒</span>
          <div>
            <strong style={{ color: '#334155' }}>Acesso Restrito:</strong> As configurações de <strong>Banco de Dados</strong> e <strong>Provedor de IA</strong> são restritas e visíveis exclusivamente para administradores.
          </div>
        </div>
      )}
    </div>
  );
}

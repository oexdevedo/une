import React, { useState, useEffect, useRef } from 'react';
import './MassMessage.css';
import {
  Users,
  Message,
  Sliders,
  Play,
  Pause,
  Refresh,
  Reload,
  Clock,
  Send,
  Attachment,
  Upload,
  Bulletlist,
  Plus,
  Calendar,
  FileText,
  ChartBarBig,
  Check,
  Close,
  WarningDiamond,
  Trash,
  Telegram,
  Smartphone,
  Shield
} from 'pixelarticons/react';
import { getWorkspaceId } from '../../utils/workspace';
import { parseContactLines, resultToText } from '../../utils/contactParser';

export default function MassMessage() {
  const workspaceId = getWorkspaceId();
  const draftStorageKey = `unne_mass_draft_ws_${workspaceId}`;

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const initialDraft = loadDraft();

  const [activeTab, setActiveTab] = useState(initialDraft.activeTab || 'mensagem');
  const [channel, setChannel] = useState(initialDraft.channel || 'whatsapp'); // 'whatsapp' | 'kapso' | 'telegram'
  const [waStatus, setWaStatus] = useState('disconnected');
  const [kapsoStatus, setKapsoStatus] = useState('disconnected');
  const [kapsoPhone, setKapsoPhone] = useState('');
  const [kapsoMetaTemplates, setKapsoMetaTemplates] = useState([]);
  const [kapsoTemplateName, setKapsoTemplateName] = useState('');
  const [kapsoTemplateUrlSuffix, setKapsoTemplateUrlSuffix] = useState('');
  const [kapsoTemplateHeaderImage, setKapsoTemplateHeaderImage] = useState('');
  const [showCreateKapsoTpl, setShowCreateKapsoTpl] = useState(false);
  const [creatingKapsoTpl, setCreatingKapsoTpl] = useState(false);
  const [newKapsoTpl, setNewKapsoTpl] = useState({
    name: '',
    category: 'MARKETING',
    header_text: '',
    body_text: 'Olá {{nome}}, temos uma novidade especial para você! Clique no botão abaixo para conferir.',
    footer_text: 'Responda SAIR para não receber mais ofertas',
    cta_url_label: 'Ver oferta agora',
    cta_url: 'https://',
    cta_url_example: 'promocao',
    include_opt_out_button: true
  });
  const [waConnectedCount, setWaConnectedCount] = useState(0);
  const [waSlots, setWaSlots] = useState([]);
  const [tgConnectedCount, setTgConnectedCount] = useState(0);
  const [tgStatus, setTgStatus] = useState('disconnected');
  const [tgBotInfo, setTgBotInfo] = useState(null);
  const [isImportingChannel, setIsImportingChannel] = useState(false);

  const [messageText, setMessageText] = useState(
    initialDraft.messageText !== undefined
      ? initialDraft.messageText
      : 'Oi {primeiro_nome}! {Tudo bem?|Como vai?}\n\nAqui é a equipe Unne, passando para avisar sobre a nossa novidade.'
  );
  const [previewText, setPreviewText] = useState('');
  
  // Listas e Contatos reais do banco (suporta seleção de 1 ou mais listas simultaneamente)
  const [lists, setLists] = useState([]);
  const [selectedListIds, setSelectedListIds] = useState(() => {
    if (Array.isArray(initialDraft.selectedListIds) && initialDraft.selectedListIds.length > 0) {
      return initialDraft.selectedListIds.map(String).filter(Boolean);
    }
    if (initialDraft.selectedListId) {
      return String(initialDraft.selectedListId).split(',').map(s => s.trim()).filter(Boolean);
    }
    return [];
  });
  const selectedListId = selectedListIds.slice().sort((a, b) => Number(a) - Number(b)).join(',');
  const primaryListId = selectedListIds[0] || '';
  const setSelectedListId = (val) => {
    if (!val) {
      setSelectedListIds([]);
      return;
    }
    const arr = Array.isArray(val)
      ? val.map(String).filter(Boolean)
      : String(val).split(',').map(s => s.trim()).filter(Boolean);
    setSelectedListIds(Array.from(new Set(arr)));
  };
  const toggleListSelection = (id) => {
    const strId = String(id);
    setSelectedListIds(prev => {
      if (prev.includes(strId)) {
        return prev.filter(item => item !== strId);
      }
      return [...prev, strId];
    });
  };
  const [contacts, setContacts] = useState([]);
  const [isLoadingLists, setIsLoadingLists] = useState(false);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);

  // Modal de Listas Salvas
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [isCreatingList, setIsCreatingList] = useState(false);

  // Modal de Templates e Seleção Múltipla de Mensagens
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [selectedTemplates, setSelectedTemplates] = useState(() => {
    if (Array.isArray(initialDraft.selectedTemplates) && initialDraft.selectedTemplates.length > 0) {
      return initialDraft.selectedTemplates;
    }
    return [];
  });
  const [activeTemplateIndex, setActiveTemplateIndex] = useState(0);
  const [multiMessageMode, setMultiMessageMode] = useState(initialDraft.multiMessageMode || 'rotate'); // 'rotate' | 'sequence'
  const [newQuickTemplateTitle, setNewQuickTemplateTitle] = useState('');
  const [newQuickTemplateContent, setNewQuickTemplateContent] = useState('');
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);

  // Anexo e CSV
  const [attachment, setAttachment] = useState(null);
  const fileInputRef = useRef(null);
  const csvInputRef = useRef(null);
  const [defaultDdi, setDefaultDdi] = useState('66');

  useEffect(() => {
    fetch(`/api/workspaces/${workspaceId}/settings`)
      .then(res => res.json())
      .then(data => {
        if (data && data.default_ddi) setDefaultDdi(data.default_ddi);
      })
      .catch(() => {});
  }, [workspaceId]);

  // Configurações Anti-Ban Inteligentes (Padrão Evolution API & Ferramentas Profissionais)
  const [minDelay, setMinDelay] = useState(initialDraft.minDelay || 25);
  const [maxDelay, setMaxDelay] = useState(initialDraft.maxDelay || 50);
  const [batchSize, setBatchSize] = useState(initialDraft.batchSize || 12);
  const [batchPause, setBatchPause] = useState(initialDraft.batchPause || 120);
  const [simulateTyping, setSimulateTyping] = useState(initialDraft.simulateTyping !== undefined ? initialDraft.simulateTyping : true);
  const [enableDailyLimit, setEnableDailyLimit] = useState(initialDraft.enableDailyLimit !== undefined ? initialDraft.enableDailyLimit : true);
  const [dailySafeLimit, setDailySafeLimit] = useState(initialDraft.dailySafeLimit || 35);
  const [enableAntiHash, setEnableAntiHash] = useState(initialDraft.enableAntiHash !== undefined ? initialDraft.enableAntiHash : true);
  const [enableOptOutFooter, setEnableOptOutFooter] = useState(initialDraft.enableOptOutFooter !== undefined ? initialDraft.enableOptOutFooter : true);
  const [optOutFooterText, setOptOutFooterText] = useState(initialDraft.optOutFooterText || "Caso não queira mais receber novidades, responda 'SAIR'.");
  const [safeHoursOnly, setSafeHoursOnly] = useState(initialDraft.safeHoursOnly !== undefined ? initialDraft.safeHoursOnly : false);
  const [selectedAntiBanProfile, setSelectedAntiBanProfile] = useState(initialDraft.selectedAntiBanProfile || 'recommended');

  const applyAntiBanProfile = (profile) => {
    setSelectedAntiBanProfile(profile);
    if (profile === 'warmup') {
      setMinDelay(45);
      setMaxDelay(90);
      setBatchSize(8);
      setBatchPause(180);
      setSimulateTyping(true);
      setEnableDailyLimit(true);
      setDailySafeLimit(25);
      setEnableAntiHash(true);
      setEnableOptOutFooter(true);
    } else if (profile === 'recommended') {
      setMinDelay(25);
      setMaxDelay(50);
      setBatchSize(12);
      setBatchPause(120);
      setSimulateTyping(true);
      setEnableDailyLimit(true);
      setDailySafeLimit(35);
      setEnableAntiHash(true);
      setEnableOptOutFooter(true);
    } else if (profile === 'mature') {
      setMinDelay(15);
      setMaxDelay(35);
      setBatchSize(20);
      setBatchPause(60);
      setSimulateTyping(true);
      setEnableDailyLimit(true);
      setDailySafeLimit(70);
      setEnableAntiHash(true);
      setEnableOptOutFooter(false);
    }
  };

  // Persiste rascunho e configurações para não perder ao trocar de aba/página
  useEffect(() => {
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify({
        activeTab,
        channel,
        messageText,
        selectedTemplates,
        multiMessageMode,
        selectedListIds,
        selectedListId,
        minDelay,
        maxDelay,
        batchSize,
        batchPause,
        simulateTyping,
        enableDailyLimit,
        dailySafeLimit,
        enableAntiHash,
        enableOptOutFooter,
        optOutFooterText,
        safeHoursOnly,
        selectedAntiBanProfile
      }));
    } catch (e) {}
  }, [
    draftStorageKey,
    activeTab,
    channel,
    messageText,
    selectedTemplates,
    multiMessageMode,
    selectedListIds,
    selectedListId,
    minDelay,
    maxDelay,
    batchSize,
    batchPause,
    simulateTyping,
    enableDailyLimit,
    dailySafeLimit,
    enableAntiHash,
    enableOptOutFooter,
    optOutFooterText,
    safeHoursOnly,
    selectedAntiBanProfile
  ]);

  // Disparo, Pausa, Retomada e Logs
  const [isDispatching, setIsDispatching] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [resumeIndex, setResumeIndex] = useState(0);
  const [processedKeys, setProcessedKeys] = useState([]);
  const isStopRequestedRef = useRef(false);
  const isPauseRequestedRef = useRef(false);
  const sleepResolveRef = useRef(null);
  const [dispatchLogs, setDispatchLogs] = useState([
    { id: 1, time: new Date().toLocaleTimeString('pt-BR'), type: 'info', text: 'Sistema pronto. Selecione uma lista de contatos e inicie o disparo.' }
  ]);
  const [stats, setStats] = useState({ total: 0, sent: 0, failed: 0 });

  const getCheckpointKey = (listId = selectedListId) => `unne_mass_checkpoint_ws_${workspaceId}_list_${listId}`;

  const getContactUniqueKey = (contact, idx) => {
    if (!contact) return `idx_${idx}`;
    return String(contact.id || contact.phone || contact.remote_jid || `idx_${idx}`);
  };

  const saveCheckpoint = (listId, data) => {
    if (!listId) return;
    try {
      localStorage.setItem(getCheckpointKey(listId), JSON.stringify({
        ...data,
        updatedAt: Date.now()
      }));
    } catch (e) {
      console.error('Erro ao salvar checkpoint de disparo:', e);
    }
  };

  const clearCheckpoint = (listId = selectedListId) => {
    if (!listId) return;
    try {
      localStorage.removeItem(getCheckpointKey(listId));
    } catch (e) {}
  };

  const interruptibleSleep = (ms) => new Promise((resolve) => {
    const timer = setTimeout(() => {
      sleepResolveRef.current = null;
      resolve();
    }, ms);
    sleepResolveRef.current = () => {
      clearTimeout(timer);
      sleepResolveRef.current = null;
      resolve();
    };
  });

  const applyServerCampaignState = (camp) => {
    if (!camp) return false;
    const isRunning = camp.status === 'running';
    const isPausedState = camp.status === 'paused' && camp.resumeIndex > 0;
    setIsDispatching(isRunning);
    setIsPaused(isPausedState);
    setResumeIndex(Number(camp.resumeIndex) || 0);
    setProcessedKeys(Array.isArray(camp.processedKeys) ? camp.processedKeys : []);
    setStats({
      total: Number(camp.total) || contacts.length,
      sent: Number(camp.sent) || 0,
      failed: Number(camp.failed) || 0
    });
    if (Array.isArray(camp.logs) && camp.logs.length > 0) {
      setDispatchLogs(camp.logs);
    }
    if (camp.resumeIndex > 0 || isPausedState || isRunning) {
      saveCheckpoint(camp.listId || selectedListId, {
        resumeIndex: Number(camp.resumeIndex) || 0,
        sent: Number(camp.sent) || 0,
        failed: Number(camp.failed) || 0,
        processedKeys: Array.isArray(camp.processedKeys) ? camp.processedKeys : [],
        channel: camp.channel || channel
      });
    } else if (camp.status === 'completed' || camp.status === 'idle') {
      clearCheckpoint(camp.listId || selectedListId);
    }
    return true;
  };

  const handlePauseDispatch = async () => {
    isPauseRequestedRef.current = true;
    if (sleepResolveRef.current) sleepResolveRef.current();
    try {
      const res = await fetch('/api/mass-dispatch/pause', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, list_id: selectedListId })
      });
      const data = await res.json();
      if (data && data.campaign) {
        applyServerCampaignState(data.campaign);
        return;
      }
    } catch (e) {
      console.error('Erro ao pausar disparo no servidor:', e);
    }
    const time = new Date().toLocaleTimeString('pt-BR');
    setDispatchLogs(prev => [...prev, {
      id: Date.now() + Math.random(),
      time,
      type: 'warning',
      text: '⏸️ Solicitação de pausa recebida. Salvando posição atual da fila...'
    }]);
  };

  const handleStopDispatch = async () => {
    if (isDispatching && !confirm('Deseja encerrar o disparo e zerar o progresso desta lista? (Se quiser apenas pausar para continuar depois, clique em "Pausar Disparo").')) {
      return;
    }
    isStopRequestedRef.current = true;
    isPauseRequestedRef.current = false;
    if (sleepResolveRef.current) sleepResolveRef.current();
    clearCheckpoint(selectedListId);
    setIsPaused(false);
    setResumeIndex(0);
    setProcessedKeys([]);
    try {
      const res = await fetch('/api/mass-dispatch/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, list_id: selectedListId })
      });
      const data = await res.json();
      if (data && data.campaign) {
        applyServerCampaignState(data.campaign);
        return;
      }
    } catch (e) {
      console.error('Erro ao parar disparo no servidor:', e);
    }
    const time = new Date().toLocaleTimeString('pt-BR');
    setDispatchLogs(prev => [...prev, {
      id: Date.now() + Math.random(),
      time,
      type: 'warning',
      text: '⏹️ Solicitação de encerramento recebida. Parando envio e zerando fila...'
    }]);
  };

  const handleResetProgress = async () => {
    if (!confirm('Deseja descartar o progresso salvo e voltar a fila para o início (contato #1)?')) return;
    clearCheckpoint(selectedListId);
    setIsPaused(false);
    setResumeIndex(0);
    setProcessedKeys([]);
    setStats({ total: contacts.length, sent: 0, failed: 0 });
    try {
      const res = await fetch('/api/mass-dispatch/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, list_id: selectedListId })
      });
      const data = await res.json();
      if (data && data.campaign) {
        applyServerCampaignState(data.campaign);
        return;
      }
    } catch (e) {
      console.error('Erro ao zerar fila no servidor:', e);
    }
    const time = new Date().toLocaleTimeString('pt-BR');
    setDispatchLogs(prev => [...prev, {
      id: Date.now() + Math.random(),
      time,
      type: 'info',
      text: '🔄 Progresso reiniciado. O próximo disparo começará do primeiro contato da lista.'
    }]);
  };

  // 1. Carrega as Listas do Workspace
  const fetchLists = async (preferredId) => {
    setIsLoadingLists(true);
    try {
      const res = await fetch(`/api/lists?workspace_id=${workspaceId}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setLists(data);
        if (preferredId) {
          setSelectedListId(String(preferredId));
        } else if (data.length > 0 && !selectedListId) {
          setSelectedListId(String(data[0].id));
        }
      }
    } catch (err) {
      console.error('Erro ao buscar listas:', err);
    } finally {
      setIsLoadingLists(false);
    }
  };

  // 2. Carrega os Contatos da Lista Selecionada
  const fetchContacts = async (listId) => {
    if (!listId) {
      setContacts([]);
      return;
    }
    setIsLoadingContacts(true);
    try {
      const res = await fetch(`/api/contacts?workspace_id=${workspaceId}&list_id=${listId}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setContacts(data);
      } else {
        setContacts([]);
      }
    } catch (err) {
      console.error('Erro ao carregar contatos da lista:', err);
      setContacts([]);
    } finally {
      setIsLoadingContacts(false);
    }
  };

  const fetchChannelStatuses = async () => {
    try {
      const [waRes, tgRes, tgUserRes, kapsoRes] = await Promise.all([
        fetch(`/api/connections/whatsapp?workspace_id=${workspaceId}`),
        fetch(`/api/connections/telegram?workspace_id=${workspaceId}`),
        fetch(`/api/connections/telegram-user?workspace_id=${workspaceId}`).catch(() => null),
        fetch(`/api/connections/kapso?workspace_id=${workspaceId}`).catch(() => null)
      ]);
      const waData = await waRes.json();
      const tgData = await tgRes.json();
      const tgUserData = tgUserRes && tgUserRes.ok ? await tgUserRes.json().catch(() => null) : null;
      const kapsoData = kapsoRes && kapsoRes.ok ? await kapsoRes.json().catch(() => null) : null;

      setWaStatus(waData.status || 'disconnected');
      if (kapsoData?.success && kapsoData?.config?.has_api_key && kapsoData?.config?.phone_number_id) {
        setKapsoStatus('connected');
        setKapsoPhone(kapsoData.config.display_phone_number || kapsoData.config.phone_number_id);
        fetch(`/api/connections/kapso/templates?workspace_id=${workspaceId}`)
          .then(r => r.json())
          .then(d => {
            if (d?.success && Array.isArray(d.templates)) {
              setKapsoMetaTemplates(d.templates);
              const firstApproved = d.templates.find(t => t.status === 'APPROVED') || d.templates[0];
              if (firstApproved) {
                setKapsoTemplateName(prev => prev || firstApproved.name);
              }
            }
          })
          .catch(() => {});
      } else {
        setKapsoStatus('disconnected');
        setKapsoPhone('');
      }
      setWaConnectedCount(typeof waData.connectedCount === 'number' ? waData.connectedCount : (waData.status === 'connected' ? 1 : 0));
      if (Array.isArray(waData.slots)) {
        setWaSlots(waData.slots);
      }

      if (tgUserData && (tgUserData.anyConnected || tgUserData.connected)) {
        setTgStatus('connected');
        setTgConnectedCount(typeof tgUserData.connectedCount === 'number' ? tgUserData.connectedCount : 1);
        setTgBotInfo({
          username: tgUserData.username || tgUserData.phone || '',
          first_name: tgUserData.firstName || 'Minha Conta Telegram',
          isUserAccount: true
        });
      } else if (tgData && tgData.status === 'connected') {
        setTgStatus('connected');
        setTgConnectedCount(1);
        if (tgData.botInfo) {
          setTgBotInfo(tgData.botInfo);
        }
      } else {
        setTgStatus('disconnected');
        setTgConnectedCount(0);
      }
    } catch (e) {
      console.error('Erro ao verificar status das conexões:', e);
    }
  };

  useEffect(() => {
    fetchLists();
    fetchChannelStatuses();
    const interval = setInterval(fetchChannelStatuses, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedListId) {
      fetchContacts(selectedListId);
    } else {
      setContacts([]);
      setIsPaused(false);
      setResumeIndex(0);
      setProcessedKeys([]);
    }
  }, [selectedListId]);

  // Sincroniza em tempo real com o motor de disparo em segundo plano no servidor
  // Assim o disparo continua ativo mesmo se o usuário navegar para outras abas/páginas ou fechar o navegador
  useEffect(() => {
    let isMounted = true;
    const syncWithServer = async () => {
      try {
        const res = await fetch(`/api/mass-dispatch/status?workspace_id=${workspaceId}&list_id=${selectedListId || ''}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted || !data || !data.success) return;

        // Se existe uma campanha rodando em outra lista deste workspace e a lista atual não está rodando, seleciona a lista ativa
        if (
          data.activeInWorkspace &&
          data.activeInWorkspace.status === 'running' &&
          String(data.activeInWorkspace.listId) !== String(selectedListId)
        ) {
          setSelectedListId(String(data.activeInWorkspace.listId));
          applyServerCampaignState(data.activeInWorkspace);
          return;
        }

        if (data.campaign) {
          applyServerCampaignState(data.campaign);
        }
      } catch (e) {}
    };

    syncWithServer();
    const timer = setInterval(syncWithServer, 1500);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [workspaceId, selectedListId, contacts.length]);

  // Restaura progresso salvo (checkpoint local) sempre que a lista de contatos carregada mudar
  useEffect(() => {
    if (!selectedListId || contacts.length === 0 || isDispatching) return;
    try {
      const raw = localStorage.getItem(getCheckpointKey(selectedListId));
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && typeof saved.resumeIndex === 'number' && saved.resumeIndex > 0 && saved.resumeIndex < contacts.length) {
          setIsPaused(true);
          setResumeIndex(saved.resumeIndex);
          setProcessedKeys(Array.isArray(saved.processedKeys) ? saved.processedKeys : []);
          setStats({
            total: contacts.length,
            sent: saved.sent || 0,
            failed: saved.failed || 0
          });
          if (saved.channel === 'whatsapp' || saved.channel === 'kapso' || saved.channel === 'telegram') {
            setChannel(saved.channel);
          }
          return;
        }
      }
    } catch (e) {
      console.error('Erro ao ler checkpoint salvo:', e);
    }
    setIsPaused(false);
    setResumeIndex(0);
    setProcessedKeys([]);
    setStats({ total: contacts.length, sent: 0, failed: 0 });
  }, [selectedListId, contacts.length]);

  // Importar contatos das conversas do WhatsApp ou Telegram para a lista selecionada
  const handleImportChannelContacts = async (targetChannel) => {
    if (!primaryListId) {
      alert('Selecione ou crie uma lista antes de importar contatos.');
      return;
    }
    const channelName = targetChannel === 'telegram' ? 'Telegram' : 'WhatsApp';
    setIsImportingChannel(true);
    try {
      const res = await fetch(`/api/lists/${primaryListId}/import-channel-contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, channel: targetChannel })
      });
      const data = await res.json();
      if (data.success) {
        alert(`✅ ${data.count} contato(s) do ${channelName} importado(s) para a lista com sucesso!`);
        fetchLists();
        fetchContacts(selectedListId);
      } else {
        alert('Erro ao importar contatos: ' + (data.error || 'Erro desconhecido'));
      }
    } catch (err) {
      console.error(err);
      alert('Falha ao importar contatos do canal.');
    } finally {
      setIsImportingChannel(false);
    }
  };

  // Carrega Templates salvos ao iniciar e quando abrir o modal
  const fetchTemplatesList = async () => {
    try {
      const res = await fetch(`/api/templates?workspace_id=${workspaceId}`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setSavedTemplates(data);
        return;
      }
    } catch (err) {
      console.error(err);
    }
    const st = localStorage.getItem(`unne_templates_ws_${workspaceId}`) || localStorage.getItem('unne_templates');
    if (st) {
      try { setSavedTemplates(JSON.parse(st)); } catch (e) {}
    }
  };

  useEffect(() => {
    fetchTemplatesList();
  }, [isTemplateModalOpen, workspaceId]);

  const isTemplateSelected = (tplId) => {
    return selectedTemplates.some(t => String(t.id) === String(tplId));
  };

  const toggleTemplateSelection = (tpl) => {
    if (!tpl) return;
    setSelectedTemplates(prev => {
      const exists = prev.some(item => String(item.id) === String(tpl.id));
      let next;
      if (exists) {
        next = prev.filter(item => String(item.id) !== String(tpl.id));
      } else {
        next = [...prev, { id: tpl.id, title: tpl.title || 'Template', content: tpl.content || '' }];
      }
      if (next.length > 0) {
        const safeIdx = Math.min(activeTemplateIndex, next.length - 1);
        setActiveTemplateIndex(safeIdx);
        setMessageText(next[safeIdx].content || '');
      }
      return next;
    });
  };

  const handleSelectActiveTemplateTab = (idx) => {
    if (idx < 0 || idx >= selectedTemplates.length) return;
    setActiveTemplateIndex(idx);
    setMessageText(selectedTemplates[idx].content || '');
  };

  const handleMessageTextChange = (val) => {
    setMessageText(val);
    if (selectedTemplates.length > 0) {
      setSelectedTemplates(prev =>
        prev.map((item, idx) => (idx === activeTemplateIndex ? { ...item, content: val } : item))
      );
    }
  };

  const handleAddBlankMessageVariation = () => {
    setSelectedTemplates(prev => {
      const base = prev.length > 0
        ? prev
        : [{ id: `custom_1`, title: 'Mensagem #1', content: messageText || '' }];
      const nextNum = base.length + 1;
      const newItem = {
        id: `custom_${Date.now()}`,
        title: `Mensagem #${nextNum}`,
        content: ''
      };
      const next = [...base, newItem];
      setActiveTemplateIndex(next.length - 1);
      setMessageText('');
      return next;
    });
  };

  const handleRemoveSelectedTemplate = (idxToRemove) => {
    setSelectedTemplates(prev => {
      const next = prev.filter((_, idx) => idx !== idxToRemove);
      if (next.length > 0) {
        const nextIdx = Math.min(activeTemplateIndex, next.length - 1);
        setActiveTemplateIndex(nextIdx);
        setMessageText(next[nextIdx].content || '');
      }
      return next;
    });
  };

  const handleCreateQuickTemplate = async (e) => {
    if (e) e.preventDefault();
    if (!newQuickTemplateTitle.trim() || !newQuickTemplateContent.trim()) {
      alert('Preencha o título e o conteúdo do novo template.');
      return;
    }
    setIsCreatingTemplate(true);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          title: newQuickTemplateTitle.trim(),
          content: newQuickTemplateContent.trim()
        })
      });
      const data = await res.json();
      const created = {
        id: data.id || Date.now(),
        title: newQuickTemplateTitle.trim(),
        content: newQuickTemplateContent.trim()
      };
      setSavedTemplates(prev => [created, ...prev]);
      toggleTemplateSelection(created);
      setNewQuickTemplateTitle('');
      setNewQuickTemplateContent('');
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar template.');
    } finally {
      setIsCreatingTemplate(false);
    }
  };

  const handleLoadTemplate = (content) => {
    setMessageText(content);
    setIsTemplateModalOpen(false);
  };

  // Criação rápida de Lista
  const handleCreateList = async (e) => {
    if (e) e.preventDefault();
    if (!newListName.trim()) return;
    setIsCreatingList(true);
    try {
      const res = await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, name: newListName.trim() })
      });
      const data = await res.json();
      if (data.success && data.id) {
        const createdId = data.id;
        setNewListName('');
        await fetchLists(createdId);
        setIsListModalOpen(false);
        alert('Lista criada com sucesso!');
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao criar lista.');
    } finally {
      setIsCreatingList(false);
    }
  };

  // Exclusão de Lista
  const handleDeleteList = async (id, name) => {
    if (name === 'Agendados') {
      alert('A lista automática "Agendados" é gerenciada pelo sistema e não pode ser excluída.');
      return;
    }
    if (!confirm(`Deseja realmente excluir a lista "${name}" e todos os seus contatos?`)) return;
    try {
      const res = await fetch(`/api/lists/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setSelectedListIds(prev => prev.filter(item => String(item) !== String(id)));
        fetchLists();
      } else {
        alert(data.error || 'Erro ao excluir lista.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao excluir lista.');
    }
  };

  // Importação de CSV para a Lista Selecionada
  const handleImportCSV = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (!primaryListId) {
      alert('Por favor, selecione ou crie uma lista antes de importar contatos.');
      e.target.value = null;
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = resultToText(event.target.result);
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length === 0) {
          alert('O arquivo selecionado está vazio.');
          return;
        }

        const parsePhone = (val) => {
          const raw = String(val || '').trim();
          const hasPlus = raw.startsWith('+');
          const digits = raw.replace(/\D/g, '');
          if (!digits) return '';
          return hasPlus ? `+${digits}` : digits;
        };

        const parsedContacts = parseContactLines(lines);

        if (parsedContacts.length === 0) {
          alert('Nenhum contato com telefone válido foi encontrado no arquivo.');
          return;
        }

        const res = await fetch('/api/contacts/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace_id: workspaceId,
            list_id: primaryListId,
            contacts: parsedContacts
          })
        });
        const data = await res.json();
        if (data.success) {
          alert(`✅ ${data.count || parsedContacts.length} contatos importados com sucesso!`);
          fetchLists();
          fetchContacts(selectedListId);
        } else {
          alert('Erro ao importar contatos: ' + (data.error || 'Erro desconhecido'));
        }
      } catch (err) {
        console.error(err);
        alert('Erro ao processar arquivo: ' + err.message);
      }
    };
    if (/\.xlsx?$/i.test(file.name)) reader.readAsArrayBuffer(file);
    else reader.readAsText(file);
    e.target.value = null;
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setAttachment(e.target.files[0]);
    }
  };

  const variables = ['{primeiro_nome}', '{nome}', '{saudacao}', '{telefone}', '{email}', '{profissao}', '{regiao}'];

  // Resolve sintaxe Spintax {Opção A|Opção B|Opção C} isoladamente (sem alterar variáveis como {nome})
  const resolveSpintax = (text) => {
    if (!text) return '';
    const spintaxRegex = /\{([^{}]+)\}/g;
    let result = text;
    let iterations = 0;
    while (spintaxRegex.test(result) && iterations < 10) {
      result = result.replace(spintaxRegex, (match, contents) => {
        if (!contents.includes('|')) return match; // Mantém tags {nome}, {saudacao}, etc.
        const options = contents.split('|');
        const randomOption = options[Math.floor(Math.random() * options.length)];
        return randomOption;
      });
      iterations++;
    }
    return result;
  };

  // Formata a mensagem com dados reais de cada contato individual da lista
  const formatMessageForContact = (template, contact) => {
    if (!template) return '';

    // 1. Resolve o Spintax primeiro (permite variações com tags de contato)
    let parsed = resolveSpintax(template);

    // 2. Extrai nome do contato com fallback
    const rawName = (contact?.name || '').trim();
    const firstName = rawName ? rawName.split(/\s+/)[0] : 'Cliente';
    const fullName = rawName || 'Cliente';

    // 3. Saudação dinâmica de acordo com o horário (Bom dia / Boa tarde / Boa noite)
    const hour = new Date().getHours();
    const saudacao = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';

    // 4. Substituição case-insensitive de variáveis
    parsed = parsed.replace(/\{(?:primeiro[_\s]?nome|first[_\s]?name)\}/gi, firstName);
    parsed = parsed.replace(/\{(?:nome|name)\}/gi, fullName);
    parsed = parsed.replace(/\{(?:saudacao|saudação|greeting)\}/gi, saudacao);
    parsed = parsed.replace(/\{(?:telefone|phone|celular)\}/gi, contact?.phone || '');
    parsed = parsed.replace(/\{(?:email)\}/gi, contact?.email || '');
    parsed = parsed.replace(/\{(?:profissao|profissão|cargo)\}/gi, contact?.profession || contact?.cargo || '');
    parsed = parsed.replace(/\{(?:regiao|região|cidade)\}/gi, contact?.region || contact?.cidade || '');

    return parsed;
  };

  const getPreviewContact = () => {
    if (contacts && contacts.length > 0 && contacts[0]?.name) {
      return contacts[0];
    }
    return {
      name: 'João Silva',
      phone: '11999999999',
      email: 'joao.silva@exemplo.com'
    };
  };

  useEffect(() => {
    const previewContact = getPreviewContact();
    setPreviewText(formatMessageForContact(messageText, previewContact));
  }, [messageText, contacts]);

  const insertVariable = (variable) => {
    handleMessageTextChange((messageText || '') + ' ' + variable);
  };

  const handleTestSpintax = () => {
    const previewContact = getPreviewContact();
    const activeList = selectedTemplates.filter(t => t && String(t.content || '').trim());
    const sourceText = activeList.length > 1
      ? activeList[Math.floor(Math.random() * activeList.length)].content
      : messageText;
    setPreviewText(formatMessageForContact(sourceText, previewContact));
  };

  // Motor de Disparo em Massa Multi-Canal (WhatsApp e Telegram) com suporte a Pausar, Retomar e Múltiplos Templates
  const handleStartDispatch = async (options = {}) => {
    const isResuming = Boolean(options && options.resume === true && resumeIndex > 0 && resumeIndex < contacts.length);

    if (contacts.length === 0) {
      alert('A lista selecionada não possui contatos cadastrados para envio.');
      return;
    }

    const validTemplates = selectedTemplates
      .map(t => ({ id: t.id, title: t.title || 'Template', content: String(t.content || '').trim() }))
      .filter(t => t.content.length > 0);
    const selectedKapsoTplObj = channel === 'kapso'
      ? kapsoMetaTemplates.find(t => t.name === kapsoTemplateName)
      : null;
    const selectedKapsoBodyComp = (selectedKapsoTplObj?.components || []).find(c => String(c.type || '').toUpperCase() === 'BODY');
    const selectedKapsoButtonsComp = (selectedKapsoTplObj?.components || []).find(c => String(c.type || '').toUpperCase() === 'BUTTONS');
    const selectedKapsoUrlBtnIdx = (selectedKapsoButtonsComp?.buttons || []).findIndex(b => String(b.type || '').toUpperCase() === 'URL' && String(b.url || '').includes('{{1}}'));
    const selectedKapsoParamMatch = selectedKapsoBodyComp?.text ? selectedKapsoBodyComp.text.match(/\{\{([a-zA-Z0-9_]+)\}\}/) : null;
    const kapsoTemplateParamName = selectedKapsoParamMatch ? selectedKapsoParamMatch[1] : '';
    const kapsoTemplateLang = selectedKapsoTplObj?.language || 'pt_BR';

    const effectiveTemplates = validTemplates.length > 0
      ? validTemplates
      : (messageText.trim()
        ? [{ id: 'main', title: 'Mensagem Principal', content: messageText.trim() }]
        : (channel === 'kapso' && kapsoTemplateName
          ? [{ id: 'kapso_tpl', title: kapsoTemplateName, content: selectedKapsoBodyComp?.text || `[Template: ${kapsoTemplateName}]` }]
          : []));

    if (effectiveTemplates.length === 0) {
      alert('Escreva uma mensagem ou selecione ao menos um template antes de iniciar o disparo.');
      return;
    }
    if (isDispatching) return;

    const channelName = channel === 'telegram' ? 'Telegram' : channel === 'kapso' ? 'WhatsApp Oficial (Kapso)' : 'WhatsApp (Baileys)';

    // Validação estrita de conexão do canal selecionado
    if (channel === 'telegram' && tgStatus !== 'connected') {
      alert('⚠️ O Telegram está desconectado!\n\nAcesse o menu "Conexões" para conectar sua conta ou bot do Telegram antes de iniciar o disparo em massa.');
      return;
    } else if (channel === 'kapso' && kapsoStatus !== 'connected') {
      alert('⚠️ O WhatsApp Oficial (Kapso) está desativado ou não configurado!\n\nAcesse o menu "Conexões", configure a API Key e o Phone Number ID do Kapso e ative o canal.');
      return;
    } else if (channel === 'whatsapp' && waStatus !== 'connected') {
      alert('⚠️ O WhatsApp (Baileys) está desconectado!\n\nPara que as mensagens sejam entregues pelo Baileys, acesse o menu "Conexões", escaneie o QR Code do WhatsApp e depois retorne para realizar o disparo.');
      return;
    }

    const startIdx = isResuming ? resumeIndex : 0;
    const remainingCount = contacts.length - startIdx;

    const tplSummary = effectiveTemplates.length > 1
      ? ` (${effectiveTemplates.length} templates selecionados em modo ${multiMessageMode === 'sequence' ? 'Sequencial' : 'Rodízio'})`
      : '';

    const confirmMsg = isResuming
      ? `Deseja retomar o disparo de onde parou (a partir do contato #${startIdx + 1}, faltando ${remainingCount} de ${contacts.length} contatos) via ${channelName}${tplSummary}?`
      : `Deseja iniciar o disparo em massa para ${contacts.length} contatos via ${channelName}${tplSummary}?`;

    if (!confirm(confirmMsg)) return;

    isStopRequestedRef.current = false;
    isPauseRequestedRef.current = false;
    setIsDispatching(true);
    setIsPaused(false);
    setActiveTab('logs');

    // Inicia o disparo em segundo plano no servidor para que continue rodando mesmo se o usuário sair da aba ou fechar o navegador
    try {
      let startRes;
      if (attachment) {
        const formData = new FormData();
        formData.append('workspace_id', String(workspaceId));
        formData.append('list_id', String(selectedListId));
        formData.append('channel', channel);
        formData.append('message_text', effectiveTemplates[0].content);
        formData.append('message_templates', JSON.stringify(effectiveTemplates));
        formData.append('multi_message_mode', multiMessageMode);
        formData.append('resume', String(isResuming));
        formData.append('min_delay', String(minDelay));
        formData.append('max_delay', String(maxDelay));
        formData.append('batch_size', String(batchSize));
        formData.append('batch_pause', String(batchPause));
        formData.append('simulate_typing', String(simulateTyping));
        formData.append('enable_daily_limit', String(enableDailyLimit));
        formData.append('daily_safe_limit', String(dailySafeLimit));
        formData.append('default_ddi', String(defaultDdi));
        formData.append('enable_anti_hash', String(enableAntiHash));
        formData.append('enable_opt_out_footer', String(enableOptOutFooter));
        formData.append('opt_out_footer_text', String(optOutFooterText));
        formData.append('safe_hours_only', String(safeHoursOnly));
        if (channel === 'kapso' && kapsoTemplateName) {
          formData.append('kapso_template_name', kapsoTemplateName);
          formData.append('kapso_template_lang', kapsoTemplateLang);
          formData.append('kapso_template_param_name', kapsoTemplateParamName);
          if (selectedKapsoUrlBtnIdx >= 0 && kapsoTemplateUrlSuffix.trim()) {
            formData.append('kapso_template_url_suffix', kapsoTemplateUrlSuffix.trim());
            formData.append('kapso_template_url_btn_index', String(selectedKapsoUrlBtnIdx));
          }
          if (kapsoTemplateHeaderImage.trim()) {
            formData.append('kapso_template_header_image', kapsoTemplateHeaderImage.trim());
          }
        }
        formData.append('file', attachment);
        startRes = await fetch('/api/mass-dispatch/start', {
          method: 'POST',
          body: formData
        });
      } else {
        startRes = await fetch('/api/mass-dispatch/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace_id: workspaceId,
            list_id: selectedListId,
            channel,
            message_text: effectiveTemplates[0].content,
            message_templates: effectiveTemplates,
            multi_message_mode: multiMessageMode,
            resume: isResuming,
            min_delay: minDelay,
            max_delay: maxDelay,
            batch_size: batchSize,
            kapso_template_name: channel === 'kapso' ? kapsoTemplateName : '',
            kapso_template_lang: kapsoTemplateLang,
            kapso_template_param_name: kapsoTemplateParamName,
            kapso_template_url_suffix: selectedKapsoUrlBtnIdx >= 0 ? kapsoTemplateUrlSuffix.trim() : '',
            kapso_template_url_btn_index: selectedKapsoUrlBtnIdx >= 0 ? String(selectedKapsoUrlBtnIdx) : '0',
            kapso_template_header_image: kapsoTemplateHeaderImage.trim(),
            batch_pause: batchPause,
            simulate_typing: simulateTyping,
            enable_daily_limit: enableDailyLimit,
            daily_safe_limit: dailySafeLimit,
            default_ddi: defaultDdi,
            enable_anti_hash: enableAntiHash,
            enable_opt_out_footer: enableOptOutFooter,
            opt_out_footer_text: optOutFooterText,
            safe_hours_only: safeHoursOnly
          })
        });
      }

      if (startRes && startRes.ok) {
        const startData = await startRes.json();
        if (startData && startData.success && startData.campaign) {
          applyServerCampaignState(startData.campaign);
          return;
        }
      }
    } catch (serverErr) {
      console.warn('Fallback para disparo local:', serverErr);
    }

    let sentCount = isResuming ? (stats.sent || 0) : 0;
    let failCount = isResuming ? (stats.failed || 0) : 0;
    let sessionSentCount = 0; // Contagem desta sessão para permitir retomar mesmo após trava diária
    const sentSet = new Set(isResuming ? processedKeys : []);

    if (!isResuming) {
      clearCheckpoint(selectedListId);
      setResumeIndex(0);
      setProcessedKeys([]);
      setStats({ total: contacts.length, sent: 0, failed: 0 });
    } else {
      setStats({ total: contacts.length, sent: sentCount, failed: failCount });
    }

    const addLog = (type, text) => {
      const time = new Date().toLocaleTimeString('pt-BR');
      setDispatchLogs(prev => [...prev, { id: Date.now() + Math.random(), time, type, text }]);
    };

    if (isResuming) {
      addLog('info', `▶️ Retomando campanha via ${channelName} a partir do contato #${startIdx + 1} (${remainingCount} restantes de ${contacts.length}).`);
    } else {
      addLog('info', `🚀 Campanha iniciada via ${channelName} para ${contacts.length} contatos da lista.`);
    }

    let pausedAtIndex = null;

    for (let i = startIdx; i < contacts.length; i++) {
      if (isStopRequestedRef.current) {
        addLog('warning', `⏹️ Disparo encerrado pelo usuário.`);
        break;
      }

      if (isPauseRequestedRef.current) {
        pausedAtIndex = i;
        addLog('warning', `⏸️ Disparo pausado no contato #${i + 1} de ${contacts.length}. Você pode retomar de onde parou quando desejar.`);
        break;
      }

      const contact = contacts[i];
      const contactKey = getContactUniqueKey(contact, i);

      // Evita reenviar caso o contato já tenha sido processado nesta campanha
      if (sentSet.has(contactKey)) {
        continue;
      }

      // Verificação de Opt-out (Anti-Ban: não envia para contatos que pediram cancelamento)
      if (channel === 'whatsapp' && contact.status === 'Opt-out') {
        addLog('warning', `⏭️ [WHATSAPP] Ignorado: Contato ${contact.name} solicitou Opt-out previamente.`);
        sentSet.add(contactKey);
        saveCheckpoint(selectedListId, {
          resumeIndex: i + 1,
          sent: sentCount,
          failed: failCount,
          processedKeys: Array.from(sentSet),
          channel
        });
        setResumeIndex(i + 1);
        setProcessedKeys(Array.from(sentSet));
        continue;
      }

      // Trava de Segurança Diária Anti-Ban (Pausa automaticamente salvando posição para continuar depois)
      if (channel === 'whatsapp' && enableDailyLimit && sessionSentCount >= dailySafeLimit) {
        pausedAtIndex = i;
        addLog('warning', `🛡️ [ANTI-BAN] Trava de segurança atingida (${dailySafeLimit} envios nesta etapa). Disparo pausado no contato #${i + 1} para proteger seu número — você pode retomar de onde parou depois.`);
        alert(`🛡️ Trava de Segurança Anti-Ban Ativada!\n\nForam disparadas ${sessionSentCount} mensagens nesta etapa (${sentCount} no total). O disparo foi PAUSADO com segurança no contato #${i + 1}.\n\nQuando quiser continuar para os ${contacts.length - i} contatos restantes, basta clicar em "Continuar de onde parou".`);
        break;
      }

      // Pausa Anti-Ban a cada lote de envios bem sucedidos nesta etapa
      if (sessionSentCount > 0 && sessionSentCount % batchSize === 0) {
        addLog('warning', `⏸️ Pausa anti-ban automática: aguardando ${batchPause} segundos após ${batchSize} envios...`);
        for (let p = 0; p < batchPause; p++) {
          if (isStopRequestedRef.current || isPauseRequestedRef.current) break;
          await interruptibleSleep(1000);
        }
        if (isStopRequestedRef.current) {
          addLog('warning', `⏹️ Disparo encerrado pelo usuário.`);
          break;
        }
        if (isPauseRequestedRef.current) {
          pausedAtIndex = i;
          addLog('warning', `⏸️ Disparo pausado no contato #${i + 1} de ${contacts.length}. Você pode retomar de onde parou quando desejar.`);
          break;
        }
        addLog('info', `▶️ Retomando envios via ${channelName}...`);
      }

      let channelDisconnected = false;

      try {
        const contactMsg = formatMessageForContact(messageText, contact);

        let targetDest = '';
        if (channel === 'telegram') {
          let raw = String(contact.phone || contact.remote_jid || '').trim();
          if (!raw) {
            failCount++;
            addLog('error', `✗ [TELEGRAM] Ignorado: Contato ${contact.name} não possui número ou Chat ID cadastrado.`);
            sentSet.add(contactKey);
            setStats({ total: contacts.length, sent: sentCount, failed: failCount });
            saveCheckpoint(selectedListId, {
              resumeIndex: i + 1,
              sent: sentCount,
              failed: failCount,
              processedKeys: Array.from(sentSet),
              channel
            });
            setResumeIndex(i + 1);
            setProcessedKeys(Array.from(sentSet));
            continue;
          }
          if (raw.endsWith('@telegram')) {
            targetDest = raw;
          } else {
            let clean = raw.replace('@telegram', '').trim();
            targetDest = `${clean}@telegram`;
          }
        } else {
          let rawPhone = String(contact.phone || contact.remote_jid || '').trim();
          if (!rawPhone || rawPhone === '@s.whatsapp.net' || rawPhone === '@lid') {
            failCount++;
            addLog('error', `✗ [WHATSAPP] Ignorado: Contato ${contact.name} não possui número de telefone cadastrado.`);
            sentSet.add(contactKey);
            setStats({ total: contacts.length, sent: sentCount, failed: failCount });
            saveCheckpoint(selectedListId, {
              resumeIndex: i + 1,
              sent: sentCount,
              failed: failCount,
              processedKeys: Array.from(sentSet),
              channel
            });
            setResumeIndex(i + 1);
            setProcessedKeys(Array.from(sentSet));
            continue;
          }
          if (rawPhone.endsWith('@s.whatsapp.net') || rawPhone.endsWith('@lid')) {
            targetDest = rawPhone;
          } else {
            const hasPlus = rawPhone.startsWith('+') || rawPhone.startsWith('00');
            let digits = rawPhone.replace(/^00/, '').replace(/\D/g, '');
            if (!digits) {
              failCount++;
              addLog('error', `✗ [WHATSAPP] Ignorado: Número de telefone inválido para ${contact.name}.`);
              sentSet.add(contactKey);
              setStats({ total: contacts.length, sent: sentCount, failed: failCount });
              saveCheckpoint(selectedListId, {
                resumeIndex: i + 1,
                sent: sentCount,
                failed: failCount,
                processedKeys: Array.from(sentSet),
                channel
              });
              setResumeIndex(i + 1);
              setProcessedKeys(Array.from(sentSet));
              continue;
            }

            if (hasPlus) {
              if (digits.startsWith('66')) {
                let rest = digits.slice(2);
                if (rest.startsWith('0')) rest = rest.slice(1);
                targetDest = `66${rest}@s.whatsapp.net`;
              } else {
                targetDest = `${digits}@s.whatsapp.net`;
              }
            } else if (digits.startsWith('66') && digits.length >= 10 && digits.length <= 12) {
              let rest = digits.slice(2);
              if (rest.startsWith('0')) rest = rest.slice(1);
              targetDest = `66${rest}@s.whatsapp.net`;
            } else if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
              targetDest = `${digits}@s.whatsapp.net`;
            } else if (digits.startsWith('0') && (digits.length === 9 || digits.length === 10)) {
              // Tronco local da Tailândia: 08x, 09x, 06x
              targetDest = `66${digits.slice(1)}@s.whatsapp.net`;
            } else if (digits.length === 9 && ['8', '9', '6'].includes(digits[0]) && defaultDdi === '66') {
              // Celular da Tailândia sem o zero inicial
              targetDest = `66${digits}@s.whatsapp.net`;
            } else if (digits.length >= 12) {
              // Número internacional completo sem + (ex: Portugal 351..., Reino Unido 44..., Alemanha 49..., Argentina 54...)
              targetDest = `${digits}@s.whatsapp.net`;
            } else if (digits.length === 11 && digits.startsWith('1') && !['11','12','13','14','15','16','17','18','19'].includes(digits.slice(0, 2))) {
              // EUA / Canadá sem + (11 dígitos começando com 1)
              targetDest = `${digits}@s.whatsapp.net`;
            } else if (digits.length === 11 && (digits.startsWith('34') || digits.startsWith('33') || digits.startsWith('56'))) {
              // Espanha (34), França (33) ou Chile (56)
              targetDest = `${digits}@s.whatsapp.net`;
            } else if (defaultDdi === '55' && (digits.length === 10 || (digits.length === 11 && digits[2] === '9'))) {
              // Brasil local (DDD + 8 ou 9 dígitos)
              targetDest = `55${digits}@s.whatsapp.net`;
            } else if (defaultDdi && digits.length <= 10) {
              let rest = digits;
              if (defaultDdi === '66' && rest.startsWith('0')) rest = rest.slice(1);
              targetDest = `${defaultDdi}${rest}@s.whatsapp.net`;
            } else {
              targetDest = `${digits}@s.whatsapp.net`;
            }
          }
        }

        const displayDest = targetDest.replace('@s.whatsapp.net', '').replace('@telegram', '').replace('@lid', '');
        if (channel === 'whatsapp' && simulateTyping) {
          addLog('info', `✍️ [${channelName.toUpperCase()}] Simulando presença "Digitando..." para ${contact.name}...`);
        }
        addLog('info', `[${i + 1}/${contacts.length}] [${channelName.toUpperCase()}] Enviando para ${contact.name} (${displayDest})...`);

        let res;
        if (attachment) {
          const formData = new FormData();
          formData.append('workspace_id', String(workspaceId));
          formData.append('to', targetDest);
          formData.append('contact_name', contact.name || '');
          formData.append('text', contactMsg);
          formData.append('file', attachment);
          formData.append('simulate_typing', String(simulateTyping));
          res = await fetch('/api/messages/send', {
            method: 'POST',
            body: formData
          });
        } else {
          res = await fetch('/api/messages/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workspace_id: workspaceId,
              to: targetDest,
              contact_name: contact.name || '',
              text: contactMsg,
              simulate_typing: simulateTyping
            })
          });
        }

        const data = await res.json();

        if (data.success) {
          sentCount++;
          sessionSentCount++;
          sentSet.add(contactKey);
          addLog('success', `✓ [${channelName.toUpperCase()}] Enviado com sucesso para ${contact.name} (${displayDest})`);
        } else {
          const errDetail = data.error || 'Erro na resposta do servidor';
          // Se o canal desconectou no meio do disparo, pausa no contato atual sem marcá-lo como concluído
          if (errDetail.toLowerCase().includes('desconectado') || errDetail.toLowerCase().includes('não está conectado')) {
            pausedAtIndex = i;
            channelDisconnected = true;
            addLog('error', `🛑 [${channelName.toUpperCase()}] Disparo pausado no contato #${i + 1}: o canal foi desconectado. Reconecte e clique em "Continuar de onde parou".`);
            alert(`O disparo foi pausado no contato #${i + 1} porque o ${channelName} desconectou. Reconecte o canal e clique em "Continuar de onde parou".`);
          } else {
            failCount++;
            sentSet.add(contactKey);
            addLog('error', `✗ [${channelName.toUpperCase()}] Falha ao enviar para ${contact.name}: ${errDetail}`);
          }
        }
      } catch (e) {
        failCount++;
        sentSet.add(contactKey);
        addLog('error', `✗ [${channelName.toUpperCase()}] Erro no envio para ${contact.name}: ${e.message}`);
      }

      setStats({ total: contacts.length, sent: sentCount, failed: failCount });

      if (channelDisconnected) {
        break;
      }

      // Salva checkpoint após cada contato processado
      const nextIdx = i + 1;
      if (nextIdx < contacts.length) {
        saveCheckpoint(selectedListId, {
          resumeIndex: nextIdx,
          sent: sentCount,
          failed: failCount,
          processedKeys: Array.from(sentSet),
          channel
        });
        setResumeIndex(nextIdx);
        setProcessedKeys(Array.from(sentSet));
      }

      if (isPauseRequestedRef.current) {
        pausedAtIndex = nextIdx;
        if (pausedAtIndex < contacts.length) {
          addLog('warning', `⏸️ Disparo pausado após o contato #${i + 1}. Próximo da fila: #${pausedAtIndex + 1} (${contacts[pausedAtIndex]?.name || 'Contato'}).`);
        }
        break;
      }

      if (i < contacts.length - 1 && !isStopRequestedRef.current) {
        const delaySec = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
        addLog('info', `⏳ Intervalo de segurança: aguardando ${delaySec}s...`);
        for (let s = 0; s < delaySec; s++) {
          if (isStopRequestedRef.current || isPauseRequestedRef.current) break;
          await interruptibleSleep(1000);
        }
        if (isPauseRequestedRef.current) {
          pausedAtIndex = i + 1;
          addLog('warning', `⏸️ Disparo pausado no intervalo. Próximo contato ao retomar: #${pausedAtIndex + 1} (${contacts[pausedAtIndex]?.name || 'Contato'}).`);
          break;
        }
      }
    }

    if (isStopRequestedRef.current) {
      clearCheckpoint(selectedListId);
      setIsPaused(false);
      setResumeIndex(0);
      setProcessedKeys([]);
    } else if (pausedAtIndex !== null && pausedAtIndex < contacts.length) {
      saveCheckpoint(selectedListId, {
        resumeIndex: pausedAtIndex,
        sent: sentCount,
        failed: failCount,
        processedKeys: Array.from(sentSet),
        channel
      });
      setIsPaused(true);
      setResumeIndex(pausedAtIndex);
      setProcessedKeys(Array.from(sentSet));
    } else {
      clearCheckpoint(selectedListId);
      setIsPaused(false);
      setResumeIndex(0);
      setProcessedKeys([]);
      addLog('success', `🎉 Disparo via ${channelName} finalizado! Total: ${contacts.length} | Enviados: ${sentCount} | Falhas: ${failCount}`);
    }

    setIsDispatching(false);
  };

  const selectedLists = lists.filter(l => selectedListIds.includes(String(l.id)));
  const selectedListsLabel = selectedLists.length > 0
    ? selectedLists.map(l => l.name).join(' + ')
    : 'Nenhuma';
  const currentList = selectedLists.length > 0
    ? { ...selectedLists[0], name: selectedListsLabel }
    : null;

  return (
    <div className="mass-container">
      
      {/* TOP NAVIGATION (TAB BAR) */}
      <div className="mass-tab-nav">
        <div className="tab-nav-left">
          <div className="brand-title">
            <Send size={24} style={{color: 'var(--primary)'}} />
            <h2>Msg em Massa</h2>
          </div>
        </div>
        <div className="tab-nav-center">
          <button 
            className={`tab-btn ${activeTab === 'mensagem' ? 'active' : ''}`}
            onClick={() => setActiveTab('mensagem')}
          >
            Mensagem
          </button>
          <button 
            className={`tab-btn ${activeTab === 'config' ? 'active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            Configuração
          </button>
          <button 
            className={`tab-btn ${activeTab === 'disparo' ? 'active' : ''}`}
            onClick={() => setActiveTab('disparo')}
          >
            Disparo
          </button>
          <button 
            className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
            onClick={() => setActiveTab('logs')}
          >
            Relatórios
          </button>
        </div>
        <div className="tab-nav-right">
          <div className="nav-badges">
            <span 
              className={`badge ${waStatus === 'connected' ? 'success' : 'light'}`}
              style={{ cursor: 'pointer', transition: 'all 0.2s' }}
              title="Clique para alternar envio para WhatsApp (Baileys)"
              onClick={() => setChannel('whatsapp')}
            >
              <Smartphone size={14} />
              Baileys: {waStatus === 'connected' ? `${waConnectedCount || 1}/5 Conectado(s)` : 'Off'}
            </span>
            <span 
              className={`badge ${kapsoStatus === 'connected' ? 'success' : 'light'}`}
              style={{ cursor: 'pointer', transition: 'all 0.2s' }}
              title="Clique para alternar envio para WhatsApp Oficial (Kapso)"
              onClick={() => setChannel('kapso')}
            >
              <Smartphone size={14} />
              Kapso: {kapsoStatus === 'connected' ? 'Oficial Ativo' : 'Off'}
            </span>
            <span 
              className={`badge ${tgStatus === 'connected' ? 'info' : 'light'}`}
              style={{ 
                cursor: 'pointer',
                transition: 'all 0.2s',
                color: tgStatus === 'connected' ? '#0369a1' : undefined, 
                backgroundColor: tgStatus === 'connected' ? '#e0f2fe' : undefined 
              }}
              title="Clique para alternar envio para Telegram"
              onClick={() => setChannel('telegram')}
            >
              <Telegram size={14} />
              Telegram: {tgStatus === 'connected' ? `${tgConnectedCount || 1}/5 Conectado(s)` : 'Off'}
            </span>
            <span 
              className="badge" 
              style={{ 
                backgroundColor: channel === 'whatsapp' ? '#16a34a' : channel === 'kapso' ? '#059669' : '#0284c7', 
                color: '#ffffff', 
                fontWeight: 700 
              }}
            >
              Canal: {channel === 'whatsapp' ? 'WhatsApp (Baileys)' : channel === 'kapso' ? 'WhatsApp Oficial (Kapso)' : 'Telegram'}
            </span>
          </div>
        </div>
      </div>

      <div className="mass-content-area">
        
        {/* TAB 1: MENSAGEM */}
        {activeTab === 'mensagem' && (
          <div className="tab-pane active animated-fade">
            
            {/* SELETOR DE CANAL (WHATSAPP vs TELEGRAM) */}
            <div className="premium-card" style={{ marginBottom: '24px' }}>
              <div className="card-header" style={{ marginBottom: '16px' }}>
                <div className="card-title">
                  <Send size={20} /> Canal de Disparo da Campanha
                </div>
                <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  Selecione se a mensagem em massa sairá pelo WhatsApp ou pelo Telegram
                </span>
              </div>

              <div className="channel-selector-grid">
                {/* Opção WhatsApp */}
                <div 
                  className={`channel-card ${channel === 'whatsapp' ? 'active-whatsapp' : ''}`}
                  onClick={() => setChannel('whatsapp')}
                >
                  <div className="channel-info">
                    <div className="channel-icon whatsapp">
                      <Smartphone size={24} />
                    </div>
                    <div className="channel-meta">
                      <h4>WhatsApp Baileys (Até 5 Linhas em Rodízio)</h4>
                      <p>Conexão via QR Code — isolada da API Oficial Kapso</p>
                      <span className={`channel-status-pill ${waStatus === 'connected' ? 'connected' : 'disconnected'}`}>
                        {waStatus === 'connected'
                          ? `● ${waConnectedCount || 1}/5 Linha(s) Conectada(s)${waConnectedCount > 1 ? ' (Rodízio Ativo)' : ''}`
                          : '○ Desconectado (Conectar até 5 linhas na aba Conexões)'}
                      </span>
                    </div>
                  </div>
                  {channel === 'whatsapp' && (
                    <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: '#22c55e', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Check size={18} />
                    </div>
                  )}
                </div>

                {/* Opção WhatsApp Oficial (Kapso) */}
                <div 
                  className={`channel-card ${channel === 'kapso' ? 'active-whatsapp' : ''}`}
                  onClick={() => setChannel('kapso')}
                >
                  <div className="channel-info">
                    <div className="channel-icon whatsapp">
                      <Smartphone size={24} />
                    </div>
                    <div className="channel-meta">
                      <h4>WhatsApp Oficial (Kapso / Meta Cloud)</h4>
                      <p>Canal isolado via API Oficial da Meta — sem uso de QR Code</p>
                      <span className={`channel-status-pill ${kapsoStatus === 'connected' ? 'connected' : 'disconnected'}`}>
                        {kapsoStatus === 'connected'
                          ? `● Oficial Ativo (${kapsoPhone})`
                          : '○ Desativado (Configurar Kapso na aba Conexões)'}
                      </span>
                    </div>
                  </div>
                  {channel === 'kapso' && (
                    <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: '#059669', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Check size={18} />
                    </div>
                  )}
                </div>

                {/* Opção Telegram */}
                <div 
                  className={`channel-card ${channel === 'telegram' ? 'active-telegram' : ''}`}
                  onClick={() => setChannel('telegram')}
                >
                  <div className="channel-info">
                    <div className="channel-icon telegram">
                      <Telegram size={24} />
                    </div>
                    <div className="channel-meta">
                      <h4>Telegram (Até 5 Contas em Rodízio)</h4>
                      <p>Disparo direto alternando entre suas contas ou Bot do Telegram</p>
                      <span className={`channel-status-pill ${tgStatus === 'connected' ? 'connected-tg' : 'disconnected'}`}>
                        {tgStatus === 'connected'
                          ? `● ${tgConnectedCount || 1}/5 Conta(s) Conectada(s)${tgConnectedCount > 1 ? ' (Rodízio Ativo)' : (tgBotInfo?.username ? ` (@${tgBotInfo.username})` : '')}`
                          : '○ Desconectado (Conectar até 5 contas na aba Conexões)'}
                      </span>
                    </div>
                  </div>
                  {channel === 'telegram' && (
                    <div style={{ width: 28, height: 28, borderRadius: '50%', backgroundColor: '#0284c7', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Check size={18} />
                    </div>
                  )}
                </div>
              </div>

              {channel === 'kapso' && (
                <div style={{
                  marginTop: '16px',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <strong style={{ color: '#065f46', fontSize: '0.88rem' }}>
                      📩 Template Oficial da Meta (Marketing com Link / Utilitário — fora das 24h)
                    </strong>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setShowCreateKapsoTpl(!showCreateKapsoTpl)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          background: '#059669',
                          color: '#fff',
                          fontWeight: 600,
                          fontSize: '0.76rem',
                          cursor: 'pointer'
                        }}
                      >
                        {showCreateKapsoTpl ? 'Fechar Criador' : '+ Criar Template Marketing / Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => fetchChannelStatuses()}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          border: '1px solid #6ee7b7',
                          background: '#fff',
                          color: '#065f46',
                          fontSize: '0.76rem',
                          cursor: 'pointer'
                        }}
                      >
                        ↻ Atualizar
                      </button>
                    </div>
                  </div>

                  {showCreateKapsoTpl && (
                    <div style={{
                      background: '#ffffff',
                      border: '1px solid #a7f3d0',
                      borderRadius: '10px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      marginTop: '4px'
                    }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#065f46' }}>
                        Novo Template Oficial (enviado direto para aprovação da Meta)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>Nome (sem espaços):</label>
                          <input
                            type="text"
                            value={newKapsoTpl.name}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, name: e.target.value }))}
                            placeholder="ex: oferta_consultoria"
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>Categoria Meta:</label>
                          <select
                            value={newKapsoTpl.category}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, category: e.target.value }))}
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem', background: '#fff' }}
                          >
                            <option value="MARKETING">MARKETING (Promoções / Links)</option>
                            <option value="UTILITY">UTILITY (Avisos / Atendimento)</option>
                          </select>
                        </div>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>Título/Cabeçalho (opcional):</label>
                          <input
                            type="text"
                            value={newKapsoTpl.header_text}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, header_text: e.target.value }))}
                            placeholder="ex: Novidade Exclusiva"
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>
                          Texto da Mensagem (use {'{{nome}}'} para personalizar com o nome do contato):
                        </label>
                        <textarea
                          rows={3}
                          value={newKapsoTpl.body_text}
                          onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, body_text: e.target.value }))}
                          style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.82rem' }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>Texto do Botão de Link (CTA):</label>
                          <input
                            type="text"
                            value={newKapsoTpl.cta_url_label}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, cta_url_label: e.target.value }))}
                            placeholder="ex: Acessar oferta"
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>
                            URL do Botão (fixa ou com {'{{1}}'} no final):
                          </label>
                          <input
                            type="text"
                            value={newKapsoTpl.cta_url}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, cta_url: e.target.value }))}
                            placeholder="https://seusite.com/oferta ou https://seusite.com/f/{{1}}"
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.74rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '3px' }}>Rodapé (opcional):</label>
                          <input
                            type="text"
                            value={newKapsoTpl.footer_text}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, footer_text: e.target.value }))}
                            placeholder="Responda SAIR para cancelar"
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#334155', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={newKapsoTpl.include_opt_out_button}
                            onChange={(e) => setNewKapsoTpl(prev => ({ ...prev, include_opt_out_button: e.target.checked }))}
                          />
                          Incluir botão automático "Não tenho interesse" (protege a qualidade do número + Opt-out automático)
                        </label>
                        <button
                          type="button"
                          disabled={creatingKapsoTpl}
                          onClick={async () => {
                            if (!newKapsoTpl.name.trim() || !newKapsoTpl.body_text.trim()) {
                              alert('Informe o nome e o texto do template.');
                              return;
                            }
                            setCreatingKapsoTpl(true);
                            try {
                              const payload = {
                                ...newKapsoTpl,
                                cta_url: newKapsoTpl.cta_url && newKapsoTpl.cta_url.trim() !== 'https://' ? newKapsoTpl.cta_url.trim() : ''
                              };
                              const res = await fetch('/api/connections/kapso/templates', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(payload)
                              });
                              const data = await res.json();
                              if (!res.ok || !data.success) {
                                alert(data.error || 'Erro ao enviar template para a Meta.');
                              } else {
                                alert(`✅ Template "${data.template?.name}" enviado para aprovação da Meta (Status: ${data.template?.status || 'PENDING'}).`);
                                setShowCreateKapsoTpl(false);
                                setNewKapsoTpl(prev => ({ ...prev, name: '' }));
                                fetchChannelStatuses();
                              }
                            } catch (e) {
                              alert('Erro de conexão ao criar template.');
                            } finally {
                              setCreatingKapsoTpl(false);
                            }
                          }}
                          style={{
                            padding: '7px 14px',
                            borderRadius: '6px',
                            border: 'none',
                            background: '#059669',
                            color: '#fff',
                            fontWeight: 600,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          {creatingKapsoTpl ? 'Enviando à Meta...' : 'Enviar Template para Aprovação'}
                        </button>
                      </div>
                    </div>
                  )}

                  <select
                    value={kapsoTemplateName}
                    onChange={(e) => setKapsoTemplateName(e.target.value)}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #6ee7b7',
                      background: '#fff',
                      fontSize: '0.85rem',
                      color: '#064e3b'
                    }}
                  >
                    <option value="">-- Enviar texto livre (apenas janela 24h) --</option>
                    {kapsoMetaTemplates.map(t => (
                      <option key={t.id || t.name} value={t.name}>
                        {t.name} [{t.category || 'META'}] ({t.language || 'pt_BR'}) — {t.status === 'APPROVED' ? '✅ Aprovado' : `⏳ ${t.status}`}
                      </option>
                    ))}
                  </select>
                  {kapsoTemplateName && (() => {
                    const tpl = kapsoMetaTemplates.find(t => t.name === kapsoTemplateName);
                    const body = (tpl?.components || []).find(c => String(c.type || '').toUpperCase() === 'BODY')?.text;
                    const headerComp = (tpl?.components || []).find(c => String(c.type || '').toUpperCase() === 'HEADER');
                    const btnsComp = (tpl?.components || []).find(c => String(c.type || '').toUpperCase() === 'BUTTONS');
                    const urlBtn = (btnsComp?.buttons || []).find(b => String(b.type || '').toUpperCase() === 'URL');
                    const hasDynamicUrl = urlBtn && String(urlBtn.url || '').includes('{{1}}');
                    const hasImageHeader = headerComp && String(headerComp.format || '').toUpperCase() === 'IMAGE';
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {body && (
                          <div style={{ fontSize: '0.8rem', color: '#047857', background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #d1fae5' }}>
                            <strong>Prévia:</strong> {body}
                            {urlBtn && (
                              <div style={{ marginTop: '4px', color: '#0369a1' }}>
                                🔗 <strong>Botão Link:</strong> {urlBtn.text} → <code>{urlBtn.url}</code>
                              </div>
                            )}
                          </div>
                        )}
                        {hasDynamicUrl && (
                          <div>
                            <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#065f46', display: 'block', marginBottom: '3px' }}>
                              Destino do Link Dinâmico (substitui {'{{1}}'} em {urlBtn.url}):
                            </label>
                            <input
                              type="text"
                              value={kapsoTemplateUrlSuffix}
                              onChange={(e) => setKapsoTemplateUrlSuffix(e.target.value)}
                              placeholder="ex: captura-consultoria"
                              style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #6ee7b7', background: '#fff', fontSize: '0.82rem' }}
                            />
                          </div>
                        )}
                        {hasImageHeader && (
                          <div>
                            <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#065f46', display: 'block', marginBottom: '3px' }}>
                              URL pública da Imagem de Capa (Header IMAGE):
                            </label>
                            <input
                              type="text"
                              value={kapsoTemplateHeaderImage}
                              onChange={(e) => setKapsoTemplateHeaderImage(e.target.value)}
                              placeholder="https://seusite.com/banner.jpg"
                              style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #6ee7b7', background: '#fff', fontSize: '0.82rem' }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* DESTINATÁRIOS DA CAMPANHA (SUPORTE A MÚLTIPLAS LISTAS) */}
            <div className="premium-card" style={{ marginBottom: '24px' }}>
              <div className="card-header">
                <div className="card-title"><Users size={20} /> Destinatários da Campanha</div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {lists.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="btn-pill btn-light"
                        style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                        onClick={() => setSelectedListIds(lists.map(l => String(l.id)))}
                      >
                        ✓ Selecionar Todas ({lists.length})
                      </button>
                      {selectedListIds.length > 1 && (
                        <button
                          type="button"
                          className="btn-pill btn-light"
                          style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                          onClick={() => setSelectedListIds(lists.length > 0 ? [String(lists[0].id)] : [])}
                        >
                          Apenas 1ª Lista
                        </button>
                      )}
                    </>
                  )}
                  <button className="btn-pill btn-light" onClick={() => setIsListModalOpen(true)}>
                    <Bulletlist size={14}/> Gerenciar / Criar Lista
                  </button>
                </div>
              </div>
              
              <div className="form-group">
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span>Selecionar Lista(s) de Contatos (você pode marcar mais de uma):</span>
                  {selectedListIds.length > 1 && (
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d', backgroundColor: '#dcfce7', padding: '2px 10px', borderRadius: '999px' }}>
                      {selectedListIds.length} listas combinadas (sem duplicar telefones)
                    </span>
                  )}
                </label>

                {lists.length === 0 ? (
                  <div style={{ padding: '16px', borderRadius: '10px', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                    Nenhuma lista cadastrada. Clique em <strong>"Gerenciar / Criar Lista"</strong> acima para criar a primeira!
                  </div>
                ) : (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                    gap: '8px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    padding: '4px'
                  }}>
                    {lists.map(list => {
                      const isChecked = selectedListIds.includes(String(list.id));
                      return (
                        <div
                          key={list.id}
                          onClick={() => toggleListSelection(list.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '10px 12px',
                            borderRadius: '10px',
                            border: isChecked ? '2px solid #16a34a' : '1px solid #e2e8f0',
                            backgroundColor: isChecked ? '#f0fdf4' : '#ffffff',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            userSelect: 'none'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            style={{ width: 16, height: 16, accentColor: '#16a34a', cursor: 'pointer', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                              fontWeight: 700,
                              fontSize: '0.86rem',
                              color: '#1e293b',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis'
                            }}>
                              {list.is_system || list.name === 'Agendados' ? `📅 ${list.name}` : list.name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: isChecked ? '#15803d' : '#64748b', fontWeight: 600 }}>
                              {list.count || 0} contato(s)
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px'}}>
                <span style={{fontSize: '0.85rem', color: '#475569', fontWeight: 600}}>
                  {isLoadingContacts
                    ? 'Carregando contatos...'
                    : `${selectedListIds.length} lista(s) selecionada(s) • ${contacts.length} contato(s) único(s) carregado(s)`}
                </span>
                
                <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
                  <input 
                    type="file" 
                    ref={csvInputRef} 
                    style={{display: 'none'}} 
                    accept=".csv,.txt,.xlsx,.xls"
                    onChange={handleImportCSV} 
                  />
                  <button className="btn-pill btn-light" onClick={() => csvInputRef.current?.click()} title="Importar arquivo CSV com contatos">
                    <Plus size={14}/> CSV
                  </button>
                  <button 
                    className="btn-pill btn-light" 
                    onClick={() => handleImportChannelContacts('whatsapp')}
                    disabled={isImportingChannel || !selectedListId}
                    title="Puxar contatos que interagiram pelo WhatsApp para esta lista"
                  >
                    <Smartphone size={14}/> Puxar WhatsApp
                  </button>
                  <button 
                    className="btn-pill btn-light" 
                    onClick={() => handleImportChannelContacts('telegram')}
                    disabled={isImportingChannel || !selectedListId}
                    title="Puxar contatos que interagiram pelo Telegram para esta lista"
                  >
                    <Telegram size={14}/> Puxar Telegram
                  </button>
                </div>
              </div>

              {channel === 'telegram' ? (
                <div style={{ marginTop: '16px', padding: '12px 16px', backgroundColor: '#f0f9ff', borderRadius: '12px', border: '1px solid #bae6fd', fontSize: '0.82rem', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Telegram size={20} style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <strong>Dica Telegram:</strong> Bots do Telegram só conseguem enviar mensagens para quem já enviou <code>/start</code> para o bot {tgBotInfo?.username ? (<a href={`https://t.me/${tgBotInfo.username}`} target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 700 }}>@{tgBotInfo.username}</a>) : ''}. Use o botão <strong>"Puxar Telegram"</strong> acima para sincronizar quem já interagiu com o bot!
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '16px', padding: '12px 16px', backgroundColor: '#f0fdf4', borderRadius: '12px', border: '1px solid #bbf7d0', fontSize: '0.82rem', color: '#15803d', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Smartphone size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Dica WhatsApp:</strong> Sistema adaptado para múltiplos DDIs (Tailândia +66 com celulares 08x/09x/06x, Brasil +55 com 9º dígito/LID e internacional via +). Validação automática no WhatsApp antes do envio.
                  </div>
                </div>
              )}
            </div>

            {/* COMPOR MENSAGEM (SUPORTE A MÚLTIPLOS TEMPLATES / VARIAÇÕES) */}
            <div className="premium-card">
              <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div className="card-title"><Message size={20} /> Compor Mensagem</div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button className="btn-pill btn-light" onClick={handleAddBlankMessageVariation} title="Adicionar mais uma variação de mensagem para enviar junto ou em rodízio">
                    <Plus size={14}/> +1 Variação de Mensagem
                  </button>
                  <button
                    className="btn-pill"
                    style={{
                      backgroundColor: selectedTemplates.length > 0 ? '#dcfce7' : undefined,
                      color: selectedTemplates.length > 0 ? '#15803d' : undefined,
                      border: selectedTemplates.length > 0 ? '1px solid #86efac' : undefined,
                      fontWeight: 700
                    }}
                    onClick={() => setIsTemplateModalOpen(true)}
                  >
                    <Plus size={14}/> Selecionar Templates {selectedTemplates.length > 0 ? `(${selectedTemplates.length} selecionado${selectedTemplates.length > 1 ? 's' : ''})` : ''}
                  </button>
                </div>
              </div>

              {/* Barra de Templates / Mensagens Selecionadas */}
              {selectedTemplates.length > 0 && (
                <div style={{
                  marginBottom: '16px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1e293b' }}>
                      📋 Mensagens ativas na campanha ({selectedTemplates.length}): clique para visualizar ou editar
                    </span>
                    {selectedTemplates.length > 1 && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setMultiMessageMode('rotate')}
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: multiMessageMode === 'rotate' ? '1.5px solid #16a34a' : '1px solid #cbd5e1',
                            backgroundColor: multiMessageMode === 'rotate' ? '#dcfce7' : '#ffffff',
                            color: multiMessageMode === 'rotate' ? '#15803d' : '#475569',
                            cursor: 'pointer'
                          }}
                          title="Alterna entre os templates selecionados a cada contato (Contato 1 -> Msg 1, Contato 2 -> Msg 2...)"
                        >
                          🔄 Alternar em Rodízio (1 por contato)
                        </button>
                        <button
                          type="button"
                          onClick={() => setMultiMessageMode('sequence')}
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            border: multiMessageMode === 'sequence' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                            backgroundColor: multiMessageMode === 'sequence' ? '#e0f2fe' : '#ffffff',
                            color: multiMessageMode === 'sequence' ? '#0369a1' : '#475569',
                            cursor: 'pointer'
                          }}
                          title="Envia todas as mensagens selecionadas em sequência para o mesmo contato"
                        >
                          📨 Enviar Todas em Sequência (para cada contato)
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {selectedTemplates.map((tpl, idx) => {
                      const isEditing = activeTemplateIndex === idx;
                      return (
                        <div
                          key={`${tpl.id}_${idx}`}
                          onClick={() => handleSelectActiveTemplateTab(idx)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: isEditing ? '2px solid #16a34a' : '1px solid #cbd5e1',
                            backgroundColor: isEditing ? '#f0fdf4' : '#ffffff',
                            cursor: 'pointer',
                            fontSize: '0.82rem',
                            fontWeight: isEditing ? 700 : 600,
                            color: isEditing ? '#15803d' : '#334155'
                          }}
                        >
                          <span>#{idx + 1} {tpl.title || `Mensagem ${idx + 1}`}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveSelectedTemplate(idx);
                            }}
                            title="Remover esta mensagem da seleção"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ef4444',
                              cursor: 'pointer',
                              padding: '0 2px',
                              fontSize: '0.9rem',
                              lineHeight: 1
                            }}
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              
              <div className="form-group">
                <textarea 
                  className="modern-input message-textarea"
                  value={messageText}
                  onChange={(e) => handleMessageTextChange(e.target.value)}
                  placeholder="{Olá|Oi} {primeiro_nome}! Escreva sua mensagem aqui..."
                />
                
                <div className="variables-bar">
                  {variables.map(v => (
                    <div key={v} className="var-tag" onClick={() => insertVariable(v)}>
                      + {v}
                    </div>
                  ))}
                  <div className="var-tag" style={{border: '1px dashed var(--primary)', color: 'var(--text-main)', backgroundColor: 'var(--primary-light)'}} onClick={() => insertVariable('{OpçãoA|OpçãoB}')}>
                    + Inserir Spintax
                  </div>
                  <div 
                    className="var-tag" 
                    style={{ border: '1px solid #fed7aa', color: '#c2410c', backgroundColor: '#fff7ed', fontWeight: 600 }}
                    onClick={() => handleMessageTextChange((messageText || '').trim() + '\n\n_Para não receber mais mensagens, responda SAIR._')}
                    title="Adiciona aviso de cancelamento no rodapé para evitar que o lead clique em Denunciar Spam"
                  >
                    + Opt-out (Responda SAIR)
                  </div>
                </div>

                {/* PAINEL DE PROTEÇÃO ANTI-BAN & PERSONALIZAÇÃO (PADRÃO EVOLUTION API) */}
                {channel === 'whatsapp' && (() => {
                  const hasNameVar = messageText.includes('{primeiro_nome}') || messageText.includes('{nome}');
                  const hasSpintax = messageText.includes('{') && messageText.includes('|');
                  const hasMultiTemplates = selectedTemplates.length > 1;
                  const hasOptOut = enableOptOutFooter || messageText.toLowerCase().includes('sair') || messageText.toLowerCase().includes('parar');
                  const hasAntiHash = enableAntiHash;

                  let score = 0;
                  if (hasNameVar) score += 25;
                  if (hasSpintax) score += 25;
                  if (hasAntiHash) score += 20;
                  if (hasMultiTemplates) score += 15;
                  if (hasOptOut) score += 15;

                  const isHigh = score >= 80;
                  const isMedium = score >= 50 && score < 80;
                  const scoreColor = isHigh ? '#16a34a' : isMedium ? '#d97706' : '#dc2626';
                  const scoreBg = isHigh ? '#f0fdf4' : isMedium ? '#fffbeb' : '#fef2f2';
                  const scoreBorder = isHigh ? '#bbf7d0' : isMedium ? '#fde68a' : '#fecaca';

                  const autoHumanize = () => {
                    let current = (messageText || '').trim();
                    if (!current) {
                      current = '{Olá|Oi|Como vai} {primeiro_nome}! Tudo bem?';
                    } else {
                      if (!hasNameVar) {
                        current = `{Olá|Oi|Como vai} {primeiro_nome}!\n\n` + current;
                      } else if (!hasSpintax) {
                        current = current.replace(/^(Olá|Oi|Bom dia|Boa tarde|Boa noite)\b/i, '{Olá|Oi|Como vai}');
                        if (!current.includes('{') || !current.includes('|')) {
                          current = '{Olá|Oi|Como vai} ' + current;
                        }
                      }
                    }
                    handleMessageTextChange(current);
                  };

                  return (
                    <div style={{ marginTop: '14px', padding: '14px 16px', borderRadius: '12px', backgroundColor: scoreBg, border: `1px solid ${scoreBorder}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: scoreColor, fontSize: '0.92rem' }}>
                          <Shield size={18} />
                          Índice de Proteção Anti-Ban: {score}% ({isHigh ? 'Excelente' : isMedium ? 'Moderado' : 'Alto Risco de Bloqueio'})
                        </div>
                        {score < 80 && (
                          <button
                            type="button"
                            onClick={autoHumanize}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '20px',
                              backgroundColor: '#ffffff',
                              border: `1px solid ${scoreBorder}`,
                              color: scoreColor,
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                            }}
                          >
                            ✨ Humanizar Mensagem com 1 Clique
                          </button>
                        )}
                      </div>

                      {/* Barra de progresso */}
                      <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${score}%`, height: '100%', backgroundColor: scoreColor, transition: 'width 0.3s ease' }} />
                      </div>

                      {/* Badges de fatores */}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem' }}>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', background: hasNameVar ? '#dcfce7' : '#f1f5f9', color: hasNameVar ? '#15803d' : '#64748b', fontWeight: 600 }}>
                          {hasNameVar ? '✓' : '✗'} Personalização ({'{primeiro_nome}'})
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', background: hasSpintax ? '#dcfce7' : '#f1f5f9', color: hasSpintax ? '#15803d' : '#64748b', fontWeight: 600 }}>
                          {hasSpintax ? '✓' : '✗'} Variações Spintax ({'{Oi|Olá}'})
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', background: hasAntiHash ? '#dcfce7' : '#f1f5f9', color: hasAntiHash ? '#15803d' : '#64748b', fontWeight: 600 }}>
                          {hasAntiHash ? '✓' : '✗'} Anti-Hash Invisível (Unicode)
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', background: hasMultiTemplates ? '#dcfce7' : '#f1f5f9', color: hasMultiTemplates ? '#15803d' : '#64748b', fontWeight: 600 }}>
                          {hasMultiTemplates ? '✓' : '✗'} Rodízio de Templates ({selectedTemplates.length > 0 ? selectedTemplates.length : 1})
                        </span>
                        <span style={{ padding: '3px 8px', borderRadius: '6px', background: hasOptOut ? '#dcfce7' : '#f1f5f9', color: hasOptOut ? '#15803d' : '#64748b', fontWeight: 600 }}>
                          {hasOptOut ? '✓' : '✗'} Opt-out Anti-Denúncia ('SAIR')
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="attachment-box">
                <div style={{display: 'flex', alignItems: 'center', gap: '8px', color: '#3f4254', fontWeight: 600}}>
                  <Attachment size={18} /> 
                  {attachment ? (
                    <span style={{color: 'var(--primary-dark)', wordBreak: 'break-all'}}>{attachment.name}</span>
                  ) : (
                    <span>Anexar Arquivo (Mídia/Documento para WhatsApp e Telegram)</span>
                  )}
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  style={{display: 'none'}} 
                  accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx"
                  onChange={handleFileChange}
                />
                {attachment ? (
                  <button 
                    className="btn-pill btn-light" 
                    style={{color: '#ef4444', borderColor: '#fecaca'}} 
                    onClick={() => setAttachment(null)}
                  >
                    <Close size={16}/> Remover
                  </button>
                ) : (
                  <button className="btn-pill btn-light" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={16}/> Escolher Mídia
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CONFIGURAÇÃO */}
        {activeTab === 'config' && (
          <div className="tab-pane active animated-fade">
            <div className="premium-card" style={{maxWidth: '850px', margin: '0 auto'}}>
              <div className="card-header">
                <div className="card-title"><Sliders size={20} /> Configurações de Motor Anti-Ban & Políticas de Proteção</div>
              </div>
              
              <p style={{color: '#64748b', marginBottom: '24px', fontSize: '0.92rem', lineHeight: '1.5'}}>
                Políticas avançadas inspiradas na <strong>Evolution API</strong> e melhores práticas anti-bloqueio da Meta. O sistema utiliza assinaturas de navegadores legítimos, simulação de digitação humana, micro-variação anti-hash e rotação de linhas.
              </p>

              {/* SELEÇÃO RÁPIDA DE PERFIS DE SEGURANÇA (1 CLIQUE) */}
              <div style={{ marginBottom: '28px', padding: '16px', backgroundColor: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Shield size={18} color="#0284c7" /> Perfis Recomendados de Proteção Anti-Ban (Selecione com 1 clique):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => applyAntiBanProfile('warmup')}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: selectedAntiBanProfile === 'warmup' ? '2px solid #f97316' : '1px solid #fed7aa',
                      backgroundColor: selectedAntiBanProfile === 'warmup' ? '#fff7ed' : '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#c2410c', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      🔥 Modo Aquecimento (Chip Novo)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#9a3412', marginTop: '4px', lineHeight: '1.4' }}>
                      Para chips com menos de 25 dias ou sem histórico ativo. Delays longos (45s–90s) e lotes curtos com pausa de 3min.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyAntiBanProfile('recommended')}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: selectedAntiBanProfile === 'recommended' ? '2px solid #16a34a' : '1px solid #bbf7d0',
                      backgroundColor: selectedAntiBanProfile === 'recommended' ? '#f0fdf4' : '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#15803d', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      🛡️ Padrão Recomendado (Evolution API)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#166534', marginTop: '4px', lineHeight: '1.4' }}>
                      Equilíbrio ideal entre velocidade e proteção total. Delays de 25s–50s, pausas de 2min e limite de 35 envios/linha.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyAntiBanProfile('mature')}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      border: selectedAntiBanProfile === 'mature' ? '2px solid #0284c7' : '1px solid #bae6fd',
                      backgroundColor: selectedAntiBanProfile === 'mature' ? '#f0f9ff' : '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#0369a1', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      🚀 Número Maturado (+3 Meses)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#075985', marginTop: '4px', lineHeight: '1.4' }}>
                      Para números antigos com alto fluxo diário de conversas ativas. Delays de 15s–35s e lotes de 20 mensagens.
                    </div>
                  </button>
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group flex-1">
                  <label>Atraso Mínimo entre mensagens (segundos)</label>
                  <input 
                    type="number" 
                    className="modern-input" 
                    value={minDelay}
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setMinDelay(Math.max(1, Number(e.target.value)));
                    }} 
                  />
                </div>
                <div className="form-group flex-1">
                  <label>Atraso Máximo (segundos)</label>
                  <input 
                    type="number" 
                    className="modern-input" 
                    value={maxDelay}
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setMaxDelay(Math.max(minDelay, Number(e.target.value)));
                    }} 
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group flex-1">
                  <label>Pausar envio a cada (qtd de mensagens)</label>
                  <input 
                    type="number" 
                    className="modern-input" 
                    value={batchSize}
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setBatchSize(Math.max(1, Number(e.target.value)));
                    }} 
                  />
                </div>
                <div className="form-group flex-1">
                  <label>Tempo de pausa em lote (segundos)</label>
                  <input 
                    type="number" 
                    className="modern-input" 
                    value={batchPause}
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setBatchPause(Math.max(5, Number(e.target.value)));
                    }} 
                  />
                </div>
              </div>

              {/* CONTROLES AVANÇADOS DE ANTI-BAN (PADRÃO EVOLUTION API) */}
              <div style={{ marginTop: '20px', padding: '18px', backgroundColor: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Shield size={18} color="#16a34a" /> Recursos Ativos de Proteção da Conta
                </div>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={simulateTyping} 
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setSimulateTyping(e.target.checked);
                    }} 
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>Simulação de Presença & Digitação Humana ('Digitando...' / 'Gravando...')</span>
                    <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '0.8rem' }}>
                      Inscreve na presença do contato (simulando abertura real do chat no WhatsApp Web), envia sinal de "online", simula digitação proporcional ao tamanho do texto com micro-pausas humanas antes do envio.
                    </p>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={enableAntiHash} 
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setEnableAntiHash(e.target.checked);
                    }} 
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>Variação Invisível Anti-Hash (Zero-Width Unicode)</span>
                    <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '0.8rem' }}>
                      Injeta micro-caracteres invisíveis que tornam o código hash criptográfico de cada mensagem 100% exclusivo. Impede que os filtros automatizados da Meta detectem mensagens idênticas enviadas em massa.
                    </p>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={enableOptOutFooter} 
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setEnableOptOutFooter(e.target.checked);
                    }} 
                    style={{ marginTop: '3px' }}
                  />
                  <div style={{ flex: 1 }}>
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>Rodapé de Opt-out Amigável Automático (Redução de Denúncias à Meta)</span>
                    <p style={{ margin: '2px 0 6px', color: '#64748b', fontSize: '0.8rem' }}>
                      Adiciona instrução clara para responder 'SAIR'. O CRM descadastra o contato automaticamente assim que ele responde, <strong>evitando que o contato clique no botão 'Denunciar Spam'</strong> (principal causador de bloqueios da Meta).
                    </p>
                    {enableOptOutFooter && (
                      <input
                        type="text"
                        className="modern-input"
                        style={{ fontSize: '0.82rem', padding: '6px 10px', marginTop: '4px' }}
                        value={optOutFooterText}
                        onChange={(e) => setOptOutFooterText(e.target.value)}
                        placeholder="Caso não queira mais receber novidades, responda 'SAIR'."
                      />
                    )}
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={safeHoursOnly} 
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setSafeHoursOnly(e.target.checked);
                    }} 
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>Respeitar Janela de Horário Seguro (08:00 às 20:00)</span>
                    <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '0.8rem' }}>
                      Pausa os envios automaticamente caso o disparo entre no período noturno/madrugada, evitando denúncias imediatas por incômodo em horários de repouso.
                    </p>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={enableDailyLimit} 
                    onChange={(e) => {
                      setSelectedAntiBanProfile('custom');
                      setEnableDailyLimit(e.target.checked);
                    }} 
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>Trava Diária de Segurança por Linha Conectada</span>
                    <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: '0.8rem' }}>
                      Pausa o envio automaticamente ao atingir o limite estipulado abaixo (multiplicado pela quantidade de linhas de WhatsApp ativas no rodízio), protegendo seus números contra o teto heurístico de mensagens da Meta.
                    </p>
                  </div>
                </label>

                {enableDailyLimit && (
                  <div style={{ paddingLeft: '26px' }}>
                    <label style={{ fontSize: '0.85rem', color: '#475569', display: 'block', marginBottom: '4px' }}>
                      Limite seguro de envios por linha (Recomendado: 25 a 35 para chips novos, 50 para maturados):
                    </label>
                    <input 
                      type="number" 
                      className="modern-input" 
                      style={{ maxWidth: '160px', padding: '6px 10px', fontSize: '0.85rem' }}
                      value={dailySafeLimit}
                      onChange={(e) => {
                        setSelectedAntiBanProfile('custom');
                        setDailySafeLimit(Math.max(5, Number(e.target.value)));
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="form-group" style={{ marginTop: '20px' }}>
                <label>Canal e Linhas de Remetente Ativas</label>
                <div style={{ display: 'flex', gap: '14px', alignItems: 'center', padding: '16px 20px', backgroundColor: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                  {channel === 'whatsapp' ? (
                    <>
                      <div className="channel-icon whatsapp" style={{ width: 38, height: 38 }}>
                        <Smartphone size={20} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, color: '#1e1e2d' }}>
                          WhatsApp ({waSlots.filter(s => s.status === 'connected').length} de {waSlots.length || 5} Linhas Conectadas em Rodízio)
                        </div>
                        <div style={{ fontSize: '0.8rem', color: waStatus === 'connected' ? '#16a34a' : '#ef4444' }}>
                          ● {waStatus === 'connected' ? 'Sessões Baileys com Fingerprint Legítimo e Proteção Anti-Ban' : 'Desconectado - Conecte na página Conexões'}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="channel-icon telegram" style={{ width: 38, height: 38 }}>
                        <Telegram size={20} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, color: '#1e1e2d' }}>Bot Telegram {tgBotInfo?.username ? `(@${tgBotInfo.username})` : ''}</div>
                        <div style={{ fontSize: '0.8rem', color: tgStatus === 'connected' ? '#0284c7' : '#ef4444' }}>
                          ● {tgStatus === 'connected' ? `Conectado como ${tgBotInfo?.first_name || 'Bot'}` : 'Desconectado - Conecte na página Conexões'}
                        </div>
                      </div>
                    </>
                  )}
                  <button className="btn-pill btn-light" onClick={() => setChannel(channel === 'whatsapp' ? 'telegram' : 'whatsapp')} style={{ fontSize: '0.8rem' }}>
                    Alternar para {channel === 'whatsapp' ? 'Telegram' : 'WhatsApp'}
                  </button>
                </div>
              </div>
              
              {/* GUIA COMPLETO ANTI-BAN (PADRÃO EVOLUTION API & METODOLOGIA DE MATURAÇÃO) */}
              <div style={{marginTop: '24px', padding: '18px', backgroundColor: '#f0fdf4', borderRadius: '14px', display: 'flex', gap: '14px', alignItems: 'flex-start', border: '1px solid #bbf7d0'}}>
                <Shield size={24} color="#16a34a" style={{flexShrink: 0, marginTop: '2px'}} />
                <div>
                  <h4 style={{margin: '0 0 6px 0', color: '#15803d', fontSize: '0.98rem'}}>
                    🛡️ Regras de Ouro da Evolution API para Proteger suas Contas de WhatsApp
                  </h4>
                  <p style={{margin: '0 0 10px 0', color: '#166534', fontSize: '0.85rem', lineHeight: '1.5'}}>
                    Mais de 85% dos banimentos da Meta acontecem porque <strong>os contatos clicam no botão "Denunciar Spam"</strong> ou porque o número disparou para dezenas de pessoas frias sem ter histórico prévio de conversas reais.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginTop: '12px' }}>
                    <div style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #dcfce7', fontSize: '0.8rem', color: '#14532d' }}>
                      <strong>1. Maturação de Chip (Warm-up):</strong> Nunca dispare em chips novos sem antes trocar mensagens durante 1 a 2 semanas com amigos, grupos familiares e contatos salvos na agenda.
                    </div>
                    <div style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #dcfce7', fontSize: '0.8rem', color: '#14532d' }}>
                      <strong>2. Distribuição entre Múltiplas Linhas:</strong> Conecte até 5 números de WhatsApp no CRM. O sistema divide automaticamente a carga entre eles via Round-Robin.
                    </div>
                    <div style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #dcfce7', fontSize: '0.8rem', color: '#14532d' }}>
                      <strong>3. Spintax + Nome Obrigatório:</strong> Use <code>{'{primeiro_nome}'}</code> e variações <code>{'{Olá|Oi|Como vai}'}</code>. Mensagens com textos idênticos acionam a heurística de bot da Meta.
                    </div>
                    <div style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #dcfce7', fontSize: '0.8rem', color: '#14532d' }}>
                      <strong>4. Cláusula de Opt-out:</strong> Mantenha o rodapé "Responda SAIR". O lead insatisfeito responde "sair", o CRM bloqueia novos envios e ele NÃO clica em denunciar.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: DISPARO */}
        {activeTab === 'disparo' && (
          <div className="tab-pane active animated-fade">
            <div className="mass-dashboard-2col" style={{gridTemplateColumns: '1fr 1fr'}}>
              
              {/* Preview Box */}
              <div className="premium-card">
                 <div className="card-header">
                   <div className="card-title">
                     <FileText size={20} /> Preview da Mensagem ({channel === 'telegram' ? 'Telegram' : 'WhatsApp'})
                   </div>
                 </div>
                 
                 <div className={`preview-window ${channel === 'telegram' ? 'telegram' : ''}`}>
                    <div className="preview-top">
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                        <div style={{width: 36, height: 36, borderRadius: '50%', backgroundColor: 'white', color: channel === 'telegram' ? '#229ED9' : '#075E54', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold'}}>
                          {channel === 'telegram' ? 'TG' : 'WA'}
                        </div>
                        <div>
                          <div style={{fontWeight: 600, fontSize: '0.95rem'}}>
                            {channel === 'telegram' 
                              ? (tgBotInfo?.first_name || 'Bot Telegram') 
                              : (contacts.length > 0 && contacts[0]?.name ? `${contacts[0].name} (1º contato da lista)` : 'Exemplo de Contato')}
                          </div>
                          <div style={{fontSize: '0.75rem', opacity: 0.9}}>online</div>
                        </div>
                      </div>
                    </div>
                    <div className="preview-chat">
                      <div className="chat-bubble">
                        {previewText ? (
                          <div style={{ whiteSpace: 'pre-wrap' }}>{previewText}</div>
                        ) : (
                          <span style={{color: '#667781', fontStyle: 'italic', fontSize: '0.85rem'}}>Clique no botão abaixo para gerar uma simulação com spintax e variáveis...</span>
                        )}
                      </div>
                    </div>
                 </div>
                 
                 <div style={{display: 'flex', justifyContent: 'center', marginTop: '24px'}}>
                    <button className="btn-pill btn-light" onClick={handleTestSpintax}>
                      <Refresh size={14}/> Gerar Variação Aleatória
                    </button>
                 </div>
              </div>

              {/* Action Box */}
              <div style={{display: 'flex', flexDirection: 'column', gap: '24px'}}>
                <div className="premium-card">
                  <div className="card-header">
                    <div className="card-title"><Clock size={20} /> Agendamento & Canal</div>
                  </div>
                  <p style={{fontSize: '0.9rem', color: '#a1a5b7', marginBottom: '8px'}}>
                    Lista selecionada: <strong>{currentList ? currentList.name : 'Nenhuma'}</strong>
                  </p>
                  <p style={{fontSize: '0.9rem', color: '#a1a5b7', marginBottom: '16px'}}>
                    Canal ativo: <strong style={{ color: channel === 'telegram' ? '#0284c7' : '#16a34a' }}>{channel === 'telegram' ? 'Telegram Bot' : 'WhatsApp'}</strong>
                  </p>
                  <input type="datetime-local" className="modern-input" />
                </div>
                
                <div className="premium-card" style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
                  <div style={{textAlign: 'center', marginBottom: '20px'}}>
                    <div style={{fontSize: '3rem', fontWeight: 800, color: '#1e1e2d'}}>
                      {isPaused && resumeIndex > 0 && resumeIndex < contacts.length
                        ? `${contacts.length - resumeIndex} / ${contacts.length}`
                        : contacts.length}
                    </div>
                    <div style={{fontSize: '0.9rem', color: '#a1a5b7', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em'}}>
                      {isPaused && resumeIndex > 0 && resumeIndex < contacts.length
                        ? 'Contatos Restantes Para Retomar'
                        : 'Contatos Prontos Para Envio'}
                    </div>
                    <div style={{ marginTop: '12px', display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '20px', backgroundColor: channel === 'telegram' ? '#e0f2fe' : '#dcfce7', color: channel === 'telegram' ? '#0369a1' : '#15803d', fontWeight: 700, fontSize: '0.85rem' }}>
                      {channel === 'telegram' ? <Telegram size={16}/> : <Smartphone size={16}/>}
                      Disparo configurado via {channel === 'telegram' ? 'Telegram' : 'WhatsApp'}
                    </div>
                  </div>

                  {/* Card de Progresso Pausado */}
                  {(isPaused || isDispatching) && resumeIndex > 0 && resumeIndex < contacts.length && (
                    <div style={{
                      marginBottom: '20px',
                      padding: '14px 16px',
                      borderRadius: '14px',
                      backgroundColor: isDispatching ? '#eff6ff' : '#fffbeb',
                      border: `1px solid ${isDispatching ? '#bfdbfe' : '#fde68a'}`,
                      color: isDispatching ? '#1e40af' : '#92400e',
                      fontSize: '0.85rem'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontWeight: 700 }}>
                        <span>
                          {isDispatching ? '🚀 Disparo em andamento' : '⏸️ Disparo pausado — ponto de retomada salvo'}
                        </span>
                        <span>{Math.round((resumeIndex / contacts.length) * 100)}% ({resumeIndex}/{contacts.length})</span>
                      </div>
                      <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(0,0,0,0.08)', borderRadius: '999px', overflow: 'hidden', marginBottom: '8px' }}>
                        <div style={{
                          width: `${Math.min(100, Math.round((resumeIndex / contacts.length) * 100))}%`,
                          height: '100%',
                          backgroundColor: isDispatching ? '#2563eb' : '#f59e0b',
                          transition: 'width 0.3s ease'
                        }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '0.8rem' }}>
                        <span>
                          Próximo da fila: <strong>#{resumeIndex + 1} - {contacts[resumeIndex]?.name || 'Contato'}</strong> ({contacts[resumeIndex]?.phone || ''})
                        </span>
                        <span>
                          Enviados: <strong>{stats.sent}</strong> | Falhas: <strong>{stats.failed}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {!isDispatching && isPaused && resumeIndex > 0 && resumeIndex < contacts.length ? (
                      <>
                        <button 
                          className={`btn-huge ${channel === 'telegram' ? 'btn-telegram' : 'btn-whatsapp'}`}
                          onClick={() => handleStartDispatch({ resume: true })}
                          disabled={contacts.length === 0}
                          style={{ width: '100%' }}
                        >
                          <Play size={24} /> CONTINUAR DE ONDE PAROU ({contacts.length - resumeIndex} RESTANTES)
                        </button>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <button 
                            className="btn-huge"
                            onClick={() => handleStartDispatch({ resume: false })}
                            style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', cursor: 'pointer', flex: 1, fontSize: '0.9rem', padding: '12px 16px' }}
                            title="Ignorar pausa e enviar novamente desde o primeiro contato"
                          >
                            <Send size={18} /> Disparar Tudo do Início
                          </button>
                          <button 
                            className="btn-huge"
                            onClick={handleResetProgress}
                            style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', cursor: 'pointer', flex: 1, fontSize: '0.9rem', padding: '12px 16px' }}
                            title="Zerar o progresso salvo desta lista"
                          >
                            <Reload size={18} /> Zerar Fila Salva
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <button 
                          className={`btn-huge ${channel === 'telegram' ? 'btn-telegram' : 'btn-whatsapp'}`}
                          onClick={() => handleStartDispatch({ resume: false })}
                          disabled={isDispatching || contacts.length === 0}
                          style={{ opacity: (isDispatching || contacts.length === 0) ? 0.6 : 1, flex: 1, minWidth: '220px' }}
                        >
                          <Send size={24} /> {isDispatching ? 'DISPARANDO MENSAGENS...' : `INICIAR DISPARO VIA ${channel.toUpperCase()}`}
                        </button>

                        {isDispatching && (
                          <>
                            <button 
                              className="btn-huge"
                              onClick={handlePauseDispatch}
                              style={{ background: '#F59E0B', color: '#FFFFFF', border: 'none', cursor: 'pointer', flex: 1, minWidth: '180px' }}
                              title="Pausar disparo mantendo a posição exata para retomar depois"
                            >
                              <Pause size={24} /> PAUSAR DISPARO
                            </button>
                            <button 
                              className="btn-huge"
                              onClick={handleStopDispatch}
                              style={{ background: '#DC2626', color: '#FFFFFF', border: 'none', cursor: 'pointer', flex: 1, minWidth: '180px' }}
                              title="Encerrar e zerar o progresso da fila"
                            >
                              <Close size={24} /> ENCERRAR E ZERAR
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* TAB 4: RELATÓRIOS E LOGS */}
        {activeTab === 'logs' && (
          <div className="tab-pane active animated-fade">
            <div className="premium-card" style={{marginBottom: '24px'}}>
              <div className="card-header">
                <div className="card-title"><ChartBarBig size={20} /> Desempenho da Campanha</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  {currentList ? currentList.name : 'Campanha Atual'}
                </div>
              </div>
              
              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-value">{stats.total || contacts.length}</div>
                  <div className="stat-label">Total de Contatos</div>
                </div>
                <div className="stat-box success">
                  <div className="stat-value">{stats.sent}</div>
                  <div className="stat-label">Enviadas <Check size={14}/></div>
                </div>
                <div className="stat-box error">
                  <div className="stat-value">{stats.failed}</div>
                  <div className="stat-label">Falhas <Close size={14}/></div>
                </div>
              </div>

              {/* Barra de Progresso e Retomada na aba de Relatórios */}
              {(isDispatching || (isPaused && resumeIndex > 0 && resumeIndex < contacts.length)) && (
                <div style={{
                  marginTop: '20px',
                  padding: '14px 18px',
                  borderRadius: '14px',
                  backgroundColor: isDispatching ? '#eff6ff' : '#fffbeb',
                  border: `1px solid ${isDispatching ? '#bfdbfe' : '#fde68a'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontWeight: 700, color: isDispatching ? '#1e40af' : '#92400e', fontSize: '0.9rem' }}>
                      {isDispatching
                        ? `🚀 Processando fila: ${resumeIndex} de ${contacts.length} concluídos (${contacts.length - resumeIndex} restantes)`
                        : `⏸️ Disparo pausado no contato #${resumeIndex + 1} (${contacts[resumeIndex]?.name || 'Contato'}) — faltam ${contacts.length - resumeIndex} envios`}
                    </div>
                    <span style={{ fontWeight: 700, fontSize: '0.85rem', color: isDispatching ? '#1d4ed8' : '#b45309' }}>
                      {Math.round((resumeIndex / Math.max(1, contacts.length)) * 100)}%
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(0,0,0,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{
                      width: `${Math.min(100, Math.round((resumeIndex / Math.max(1, contacts.length)) * 100))}%`,
                      height: '100%',
                      backgroundColor: isDispatching ? '#2563eb' : '#f59e0b',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>
                </div>
              )}
            </div>

            <div className="premium-card">
              <div className="card-header">
                <div className="card-title">Console de Logs em Tempo Real</div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {isDispatching && (
                    <>
                      <button 
                        className="btn-pill"
                        style={{ background: '#FEF3C7', color: '#B45309', border: '1px solid #FCD34D', fontWeight: 700 }}
                        onClick={handlePauseDispatch}
                      >
                        <Pause size={14} /> Pausar Disparo
                      </button>
                      <button 
                        className="btn-pill"
                        style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FCA5A5', fontWeight: 600 }}
                        onClick={handleStopDispatch}
                      >
                        <Close size={14} /> Encerrar e Zerar
                      </button>
                    </>
                  )}
                  {!isDispatching && isPaused && resumeIndex > 0 && resumeIndex < contacts.length && (
                    <>
                      <button 
                        className="btn-pill"
                        style={{ background: '#DCFCE7', color: '#15803D', border: '1px solid #86EFAC', fontWeight: 700 }}
                        onClick={() => handleStartDispatch({ resume: true })}
                      >
                        <Play size={14} /> Continuar de onde parou ({contacts.length - resumeIndex} restantes)
                      </button>
                      <button 
                        className="btn-pill btn-light"
                        style={{ color: '#B91C1C' }}
                        onClick={handleResetProgress}
                      >
                        <Reload size={14} /> Zerar Fila
                      </button>
                    </>
                  )}
                  <button 
                    className="btn-pill btn-light"
                    onClick={() => {
                      const csvContent = "data:text/csv;charset=utf-8," + dispatchLogs.map(l => `"${l.time}","${l.type}","${l.text}"`).join("\n");
                      const encodedUri = encodeURI(csvContent);
                      const link = document.createElement("a");
                      link.setAttribute("href", encodedUri);
                      link.setAttribute("download", "logs_disparo.csv");
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                  >
                    Exportar CSV
                  </button>
                </div>
              </div>
              
              <div className="logs-terminal">
                {dispatchLogs.map(log => (
                  <div key={log.id} className={`log-entry ${log.type}`}>
                    [{log.time}] {log.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* MODAL DE LISTAS SALVAS */}
      {isListModalOpen && (
        <div className="modal-overlay" onClick={() => setIsListModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h2>Gerenciar Listas de Contatos</h2>
              <button className="btn-icon" onClick={() => setIsListModalOpen(false)}>
                <Close size={24} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Formulário de Criação Rápida */}
              <form onSubmit={handleCreateList} style={{ display: 'flex', gap: '10px' }}>
                <input 
                  type="text" 
                  className="modern-input" 
                  placeholder="Nome da nova lista (ex: Leads Instagram)" 
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button 
                  type="submit" 
                  className="btn-primary" 
                  disabled={isCreatingList || !newListName.trim()}
                  style={{ padding: '0 20px', whiteSpace: 'nowrap' }}
                >
                  {isCreatingList ? 'Criando...' : '+ Criar Lista'}
                </button>
              </form>

              {/* Lista de Listas Salvas */}
              <div>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Listas Disponíveis:</h4>
                {lists.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '16px' }}>
                    Nenhuma lista cadastrada ainda. Crie uma acima!
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                    {lists.map(l => {
                      const isSelected = selectedListIds.includes(String(l.id));
                      return (
                      <div 
                        key={l.id} 
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 16px',
                          border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                          borderRadius: '8px',
                          backgroundColor: isSelected ? '#F0FDF4' : 'var(--surface)',
                          cursor: 'pointer'
                        }}
                        onClick={() => toggleListSelection(l.id)}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              style={{ width: 16, height: 16, accentColor: '#16a34a', cursor: 'pointer' }}
                            />
                            <strong style={{ color: 'var(--text-main)', fontSize: '0.95rem' }}>{l.name}</strong>
                            {(l.is_system || l.name === 'Agendados') && (
                              <span style={{ fontSize: '0.7rem', background: 'rgba(99, 102, 241, 0.12)', color: '#6366f1', padding: '2px 8px', borderRadius: '10px', fontWeight: 600 }}>
                                Automática • Agenda
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', paddingLeft: '24px' }}>
                            {l.count || 0} contato(s)
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                          <button 
                            className="btn-pill btn-light"
                            onClick={() => toggleListSelection(l.id)}
                            style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                          >
                            {isSelected ? '✓ Selecionada' : 'Incluir'}
                          </button>
                          {!(l.is_system || l.name === 'Agendados') && (
                            <button 
                              className="btn-icon" 
                              title="Excluir lista"
                              onClick={() => handleDeleteList(l.id, l.name)}
                              style={{ color: '#EF4444', padding: '6px' }}
                            >
                              <Trash size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODAL DE TEMPLATES (SELEÇÃO MÚLTIPLA DE MENSAGENS) */}
      {isTemplateModalOpen && (
        <div className="modal-overlay" onClick={() => setIsTemplateModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '620px' }}>
            <div className="modal-header">
              <h2>Selecionar Templates da Campanha</h2>
              <button className="btn-icon" onClick={() => setIsTemplateModalOpen(false)}>
                <Close size={24} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                  Marque <strong>1 ou mais templates</strong> para enviar ao mesmo tempo (em rodízio ou sequência):
                </span>
                {savedTemplates.length > 0 && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn-pill btn-light"
                      style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                      onClick={() => {
                        const all = savedTemplates.map(t => ({ id: t.id, title: t.title || 'Template', content: t.content || '' }));
                        setSelectedTemplates(all);
                        if (all.length > 0) {
                          setActiveTemplateIndex(0);
                          setMessageText(all[0].content || '');
                        }
                      }}
                    >
                      ✓ Selecionar Todos ({savedTemplates.length})
                    </button>
                    {selectedTemplates.length > 0 && (
                      <button
                        type="button"
                        className="btn-pill btn-light"
                        style={{ fontSize: '0.75rem', padding: '4px 10px', color: '#ef4444' }}
                        onClick={() => setSelectedTemplates([])}
                      >
                        Limpar Seleção
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Lista de Templates com Checkbox */}
              {savedTemplates.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0', margin: 0 }}>
                  Nenhum template salvo ainda. Crie um abaixo ou na aba Templates!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                  {savedTemplates.map(t => {
                    const checked = isTemplateSelected(t.id);
                    return (
                      <div 
                        key={t.id} 
                        onClick={() => toggleTemplateSelection(t)}
                        style={{ 
                          padding: '12px 14px', 
                          border: checked ? '2px solid #16a34a' : '1px solid var(--border)', 
                          borderRadius: '10px', 
                          cursor: 'pointer', 
                          backgroundColor: checked ? '#f0fdf4' : 'var(--surface)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                          transition: 'all 0.15s ease' 
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          style={{ width: 18, height: 18, marginTop: '2px', accentColor: '#16a34a', cursor: 'pointer', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-main)' }}>{t.title || 'Sem título'}</h4>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: checked ? '#15803d' : '#64748b' }}>
                              {checked ? '✓ Selecionado' : 'Clique para selecionar'}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {t.content}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Formulário Rápido para Criar Novo Template aqui mesmo */}
              <form onSubmit={handleCreateQuickTemplate} style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                  + Criar Novo Template Rápido
                </div>
                <input
                  type="text"
                  className="modern-input"
                  placeholder="Título do template (ex: Abordagem 2 - Promoção)"
                  value={newQuickTemplateTitle}
                  onChange={e => setNewQuickTemplateTitle(e.target.value)}
                  style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                />
                <textarea
                  className="modern-input"
                  placeholder="Texto da mensagem (pode usar {primeiro_nome}, {saudacao}, Spintax...)"
                  value={newQuickTemplateContent}
                  onChange={e => setNewQuickTemplateContent(e.target.value)}
                  rows={2}
                  style={{ padding: '8px 12px', fontSize: '0.85rem', resize: 'vertical' }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="submit"
                    className="btn-pill btn-light"
                    disabled={isCreatingTemplate || !newQuickTemplateTitle.trim() || !newQuickTemplateContent.trim()}
                    style={{ fontSize: '0.8rem', fontWeight: 700 }}
                  >
                    {isCreatingTemplate ? 'Salvando...' : '+ Salvar e Incluir na Campanha'}
                  </button>
                </div>
              </form>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setIsTemplateModalOpen(false)}
                  style={{ padding: '10px 22px' }}
                >
                  Confirmar Seleção ({selectedTemplates.length} template{selectedTemplates.length === 1 ? '' : 's'})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

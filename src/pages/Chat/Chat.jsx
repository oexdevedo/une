import React, { useState, useRef, useEffect } from 'react';
import data from '@emoji-mart/data';
import Picker from '@emoji-mart/react';
import './Chat.css';
import {
  Search,
  Menu,
  MoreVertical,
  ChevronDown,
  Smile,
  Attachment,
  Image as ImageIcon,
  Send,
  Star,
  User,
  Mic,
  Square,
  ChevronDown as ChevronDownIcon,
  Trash
} from 'pixelarticons/react';
import { getWorkspaceId } from '../../utils/workspace';

export default function Chat() {
  const workspaceId = getWorkspaceId();
  const [localMessages, setLocalMessages] = useState([]);
  const [waContacts, setWaContacts] = useState([]);
  const [activeContactId, setActiveContactId] = useState(null);
  const [activePlatform, setActivePlatform] = useState('whatsapp');
  const [kapsoInfo, setKapsoInfo] = useState(null);
  const [kapsoTemplates, setKapsoTemplates] = useState([]);
  const [selectedKapsoTemplate, setSelectedKapsoTemplate] = useState('');
  const [kapsoParamValue, setKapsoParamValue] = useState('');
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [newKapsoPhone, setNewKapsoPhone] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const fileInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const messagesEndRef = useRef(null);
  const chatMessagesRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [chatAgents, setChatAgents] = useState({});
  const [agentsList, setAgentsList] = useState([]);
  const [automationsList, setAutomationsList] = useState([]);
  const [autoRespondAll, setAutoRespondAll] = useState(false);
  const [autoRespondType, setAutoRespondType] = useState('agent');
  const [autoRespondTarget, setAutoRespondTarget] = useState('none');

  useEffect(() => {
    // 1. Agentes
    fetch(`/api/agents?workspace_id=${workspaceId}`)
      .then(res => res.json())
      .then(data => {
        setAgentsList([{ id: 'none', name: 'Nenhum Agente (Manual)' }, ...(Array.isArray(data) ? data : [])]);
      })
      .catch(err => console.error('Error fetching agents:', err));

    // Status da conta Kapso (Negócios - API Oficial) e templates aprovados
    const loadKapsoTemplates = () => {
      fetch(`/api/connections/kapso/templates?workspace_id=${workspaceId}`)
        .then(res => res.json())
        .then(data => {
          if (data?.success && Array.isArray(data.templates)) {
            setKapsoTemplates(data.templates);
            const firstApproved = data.templates.find(t => t.status === 'APPROVED') || data.templates[0];
            if (firstApproved) {
              setSelectedKapsoTemplate(prev => prev || firstApproved.name);
            }
          }
        })
        .catch(() => {});
    };

    fetch(`/api/connections/kapso?workspace_id=${workspaceId}`)
      .then(res => res.json())
      .then(data => {
        if (data?.success && data?.config) {
          setKapsoInfo(data.config);
          if (data.config.has_api_key) loadKapsoTemplates();
        }
      })
      .catch(() => {});

    // 2. Automações
    fetch(`/api/automations?workspace_id=${workspaceId}`)
      .then(res => res.json())
      .then(data => {
        let list = Array.isArray(data) ? [...data] : [];
        try {
          const saved = localStorage.getItem(`unne_automations_list_ws_${workspaceId}`) || localStorage.getItem('unne_automations_list');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              const existingIds = new Set(list.map(a => String(a.id)));
              parsed.forEach(p => {
                if (!existingIds.has(String(p.id))) {
                  list.push(p);
                }
              });
            }
          }
        } catch (e) {}
        if (list.length === 0) {
          list = [{ id: 1, name: 'Orquestra de Agentes (Porteiro)' }];
        }
        setAutomationsList(list);
      })
      .catch(err => {
        console.error('Error fetching automations:', err);
        try {
          const saved = localStorage.getItem(`unne_automations_list_ws_${workspaceId}`) || localStorage.getItem('unne_automations_list');
          if (saved) setAutomationsList(JSON.parse(saved));
          else setAutomationsList([{ id: 1, name: 'Orquestra de Agentes (Porteiro)' }]);
        } catch(e) {
          setAutomationsList([{ id: 1, name: 'Orquestra de Agentes (Porteiro)' }]);
        }
      });

    // 3. Configuração Global de Auto-resposta
    fetch(`/api/workspaces/${workspaceId}/auto_respond`)
      .then(res => res.json())
      .then(data => {
        if (data) {
          setAutoRespondAll(data.auto_respond_all === 1);
          setAutoRespondType(data.auto_respond_type || 'agent');
          setAutoRespondTarget(data.auto_respond_target_id || 'none');
        }
      })
      .catch(err => console.error('Error fetching auto respond settings:', err));

    // 4. Atribuições individuais
    fetch(`/api/workspaces/${workspaceId}/chat_assignments`)
      .then(res => res.json())
      .then(data => {
        setChatAgents(data || {});
      })
      .catch(err => console.error('Error fetching chat assignments:', err));
  }, [workspaceId]);

  const handleToggleAutoRespondAll = async (checked) => {
    setAutoRespondAll(checked);
    let targetId = autoRespondTarget;
    let targetType = autoRespondType;
    
    if (checked && (!targetId || targetId === 'none')) {
      if (agentsList.length > 1) {
        targetId = String(agentsList[1].id);
        targetType = 'agent';
      } else if (automationsList.length > 0) {
        targetId = `auto_${automationsList[0].id}`;
        targetType = 'automation';
      }
      setAutoRespondTarget(targetId);
      setAutoRespondType(targetType);
    }

    try {
      await fetch(`/api/workspaces/${workspaceId}/auto_respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auto_respond_all: checked ? 1 : 0,
          auto_respond_type: targetType,
          auto_respond_target_id: checked ? targetId : 'none'
        })
      });
    } catch (e) {
      console.error('Error saving auto_respond:', e);
    }
  };

  const handleTargetSelectChange = async (selectedValue) => {
    if (selectedValue === 'none') {
      setAutoRespondAll(false);
      setAutoRespondTarget('none');
      try {
        await fetch(`/api/workspaces/${workspaceId}/auto_respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            auto_respond_all: 0,
            auto_respond_type: 'agent',
            auto_respond_target_id: 'none'
          })
        });
      } catch (e) {
        console.error('Error saving auto_respond:', e);
      }
    } else {
      const isAuto = selectedValue.startsWith('auto_');
      const targetType = isAuto ? 'automation' : 'agent';
      const targetId = isAuto ? selectedValue : selectedValue.replace('agent_', '');

      setAutoRespondAll(true);
      setAutoRespondType(targetType);
      setAutoRespondTarget(targetId);

      try {
        await fetch(`/api/workspaces/${workspaceId}/auto_respond`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            auto_respond_all: 1,
            auto_respond_type: targetType,
            auto_respond_target_id: targetId
          })
        });
      } catch (e) {
        console.error('Error saving auto_respond:', e);
      }
    }
  };

  const handleAgentChange = async (contactId, agentId) => {
    setChatAgents(prev => ({...prev, [contactId]: agentId}));
    try {
      await fetch(`/api/workspaces/${workspaceId}/chat_assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          remote_jid: contactId, 
          agent_id: agentId === 'global' ? 'none' : agentId 
        })
      });
    } catch (e) {
      console.error('Error saving assignment:', e);
    }
  };

  // Auto-scroll when chat changes
  useEffect(() => {
    scrollToBottom('auto');
    const pageContainer = document.querySelector('.page-container');
    if (pageContainer) pageContainer.scrollLeft = 0;
  }, [activeContactId]);

  // Smart auto-scroll on new messages
  useEffect(() => {
    if (!showScrollButton) {
      scrollToBottom('smooth');
    }
  }, [waContacts, localMessages]);

  const scrollToBottom = (behavior = 'smooth') => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTo({
        top: chatMessagesRef.current.scrollHeight,
        behavior
      });
    }
  };

  const handleScroll = () => {
    if (!chatMessagesRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatMessagesRef.current;
    // Se a barra de rolagem estiver mais de 100px distante do fundo, mostramos o botão
    if (scrollHeight - scrollTop - clientHeight > 100) {
      setShowScrollButton(true);
    } else {
      setShowScrollButton(false);
    }
  };

  const handleSend = async () => {
    if (!inputValue.trim() || !activeContactId) return;
    
    const textToSend = inputValue;
    setInputValue('');
    setShowEmojiPicker(false);

    try {
      const targetChannel = (activePlatform === 'kapso' || activeContactId.endsWith('@kapso'))
        ? 'kapso'
        : (activePlatform === 'telegram' || activeContactId.endsWith('@telegram'))
          ? 'telegram'
          : 'whatsapp';

      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          to: activeContactId,
          text: textToSend,
          channel: targetChannel
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const isOutside24h =
          errData.code === 'OUTSIDE_24H_WINDOW' ||
          String(errData.error || '').toLowerCase().includes('24-hour') ||
          String(errData.error || '').toLowerCase().includes('janela de 24h');

        if (targetChannel === 'kapso' && isOutside24h) {
          const preferredTpl =
            kapsoTemplates.find(t => t.name === selectedKapsoTemplate && t.status === 'APPROVED')?.name ||
            kapsoTemplates.find(t => t.name === 'atendimento_unne' && t.status === 'APPROVED')?.name ||
            kapsoTemplates.find(t => t.status === 'APPROVED')?.name ||
            errData.suggested_template ||
            'atendimento_unne';

          const confirmFallback = window.confirm(
            `⏳ A janela de 24h da Meta está fechada para este contato (texto livre só libera depois que o cliente responder).\n\nDeseja enviar o template aprovado "${preferredTpl}" agora para abrir a conversa?`
          );
          if (confirmFallback) {
            await handleSendKapsoTemplate(preferredTpl);
          } else {
            setInputValue(textToSend);
          }
        } else {
          alert(errData.error || 'Erro ao enviar mensagem.');
        }
      }
      // A mensagem será retornada pelo polling do useEffect, então não precisamos atualizar o state local.
      // Se quisermos, poderíamos usar um state local de loading ou optimistic UI,
      // mas o useEffect já puxa o histórico que agora inclui as msg enviadas (fromMe: true).
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };

  const handleSendKapsoTemplate = async (overrideTemplateName) => {
    const targetName = (typeof overrideTemplateName === 'string' && overrideTemplateName) ? overrideTemplateName : selectedKapsoTemplate;
    if (!activeContactId || !targetName || sendingTemplate) return;
    const tpl = kapsoTemplates.find(t => t.name === targetName) || { name: targetName, language: 'pt_BR', status: 'APPROVED', components: [] };
    if (tpl.status && tpl.status !== 'APPROVED') {
      alert(`O template "${tpl.name}" ainda está com status ${tpl.status} na Meta. Aguarde a aprovação (costuma levar 1-2 minutos) e clique em atualizar.`);
      return;
    }

    const bodyComp = (tpl.components || []).find(c => String(c.type || '').toUpperCase() === 'BODY');
    const bodyText = bodyComp?.text || '';
    const matches = [...bodyText.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)];
    const components = [];
    if (matches.length > 0) {
      const val = (kapsoParamValue || activeContact?.name || 'Cliente').trim();
      components.push({
        type: 'body',
        parameters: matches.map(m => {
          const key = m[1];
          const isNumeric = /^\d+$/.test(key);
          return isNumeric
            ? { type: 'text', text: val }
            : { type: 'text', parameterName: key, text: val };
        })
      });
    }

    setSendingTemplate(true);
    try {
      const res = await fetch('/api/connections/kapso/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          to: activeContactId.replace('@kapso', ''),
          template_name: tpl.name,
          language_code: tpl.language || 'pt_BR',
          components,
          contact_name: activeContact?.name || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        alert(data.error || 'Erro ao enviar template via Kapso.');
      }
    } catch (err) {
      console.error('Error sending Kapso template:', err);
      alert('Erro de comunicação ao enviar template.');
    } finally {
      setSendingTemplate(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  const onEmojiClick = (emojiObject) => {
    setInputValue(prevInput => prevInput + emojiObject.native);
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0 || !activeContactId) return;
    
    for (const file of files) {
      const formData = new FormData();
      formData.append('workspace_id', workspaceId);
      formData.append('to', activeContactId);
      formData.append('text', '');
      formData.append('file', file);

      try {
        await fetch('/api/messages/send', {
          method: 'POST',
          body: formData
        });
      } catch (err) {
        console.error('Error sending file:', err);
      }
    }
    
    e.target.value = null; // reset input
  };

  const startRecording = async () => {
    if (!activeContactId) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], 'audio.webm', { type: 'audio/webm' });
        
        const formData = new FormData();
        formData.append('workspace_id', workspaceId);
        formData.append('to', activeContactId);
        formData.append('text', '');
        formData.append('file', file);

        try {
          await fetch('/api/messages/send', {
            method: 'POST',
            body: formData
          });
        } catch (err) {
          console.error('Error sending audio:', err);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      alert('Não foi possível acessar o microfone. Verifique as permissões.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
    }
  };

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/messages?workspace_id=${workspaceId}`);
        if (res.ok) {
          const data = await res.json();
          
          const isPlaceholder = (name) => !name || name === 'Me' || name === 'Você' || name.includes('@');
          const contactsMap = {};
          data.forEach(msg => {
            const contactId = msg.from;
            const validName = !isPlaceholder(msg.pushName) ? msg.pushName : null;

            if (!contactsMap[contactId]) {
              contactsMap[contactId] = {
                id: contactId,
                name: validName || contactId.split('@')[0],
                avatar: `/api/contacts/${contactId}/avatar?workspace_id=${workspaceId}`,
                fallbackAvatar: `https://api.dicebear.com/7.x/initials/svg?seed=${validName || contactId}`,
                msg: msg.text,
                time: new Date(msg.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                lastTimestamp: msg.timestamp || 0,
                messages: []
              };
            }
            contactsMap[contactId].msg = msg.text;
            contactsMap[contactId].time = new Date(msg.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            contactsMap[contactId].lastTimestamp = Math.max(contactsMap[contactId].lastTimestamp || 0, msg.timestamp || 0);
            if (!msg.fromMe) {
              contactsMap[contactId].lastInboundTimestamp = Math.max(contactsMap[contactId].lastInboundTimestamp || 0, msg.timestamp || 0);
            }

            if (validName && isPlaceholder(contactsMap[contactId].name)) {
              contactsMap[contactId].name = validName;
              contactsMap[contactId].fallbackAvatar = `https://api.dicebear.com/7.x/initials/svg?seed=${validName}`;
            }
            
            contactsMap[contactId].messages.push({
              id: msg.id,
              from: msg.fromMe ? 'me' : 'them',
              text: msg.text,
              type: msg.type || 'text',
              fileUrl: msg.fileUrl
            });
          });

          // Ordena contatos pelo timestamp mais recente no topo
          const sortedContacts = Object.values(contactsMap).sort((a, b) => (b.lastTimestamp || 0) - (a.lastTimestamp || 0));
          setWaContacts(sortedContacts);
        }
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      }
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [workspaceId]);

  const activeContact = waContacts.find(c => c.id === activeContactId) || (
    activeContactId && activeContactId.endsWith('@kapso')
      ? {
          id: activeContactId,
          name: activeContactId.split('@')[0],
          avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${activeContactId.split('@')[0]}`,
          fallbackAvatar: `https://api.dicebear.com/7.x/initials/svg?seed=${activeContactId.split('@')[0]}`,
          messages: []
        }
      : null
  );
  const displayMessages = activeContact 
    ? [...activeContact.messages, ...localMessages.filter(m => m.contactId === activeContactId)]
    : [];

  const deleteChat = async () => {
    if (!activeContactId) return;
    if (window.confirm('Tem certeza que deseja apagar esta conversa do histórico?')) {
      try {
        await fetch(`/api/messages/${activeContactId}?workspace_id=${workspaceId}`, {
          method: 'DELETE',
        });
        
        setActiveContactId(null);
        // let the polling mechanism refresh the list
      } catch (err) {
        console.error('Failed to delete chat:', err);
      }
    }
  };

  return (
    <div className="chat-container">
      {/* Sidebar de Contatos (Dark Theme) */}
      <aside className="chat-sidebar">
        <div className="chat-sidebar-header">
          <div className="chat-sidebar-header-left">
            <button><Menu size={20} /></button>
            <button><Search size={20} /></button>
          </div>
          <button><MoreVertical size={20} /></button>
        </div>
        
        <div className="chat-tabs" style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <button 
            className={`chat-tab-btn ${activePlatform === 'whatsapp' ? 'active' : ''}`}
            onClick={() => { setActivePlatform('whatsapp'); setActiveContactId(null); }}
            style={{ 
              flex: 1, 
              padding: '12px 6px', 
              background: 'transparent', 
              border: 'none', 
              color: activePlatform === 'whatsapp' ? '#F59E0B' : '#A1A1AA', 
              borderBottom: activePlatform === 'whatsapp' ? '2px solid #F59E0B' : '2px solid transparent', 
              fontWeight: 600, 
              fontSize: '0.84rem',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            WhatsApp
          </button>
          <button 
            className={`chat-tab-btn ${activePlatform === 'kapso' ? 'active' : ''}`}
            onClick={() => { setActivePlatform('kapso'); setActiveContactId(null); }}
            style={{ 
              flex: 1, 
              padding: '12px 6px', 
              background: 'transparent', 
              border: 'none', 
              color: activePlatform === 'kapso' ? '#10B981' : '#A1A1AA', 
              borderBottom: activePlatform === 'kapso' ? '2px solid #10B981' : '2px solid transparent', 
              fontWeight: 600, 
              fontSize: '0.84rem',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            title="WhatsApp Oficial conectado à conta Kapso"
          >
            Negócios
          </button>
          <button 
            className={`chat-tab-btn ${activePlatform === 'telegram' ? 'active' : ''}`}
            onClick={() => { setActivePlatform('telegram'); setActiveContactId(null); }}
            style={{ 
              flex: 1, 
              padding: '12px 6px', 
              background: 'transparent', 
              border: 'none', 
              color: activePlatform === 'telegram' ? '#0284C7' : '#A1A1AA', 
              borderBottom: activePlatform === 'telegram' ? '2px solid #0284C7' : '2px solid transparent', 
              fontWeight: 600, 
              fontSize: '0.84rem',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Telegram
          </button>
        </div>
        
        <div className="chat-filters">
          <button className="chat-filter-btn">
            Today <ChevronDown size={14} />
          </button>
          <button className="chat-filter-btn">
            Date <ChevronDown size={14} />
          </button>
        </div>

        {/* Card de Status na Sidebar */}
        <div 
          className="chat-sidebar-auto-respond-card"
          style={{
            margin: '0 16px 12px 16px',
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: autoRespondAll ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.04)',
            border: `1px solid ${autoRespondAll ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255, 255, 255, 0.08)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
            <span style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              backgroundColor: autoRespondAll ? '#10B981' : '#71717A',
              boxShadow: autoRespondAll ? '0 0 8px #10B981' : 'none',
              flexShrink: 0 
            }} />
            <span style={{ 
              color: autoRespondAll ? '#A7F3D0' : '#A1A1AA', 
              fontWeight: 500,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}>
              {autoRespondAll 
                ? (autoRespondType === 'automation' ? '⚡ Automação em todos' : '🤖 IA em todos os chats')
                : 'Resposta em todos: Desativada'}
            </span>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', flexShrink: 0 }} title="Ativar/desativar resposta automática em todos os chats">
            <input 
              type="checkbox" 
              checked={autoRespondAll} 
              onChange={(e) => handleToggleAutoRespondAll(e.target.checked)}
              style={{ cursor: 'pointer', width: '15px', height: '15px', accentColor: '#10B981' }}
            />
          </label>
        </div>

        {activePlatform === 'kapso' && (
          <div style={{
            margin: '0 16px 12px 16px',
            padding: '10px 12px',
            borderRadius: '10px',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.28)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '0.78rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#A7F3D0' }}>
              <strong>🟢 Kapso Oficial</strong>
              <span>
                {kapsoInfo?.has_api_key
                  ? (kapsoInfo.display_phone_number || 'Conectado')
                  : 'Configurar em Conexões'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                value={newKapsoPhone}
                onChange={(e) => setNewKapsoPhone(e.target.value)}
                placeholder="Iniciar chat (ex: 5561999999999)"
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255,255,255,0.15)',
                  background: 'rgba(0,0,0,0.25)',
                  color: '#fff',
                  fontSize: '0.76rem'
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const digits = newKapsoPhone.replace(/\D/g, '');
                  if (!digits) return;
                  setActiveContactId(`${digits}@kapso`);
                  setNewKapsoPhone('');
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#10B981',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  cursor: 'pointer'
                }}
              >
                Abrir
              </button>
            </div>
          </div>
        )}

        <div className="chat-list">
          {(() => {
            const filteredContacts = waContacts.filter(c => {
              if (activePlatform === 'telegram') return c.id.endsWith('@telegram');
              if (activePlatform === 'kapso') return c.id.endsWith('@kapso');
              return !c.id.endsWith('@telegram') && !c.id.endsWith('@kapso');
            });
            
            if (filteredContacts.length === 0) {
              return (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: '#A1A1AA', fontSize: '0.9rem' }}>
                  {activePlatform === 'telegram' ? (
                    <>
                      <p>O Telegram está conectado, mas ainda não há mensagens recentes aqui.</p>
                      <p style={{ marginTop: '8px', fontSize: '0.8rem' }}>As conversas aparecerão assim que novos contatos enviarem mensagens pelo bot.</p>
                    </>
                  ) : activePlatform === 'kapso' ? (
                    <>
                      <p>Nenhuma conversa em <strong>Negócios (Kapso)</strong> ainda.</p>
                      <p style={{ marginTop: '8px', fontSize: '0.8rem' }}>Digite um número acima para iniciar uma conversa oficial ou aguarde mensagens pelo webhook da Kapso.</p>
                    </>
                  ) : (
                    <p>Nenhuma conversa no WhatsApp ainda.</p>
                  )}
                </div>
              );
            }

            return filteredContacts.map(contact => (
              <div 
                key={contact.id} 
                className={`chat-item ${contact.id === activeContactId ? 'active' : ''}`}
                onClick={() => setActiveContactId(contact.id)}
              >
                <div className="chat-avatar">
                  <img src={contact.avatar} onError={(e) => { e.target.onerror = null; e.target.src = contact.fallbackAvatar; }} alt={contact.name} />
                </div>
                <div className="chat-item-content">
                  <div className="chat-item-name" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{contact.name}</span>
                    {(autoRespondAll || (chatAgents[contact.id] && chatAgents[contact.id] !== 'none')) && (
                      <span 
                        title={chatAgents[contact.id] && chatAgents[contact.id] !== 'none' ? 'Agente dedicado neste chat' : (autoRespondType === 'automation' ? 'Automação Global Ativa' : 'IA Global Ativa')}
                        style={{
                          fontSize: '0.65rem',
                          padding: '2px 5px',
                          borderRadius: '4px',
                          backgroundColor: autoRespondAll ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                          color: autoRespondAll ? '#34D399' : '#FBBF24',
                          fontWeight: 600,
                          marginLeft: '6px',
                          flexShrink: 0
                        }}
                      >
                        {autoRespondType === 'automation' ? '⚡ AUTO' : '🤖 IA'}
                      </span>
                    )}
                  </div>
                  <div className="chat-item-msg">{contact.msg}</div>
                </div>
                <div className="chat-item-right">
                  <Star size={14} className={contact.star ? "star-icon" : ""} fill={contact.star ? "currentColor" : "none"} color={contact.star ? "var(--danger)" : "rgba(255,255,255,0.3)"} />
                  <span className="chat-item-time">{contact.time}</span>
                </div>
              </div>
            ));
          })()}
        </div>
      </aside>

      {/* Área Principal do Chat */}
      <main className="chat-main">
        <header className="chat-main-header">
          <div className="chat-main-user">
            <div className="chat-main-avatar" style={{ backgroundColor: '#E4E4E7', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {activeContact ? (
                <img src={activeContact.avatar} onError={(e) => { e.target.onerror = null; e.target.src = activeContact.fallbackAvatar; }} alt={activeContact.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <User size={24} color="#71717A" />
              )}
            </div>
            <span className="chat-main-name" style={{ color: activeContact ? 'var(--text)' : '#71717A' }}>
              {activeContact ? activeContact.name : 'Nenhum chat selecionado'}
            </span>
          </div>
          <div className="chat-main-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Caixa de seleção Global: Responder todos os chats com IA ou Automação */}
            <div 
              className="global-auto-respond-container"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: autoRespondAll ? '#ECFDF5' : '#F4F4F5',
                border: `1px solid ${autoRespondAll ? '#10B981' : 'var(--border)'}`,
                padding: '5px 10px',
                borderRadius: '8px',
                transition: 'all 0.2s ease'
              }}
            >
              <label 
                htmlFor="auto-respond-all-checkbox"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: autoRespondAll ? '#065F46' : '#52525B',
                  userSelect: 'none'
                }}
                title="Marque a caixa de seleção para responder todos os chats automaticamente com IA ou Automação"
              >
                <input 
                  id="auto-respond-all-checkbox"
                  type="checkbox"
                  checked={autoRespondAll}
                  onChange={(e) => handleToggleAutoRespondAll(e.target.checked)}
                  style={{
                    cursor: 'pointer',
                    width: '16px',
                    height: '16px',
                    accentColor: '#10B981'
                  }}
                />
                <span title="Resposta automática para todos os chats">Todos:</span>
              </label>

              <select 
                id="auto-respond-target-select"
                value={
                  !autoRespondAll || autoRespondTarget === 'none' 
                    ? 'none' 
                    : (autoRespondType === 'automation' ? `auto_${autoRespondTarget.replace('auto_', '')}` : `agent_${autoRespondTarget}`)
                }
                onChange={(e) => handleTargetSelectChange(e.target.value)}
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: `1px solid ${autoRespondAll ? '#10B981' : 'var(--border)'}`,
                  backgroundColor: '#FFFFFF',
                  color: autoRespondAll ? '#065F46' : 'var(--text)',
                  fontSize: '0.82rem',
                  fontWeight: autoRespondAll ? 600 : 400,
                  outline: 'none',
                  cursor: 'pointer',
                  maxWidth: '145px',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap'
                }}
                title="Selecione se o Agente de IA ou Automação vai responder todos os chats ou não"
              >
                <option value="none">⚪ Manual (Sem IA)</option>
                <optgroup label="🤖 Agentes de IA">
                  {agentsList.filter(a => a.id !== 'none').map(agent => (
                    <option key={`agent_${agent.id}`} value={`agent_${agent.id}`}>
                      🤖 {agent.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="⚡ Automações">
                  {automationsList.map(auto => (
                    <option key={`auto_${auto.id}`} value={`auto_${auto.id}`}>
                      ⚡ {auto.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Atribuição específica do chat ativo */}
            {activeContactId && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.75rem', color: '#71717A', fontWeight: 500, whiteSpace: 'nowrap' }}>Chat:</span>
                <select 
                  value={chatAgents[activeContactId] || (autoRespondAll ? 'global' : 'none')}
                  onChange={(e) => handleAgentChange(activeContactId, e.target.value)}
                  style={{
                    padding: '6px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                    fontSize: '0.82rem',
                    outline: 'none',
                    cursor: 'pointer',
                    maxWidth: '145px',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap'
                  }}
                  title="Configurar agente específico para esta conversa"
                >
                  {autoRespondAll && (
                    <option value="global">
                      🌐 Padrão Global ({autoRespondType === 'automation' ? 'Automação' : 'IA'})
                    </option>
                  )}
                  <option value="none">Manual (Sem Agente)</option>
                  <optgroup label="Agentes de IA">
                    {agentsList.filter(a => a.id !== 'none').map(agent => (
                      <option key={agent.id} value={agent.id}>
                        {agent.icon && !agent.icon.startsWith('/') && !agent.icon.startsWith('http') ? agent.icon + ' ' : '🤖 '}{agent.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Automações">
                    {automationsList.map(auto => (
                      <option key={`auto_${auto.id}`} value={`auto_${auto.id}`}>
                        ⚡ {auto.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}
            {activeContactId && (
              <button 
                onClick={deleteChat}
                style={{
                  background: 'transparent', 
                  border: 'none', 
                  color: '#ef4444', 
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Deletar Conversa"
              >
                <Trash size={20} />
              </button>
            )}
            <button><MoreVertical size={20} /></button>
          </div>
        </header>

        <div className="chat-messages" ref={chatMessagesRef} onScroll={handleScroll} style={{ position: 'relative' }}>
          {displayMessages.map((msg) => {
            if (!msg.text && !msg.fileUrl && msg.type !== 'audio') return null;

            return (
              <div key={msg.id} className={`message-row ${msg.from}`}>
                <div className="message-bubble" style={{ whiteSpace: 'pre-wrap' }}>
                  {msg.type === 'image' && msg.fileUrl && (
                    <>
                      <img 
                        src={msg.fileUrl} 
                        alt={msg.text || 'Imagem'} 
                        style={{maxWidth: '220px', borderRadius: '4px', display: 'block'}} 
                        onError={(e) => {
                          e.target.style.display = 'none';
                          if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex';
                        }}
                      />
                      <div style={{ display: 'none', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                        <ImageIcon size={16} />
                        <span>{msg.text || 'Imagem'}</span>
                      </div>
                    </>
                  )}
                  {msg.type === 'audio' && (
                    msg.fileUrl ? (
                      <audio controls src={msg.fileUrl} style={{maxWidth: '250px', display: 'block', height: '40px'}} />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                        <Mic size={16} />
                        <span>{msg.text || 'Mensagem de áudio'}</span>
                      </div>
                    )
                  )}
                  {msg.type === 'video' && msg.fileUrl && (
                    <video controls src={msg.fileUrl} style={{maxWidth: '250px', borderRadius: '4px', display: 'block'}} />
                  )}
                  {msg.type === 'file' && (
                    <div style={{display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(0,0,0,0.05)', padding: '10px 14px', borderRadius: '6px', border: '1px solid rgba(0,0,0,0.1)'}}>
                      <Attachment size={20} />
                      <span style={{fontWeight: 500, fontSize: '0.85rem', wordBreak: 'break-all'}}>{msg.text || 'Arquivo'}</span>
                    </div>
                  )}
                  {(!msg.type || msg.type === 'text' || msg.type === 'template') && msg.text}
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
          
          {showScrollButton && (
            <button 
              onClick={() => scrollToBottom('smooth')}
              style={{
                position: 'absolute',
                bottom: '20px',
                right: '24px',
                backgroundColor: 'var(--primary)',
                color: '#000000',
                border: 'none',
                borderRadius: '50%',
                width: '40px',
                height: '40px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                zIndex: 20
              }}
              title="Novas mensagens abaixo"
            >
              <ChevronDownIcon size={24} />
            </button>
          )}
        </div>

        {activeContactId && activeContactId.endsWith('@kapso') && (() => {
          const nowSec = Math.floor(Date.now() / 1000);
          const lastIn = activeContact?.lastInboundTimestamp || 0;
          const is24hOpen = lastIn > 0 && (nowSec - lastIn) < 24 * 60 * 60;
          return (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '8px 16px',
            backgroundColor: is24hOpen ? '#ECFDF5' : '#FFFBEB',
            borderTop: `1px solid ${is24hOpen ? '#A7F3D0' : '#FDE68A'}`,
            fontSize: '0.8rem'
          }}>
            <span style={{
              fontWeight: 700,
              color: is24hOpen ? '#065F46' : '#92400E',
              padding: '2px 8px',
              borderRadius: '999px',
              background: is24hOpen ? '#D1FAE5' : '#FEF3C7',
              fontSize: '0.75rem'
            }}>
              {is24hOpen ? '🟢 Janela 24h aberta (texto livre)' : '🟡 Janela 24h fechada (envie um Template)'}
            </span>
            <span style={{ fontWeight: 700, color: '#065F46' }}>📩 Template Meta:</span>
            <select
              value={selectedKapsoTemplate}
              onChange={(e) => setSelectedKapsoTemplate(e.target.value)}
              style={{
                padding: '5px 8px',
                borderRadius: '6px',
                border: '1px solid #6EE7B7',
                background: '#fff',
                color: '#064E3B',
                fontSize: '0.8rem'
              }}
            >
              {kapsoTemplates.length === 0 ? (
                <option value="">Nenhum template encontrado</option>
              ) : (
                kapsoTemplates.map(t => (
                  <option key={t.id || t.name} value={t.name}>
                    {t.name} ({t.language || 'pt_BR'}) — {t.status === 'APPROVED' ? '✅ Aprovado' : `⏳ ${t.status}`}
                  </option>
                ))
              )}
            </select>
            {(() => {
              const tpl = kapsoTemplates.find(t => t.name === selectedKapsoTemplate);
              const bodyComp = (tpl?.components || []).find(c => String(c.type || '').toUpperCase() === 'BODY');
              if (bodyComp?.text && /\{\{([a-zA-Z0-9_]+)\}\}/.test(bodyComp.text)) {
                return (
                  <input
                    type="text"
                    value={kapsoParamValue}
                    onChange={(e) => setKapsoParamValue(e.target.value)}
                    placeholder={`Nome (padrão: ${activeContact?.name || 'Cliente'})`}
                    style={{
                      padding: '5px 8px',
                      borderRadius: '6px',
                      border: '1px solid #6EE7B7',
                      background: '#fff',
                      fontSize: '0.8rem',
                      width: '170px'
                    }}
                  />
                );
              }
              return null;
            })()}
            <button
              type="button"
              onClick={handleSendKapsoTemplate}
              disabled={sendingTemplate || !selectedKapsoTemplate}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: 'none',
                background: '#059669',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              {sendingTemplate ? 'Enviando...' : 'Enviar Template'}
            </button>
            <button
              type="button"
              onClick={() => {
                fetch(`/api/connections/kapso/templates?workspace_id=${workspaceId}`)
                  .then(r => r.json())
                  .then(d => {
                    if (d?.success && Array.isArray(d.templates)) {
                      setKapsoTemplates(d.templates);
                      const first = d.templates.find(t => t.status === 'APPROVED') || d.templates[0];
                      if (first && !selectedKapsoTemplate) setSelectedKapsoTemplate(first.name);
                    }
                  })
                  .catch(() => {});
              }}
              style={{
                padding: '5px 8px',
                borderRadius: '6px',
                border: '1px solid #6EE7B7',
                background: '#fff',
                color: '#065F46',
                fontSize: '0.78rem',
                cursor: 'pointer'
              }}
              title="Atualizar status de aprovação dos templates na Meta"
            >
              ↻ Atualizar
            </button>
          </div>
          );
        })()}

        <div className="chat-input-container">
          {isRecording ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', color: 'var(--danger)', fontWeight: 'bold' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: 'var(--danger)', marginRight: 10, animation: 'pulse 1s infinite' }}></div>
              Gravando Áudio...
            </div>
          ) : (
            <input 
              type="text" 
              placeholder="Write Message" 
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          )}
          
          <input type="file" ref={fileInputRef} style={{ display: 'none' }} multiple onChange={handleFileUpload} />
          <input type="file" ref={mediaInputRef} style={{ display: 'none' }} accept="image/*,video/*" multiple onChange={handleFileUpload} />
          
          <div className="chat-input-actions" style={{ position: 'relative' }}>
            <button onClick={() => setShowEmojiPicker(!showEmojiPicker)}><Smile size={20} /></button>
            
            {showEmojiPicker && (
              <div style={{ position: 'absolute', bottom: '60px', right: '0', zIndex: 50 }}>
                <Picker data={data} onEmojiSelect={onEmojiClick} theme="light" />
              </div>
            )}
            
            <button onClick={() => fileInputRef.current?.click()}><Attachment size={20} /></button>
            <button onClick={() => mediaInputRef.current?.click()}><ImageIcon size={20} /></button>
            
            {inputValue.trim() ? (
              <button className="send-btn" onClick={handleSend}><Send size={20} fill="currentColor" /></button>
            ) : isRecording ? (
              <button className="send-btn" onClick={stopRecording} style={{backgroundColor: 'var(--danger)'}}><Square size={20} fill="currentColor" /></button>
            ) : (
              <button className="send-btn" onClick={startRecording}><Mic size={20} /></button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

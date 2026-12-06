// File: backend/kapso.js
const db = require('./database');

const DEFAULT_KAPSO_API_KEY = process.env.KAPSO_API_KEY || '';
const DEFAULT_KAPSO_PHONE_NUMBER_ID = process.env.KAPSO_PHONE_NUMBER_ID || '';

async function ensureKapsoTable() {
  const database = await db.getDB();
  await database.exec(`
    CREATE TABLE IF NOT EXISTS kapso_configs (
      workspace_id INTEGER PRIMARY KEY,
      api_key TEXT NOT NULL,
      phone_number_id TEXT NOT NULL,
      display_phone_number TEXT,
      enabled INTEGER DEFAULT 1,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getKapsoConfig(workspaceId = 1) {
  await ensureKapsoTable();
  const database = await db.getDB();
  let row = await database.get('SELECT * FROM kapso_configs WHERE workspace_id = ?', [workspaceId]);
  if (!row) {
    // Seed isolado (inicia desativado até o usuário habilitar ou preencher credenciais)
    await database.run(
      `INSERT OR IGNORE INTO kapso_configs (workspace_id, api_key, phone_number_id, display_phone_number, enabled)
       VALUES (?, ?, ?, ?, ?)`,
      [
        workspaceId,
        DEFAULT_KAPSO_API_KEY,
        DEFAULT_KAPSO_PHONE_NUMBER_ID,
        null,
        (DEFAULT_KAPSO_API_KEY && DEFAULT_KAPSO_PHONE_NUMBER_ID) ? 1 : 0
      ]
    );
    row = await database.get('SELECT * FROM kapso_configs WHERE workspace_id = ?', [workspaceId]);
  }
  return row;
}

async function saveKapsoConfig(workspaceId, { api_key, phone_number_id, display_phone_number, enabled }) {
  await ensureKapsoTable();
  const database = await db.getDB();
  await database.run(
    `INSERT INTO kapso_configs (workspace_id, api_key, phone_number_id, display_phone_number, enabled, updated_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(workspace_id) DO UPDATE SET
       api_key = excluded.api_key,
       phone_number_id = excluded.phone_number_id,
       display_phone_number = COALESCE(excluded.display_phone_number, kapso_configs.display_phone_number),
       enabled = excluded.enabled,
       updated_at = CURRENT_TIMESTAMP`,
    [
      workspaceId,
      api_key || DEFAULT_KAPSO_API_KEY,
      phone_number_id || DEFAULT_KAPSO_PHONE_NUMBER_ID,
      display_phone_number || null,
      enabled ? 1 : 0
    ]
  );
  return getKapsoConfig(workspaceId);
}

async function getPhoneNumbers(apiKey = DEFAULT_KAPSO_API_KEY) {
  const res = await fetch('https://api.kapso.ai/platform/v1/whatsapp/phone_numbers', {
    method: 'GET',
    headers: {
      'X-API-Key': apiKey
    }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || data.message || `Kapso API error (${res.status})`);
  }
  return data.data || [];
}

async function sendTextMessage(phoneNumberId, to, text, apiKey = DEFAULT_KAPSO_API_KEY) {
  // Normaliza número (apenas dígitos, sem @s.whatsapp.net)
  const cleanTo = String(to || '').split('@')[0].replace(/\D/g, '');
  if (!cleanTo) {
    throw new Error('Número de destino inválido para envio via Kapso');
  }

  const res = await fetch(`https://api.kapso.ai/meta/whatsapp/v24.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanTo,
      type: 'text',
      text: {
        body: String(text || '')
      }
    })
  });

  const data = await res.json();
  if (!res.ok) {
    const errMsg = data?.error?.message || data?.message || `Erro Kapso (${res.status})`;
    throw new Error(errMsg);
  }
  return data;
}

async function sendTemplateMessage(phoneNumberId, to, templateName, languageCode = 'pt_BR', components = [], apiKey = DEFAULT_KAPSO_API_KEY) {
  const cleanTo = String(to || '').split('@')[0].replace(/\D/g, '');
  if (!cleanTo) {
    throw new Error('Número de destino inválido para envio de template via Kapso');
  }

  const res = await fetch(`https://api.kapso.ai/meta/whatsapp/v24.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(components && components.length > 0 ? { components } : {})
      }
    })
  });

  const data = await res.json();
  if (!res.ok) {
    const errMsg = data?.error?.message || data?.message || `Erro Kapso Template (${res.status})`;
    throw new Error(errMsg);
  }
  return data;
}

async function getStatus(workspaceId = 1) {
  const cfg = await getKapsoConfig(workspaceId);
  const isConnected = Boolean(cfg && cfg.enabled && cfg.api_key && cfg.phone_number_id);
  return {
    connected: isConnected,
    status: isConnected ? 'connected' : 'disconnected',
    enabled: Boolean(cfg?.enabled),
    phone_number_id: cfg?.phone_number_id || '',
    display_phone_number: cfg?.display_phone_number || ''
  };
}

async function sendMessage(workspaceId, to, text, options = {}) {
  // Valida cota de mensagens antes do envio (totalmente independente do Baileys)
  const { checkMessageQuota } = require('./quota_service');
  await checkMessageQuota(workspaceId);

  const cfg = await getKapsoConfig(workspaceId);
  if (!cfg || !cfg.enabled || !cfg.api_key || !cfg.phone_number_id) {
    throw new Error('Kapso (WhatsApp Oficial) não está ativo ou configurado. Configure na aba Conexões.');
  }

  let result;
  if (options.templateName) {
    result = await sendTemplateMessage(
      cfg.phone_number_id,
      to,
      options.templateName,
      options.languageCode || 'pt_BR',
      options.components || [],
      cfg.api_key
    );
  } else {
    result = await sendTextMessage(cfg.phone_number_id, to, text, cfg.api_key);
  }

  const msgId = result?.messages?.[0]?.id || `kapso_${Date.now()}`;
  return {
    success: true,
    provider: 'kapso',
    messageId: msgId,
    key: { id: msgId },
    usedPhone: cfg.display_phone_number || cfg.phone_number_id,
    raw: result
  };
}

module.exports = {
  DEFAULT_KAPSO_API_KEY,
  DEFAULT_KAPSO_PHONE_NUMBER_ID,
  ensureKapsoTable,
  getKapsoConfig,
  saveKapsoConfig,
  getStatus,
  getPhoneNumbers,
  sendTextMessage,
  sendTemplateMessage,
  sendMessage
};

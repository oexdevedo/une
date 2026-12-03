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
    // Seed default Kapso config for workspace
    await database.run(
      `INSERT OR IGNORE INTO kapso_configs (workspace_id, api_key, phone_number_id, display_phone_number, enabled)
       VALUES (?, ?, ?, ?, 1)`,
      [workspaceId, DEFAULT_KAPSO_API_KEY, DEFAULT_KAPSO_PHONE_NUMBER_ID, '+56920403095']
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

module.exports = {
  DEFAULT_KAPSO_API_KEY,
  DEFAULT_KAPSO_PHONE_NUMBER_ID,
  ensureKapsoTable,
  getKapsoConfig,
  saveKapsoConfig,
  getPhoneNumbers,
  sendTextMessage,
  sendTemplateMessage
};

// File: backend/kapso.js
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { WhatsAppClient } = require('@kapso/whatsapp-cloud-api');
const db = require('./db');

const ENV_FILE_PATH = path.join(__dirname, '.env');

function persistKapsoEnv(updates = {}) {
  try {
    let content = fs.existsSync(ENV_FILE_PATH) ? fs.readFileSync(ENV_FILE_PATH, 'utf8') : '';
    const lines = content.split(/\r?\n/);

    for (const [key, rawVal] of Object.entries(updates)) {
      if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') continue;
      const val = String(rawVal).replace(/[\r\n]/g, '').trim();
      process.env[key] = val;

      const idx = lines.findIndex(line => line.startsWith(`${key}=`));
      if (idx >= 0) {
        lines[idx] = `${key}=${val}`;
      } else {
        lines.push(`${key}=${val}`);
      }
    }

    const nextContent = lines.join('\n').replace(/\n{3,}/g, '\n\n');
    fs.writeFileSync(ENV_FILE_PATH, nextContent.endsWith('\n') ? nextContent : `${nextContent}\n`, { mode: 0o600 });
  } catch (err) {
    console.warn('[Kapso] Não foi possível sincronizar variáveis em backend/.env:', err.message);
  }
}

const KAPSO_API_BASE_URL = (process.env.KAPSO_API_BASE_URL || 'https://api.kapso.ai').replace(/\/+$/, '');
const META_GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v24.0';
const getEnvApiKey = () => (process.env.KAPSO_API_KEY || '').trim();
const DEFAULT_KAPSO_PROJECT_ID = process.env.KAPSO_PROJECT_ID || 'c304d414-7020-434d-8428-31e146ef797d';
const DEFAULT_KAPSO_CONFIG_ID = process.env.KAPSO_CONFIG_ID || 'd472b5c1-af21-44c3-8927-55e03005cdfd';
const SANDBOX_WABA_ID = '2102230076919824';
const PRODUCTION_WABA_ID = '1150884580867044';
const DEFAULT_KAPSO_PHONE_NUMBER_ID = (process.env.KAPSO_PHONE_NUMBER_ID && process.env.KAPSO_PHONE_NUMBER_ID !== '597907523413541')
  ? process.env.KAPSO_PHONE_NUMBER_ID
  : '1433497993188296';
const DEFAULT_KAPSO_WABA_ID = (process.env.KAPSO_WABA_ID && process.env.KAPSO_WABA_ID !== SANDBOX_WABA_ID)
  ? process.env.KAPSO_WABA_ID
  : PRODUCTION_WABA_ID;
const DEFAULT_KAPSO_DISPLAY_PHONE = process.env.KAPSO_DISPLAY_PHONE || '+1 202-908-1770';

// Cache de idempotência para evitar processamento duplicado em retries de webhook
const processedIdempotencyKeys = new Map();
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

function rememberIdempotencyKey(key) {
  if (!key) return false;
  const now = Date.now();
  for (const [k, ts] of processedIdempotencyKeys.entries()) {
    if (now - ts > IDEMPOTENCY_TTL_MS) processedIdempotencyKeys.delete(k);
  }
  if (processedIdempotencyKeys.has(key)) return true;
  processedIdempotencyKeys.set(key, now);
  return false;
}

function createClient(apiKey = getEnvApiKey()) {
  const resolvedKey = (apiKey || getEnvApiKey()).trim();
  if (!resolvedKey) {
    throw new Error('KAPSO_API_KEY não configurada. Adicione uma chave da Kapso em Conexões ou no backend/.env.');
  }
  return new WhatsAppClient({
    baseUrl: `${KAPSO_API_BASE_URL}/meta/whatsapp`,
    kapsoApiKey: resolvedKey
  });
}

async function ensureKapsoTable() {
  const database = await db.getDB();
  await database.exec(`
    CREATE TABLE IF NOT EXISTS kapso_configs (
      workspace_id INTEGER PRIMARY KEY,
      api_key TEXT NOT NULL DEFAULT '',
      phone_number_id TEXT NOT NULL DEFAULT '',
      business_account_id TEXT DEFAULT '',
      config_id TEXT DEFAULT '',
      display_phone_number TEXT,
      webhook_secret TEXT DEFAULT '',
      enabled INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migração segura de colunas novas em bancos existentes
  const cols = await database.all('PRAGMA table_info(kapso_configs)');
  const colNames = new Set(cols.map(c => c.name));
  if (!colNames.has('business_account_id')) {
    await database.exec("ALTER TABLE kapso_configs ADD COLUMN business_account_id TEXT DEFAULT ''");
  }
  if (!colNames.has('config_id')) {
    await database.exec("ALTER TABLE kapso_configs ADD COLUMN config_id TEXT DEFAULT ''");
  }
  if (!colNames.has('webhook_secret')) {
    await database.exec("ALTER TABLE kapso_configs ADD COLUMN webhook_secret TEXT DEFAULT ''");
  }
}

async function getKapsoConfig(workspaceId = 1) {
  await ensureKapsoTable();
  const database = await db.getDB();
  const envKey = getEnvApiKey();
  let row = await database.get('SELECT * FROM kapso_configs WHERE workspace_id = ?', [workspaceId]);
  if (!row) {
    await database.run(
      `INSERT OR IGNORE INTO kapso_configs (
         workspace_id, api_key, phone_number_id, business_account_id, config_id, display_phone_number, enabled
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        workspaceId,
        envKey,
        DEFAULT_KAPSO_PHONE_NUMBER_ID,
        DEFAULT_KAPSO_WABA_ID,
        DEFAULT_KAPSO_CONFIG_ID,
        DEFAULT_KAPSO_DISPLAY_PHONE,
        (envKey && DEFAULT_KAPSO_PHONE_NUMBER_ID) ? 1 : 0
      ]
    );
    row = await database.get('SELECT * FROM kapso_configs WHERE workspace_id = ?', [workspaceId]);
  } else {
    // Atualiza metadados de produção se ainda estiver apontando para o número/WABA Sandbox antigo ou vazio
    const needsProdMigration =
      !row.phone_number_id ||
      row.phone_number_id === '597907523413541' ||
      !row.business_account_id ||
      (row.phone_number_id === DEFAULT_KAPSO_PHONE_NUMBER_ID && row.business_account_id === '2102230076919824');
    if (needsProdMigration) {
      const nextPhoneId = (!row.phone_number_id || row.phone_number_id === '597907523413541')
        ? DEFAULT_KAPSO_PHONE_NUMBER_ID
        : row.phone_number_id;
      const nextWabaId = (!row.business_account_id || row.business_account_id === '2102230076919824')
        ? DEFAULT_KAPSO_WABA_ID
        : row.business_account_id;
      const nextDisplay = (!row.display_phone_number || row.display_phone_number === '+56920403095')
        ? DEFAULT_KAPSO_DISPLAY_PHONE
        : row.display_phone_number;
      await database.run(
        `UPDATE kapso_configs
         SET phone_number_id = ?,
             business_account_id = ?,
             config_id = COALESCE(NULLIF(config_id, ''), ?),
             display_phone_number = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE workspace_id = ?`,
        [nextPhoneId, nextWabaId, DEFAULT_KAPSO_CONFIG_ID, nextDisplay, workspaceId]
      );
      persistKapsoEnv({
        KAPSO_PHONE_NUMBER_ID: nextPhoneId,
        KAPSO_WABA_ID: nextWabaId,
        KAPSO_DISPLAY_PHONE: nextDisplay
      });
      row = await database.get('SELECT * FROM kapso_configs WHERE workspace_id = ?', [workspaceId]);
    }
  }

  // Sincronização bidirecional entre banco e variáveis de ambiente (.env)
  if (row && !row.api_key && envKey) {
    row.api_key = envKey;
    row.enabled = 1;
    await database.run(
      'UPDATE kapso_configs SET api_key = ?, enabled = 1, updated_at = CURRENT_TIMESTAMP WHERE workspace_id = ?',
      [envKey, workspaceId]
    );
  } else if (row && row.api_key && !envKey) {
    persistKapsoEnv({
      KAPSO_API_KEY: row.api_key,
      KAPSO_PHONE_NUMBER_ID: row.phone_number_id,
      KAPSO_WABA_ID: row.business_account_id,
      KAPSO_DISPLAY_PHONE: row.display_phone_number
    });
  }
  return row;
}

async function saveKapsoConfig(workspaceId, {
  api_key,
  phone_number_id,
  business_account_id,
  config_id,
  display_phone_number,
  webhook_secret,
  enabled
}) {
  await ensureKapsoTable();
  const database = await db.getDB();
  const resolvedApiKey = api_key !== undefined ? String(api_key).trim() : getEnvApiKey();
  const resolvedPhoneId = phone_number_id || DEFAULT_KAPSO_PHONE_NUMBER_ID;
  const resolvedWabaId = business_account_id || DEFAULT_KAPSO_WABA_ID;
  const resolvedConfigId = config_id || DEFAULT_KAPSO_CONFIG_ID;
  const resolvedDisplay = display_phone_number || DEFAULT_KAPSO_DISPLAY_PHONE;
  // Se uma API key válida foi informada, garante que fique ativa (a menos que explicitamente desativada sem troca de chave)
  const resolvedEnabled = resolvedApiKey ? (enabled === false ? 0 : 1) : 0;

  await database.run(
    `INSERT INTO kapso_configs (
       workspace_id, api_key, phone_number_id, business_account_id, config_id, display_phone_number, webhook_secret, enabled, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(workspace_id) DO UPDATE SET
       api_key = excluded.api_key,
       phone_number_id = excluded.phone_number_id,
       business_account_id = COALESCE(NULLIF(excluded.business_account_id, ''), kapso_configs.business_account_id),
       config_id = COALESCE(NULLIF(excluded.config_id, ''), kapso_configs.config_id),
       display_phone_number = COALESCE(NULLIF(excluded.display_phone_number, ''), kapso_configs.display_phone_number),
       webhook_secret = COALESCE(NULLIF(excluded.webhook_secret, ''), kapso_configs.webhook_secret),
       enabled = excluded.enabled,
       updated_at = CURRENT_TIMESTAMP`,
    [
      workspaceId,
      resolvedApiKey,
      resolvedPhoneId,
      resolvedWabaId,
      resolvedConfigId,
      resolvedDisplay,
      webhook_secret || '',
      resolvedEnabled
    ]
  );

  // Persiste permanentemente nas variáveis de ambiente (process.env + backend/.env)
  persistKapsoEnv({
    KAPSO_API_KEY: resolvedApiKey,
    KAPSO_PHONE_NUMBER_ID: resolvedPhoneId,
    KAPSO_WABA_ID: resolvedWabaId,
    KAPSO_CONFIG_ID: resolvedConfigId,
    KAPSO_DISPLAY_PHONE: resolvedDisplay,
    ...(webhook_secret ? { KAPSO_WEBHOOK_SECRET: webhook_secret } : {})
  });

  return getKapsoConfig(workspaceId);
}

async function getPhoneNumbers(apiKey = getEnvApiKey()) {
  const resolvedKey = (apiKey || getEnvApiKey()).trim();
  if (!resolvedKey) {
    throw new Error('KAPSO_API_KEY não configurada.');
  }
  const res = await fetch(`${KAPSO_API_BASE_URL}/platform/v1/whatsapp/phone_numbers`, {
    method: 'GET',
    headers: { 'X-API-Key': resolvedKey }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.error || data?.message || `Kapso API error (${res.status})`);
  }
  return data.data || [];
}

function normalizeRecipient(to) {
  const clean = String(to || '').split('@')[0].replace(/\D/g, '');
  if (!clean) {
    throw new Error('Número de destino inválido para envio via Kapso');
  }
  return clean;
}

async function sendTextMessage(phoneNumberId, to, text, apiKey = getEnvApiKey()) {
  const client = createClient(apiKey);
  const cleanTo = normalizeRecipient(to);
  return client.messages.sendText({
    phoneNumberId: String(phoneNumberId),
    to: cleanTo,
    body: String(text || '')
  });
}

async function sendTemplateMessage(
  phoneNumberId,
  to,
  templateName,
  languageCode = 'pt_BR',
  components = [],
  apiKey = getEnvApiKey()
) {
  const client = createClient(apiKey);
  const cleanTo = normalizeRecipient(to);
  const normalizedComponents = Array.isArray(components)
    ? components.map(comp => ({
        ...comp,
        ...(Array.isArray(comp.parameters)
          ? {
              parameters: comp.parameters.map(p => {
                const { parameter_name, ...rest } = p;
                return parameter_name && !rest.parameterName
                  ? { ...rest, parameterName: parameter_name }
                  : p;
              })
            }
          : {})
      }))
    : [];

  return client.messages.sendTemplate({
    phoneNumberId: String(phoneNumberId),
    to: cleanTo,
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(normalizedComponents.length > 0 ? { components: normalizedComponents } : {})
    }
  });
}

async function sendInteractiveButtons(phoneNumberId, to, bodyText, buttons = [], apiKey = getEnvApiKey()) {
  const client = createClient(apiKey);
  const cleanTo = normalizeRecipient(to);
  return client.messages.sendInteractiveButtons({
    phoneNumberId: String(phoneNumberId),
    to: cleanTo,
    bodyText: String(bodyText || ''),
    buttons
  });
}

async function listTemplates(workspaceId = 1) {
  const cfg = await getKapsoConfig(workspaceId);
  if (!cfg?.api_key) throw new Error('KAPSO_API_KEY não configurada.');
  const wabaId = cfg.business_account_id || DEFAULT_KAPSO_WABA_ID;
  const res = await fetch(`${KAPSO_API_BASE_URL}/meta/whatsapp/${META_GRAPH_VERSION}/${wabaId}/message_templates?limit=50`, {
    method: 'GET',
    headers: { 'X-API-Key': cfg.api_key }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.message || `Erro ao listar templates (${res.status})`);
  }
  return data.data || [];
}

async function createTemplate(workspaceId = 1, spec = {}) {
  const cfg = await getKapsoConfig(workspaceId);
  if (!cfg?.api_key) throw new Error('KAPSO_API_KEY não configurada.');
  const wabaId = cfg.business_account_id || DEFAULT_KAPSO_WABA_ID;

  const rawName = String(spec.name || '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!rawName || rawName.length < 3) {
    throw new Error('Nome do template inválido. Use letras minúsculas, números e underline (mínimo 3 caracteres).');
  }

  const bodyText = String(spec.body_text || '').trim();
  if (!bodyText) {
    throw new Error('O texto principal (corpo) do template é obrigatório.');
  }

  const category = ['MARKETING', 'UTILITY'].includes(String(spec.category || '').toUpperCase())
    ? String(spec.category).toUpperCase()
    : 'MARKETING';
  const language = String(spec.language || 'pt_BR').trim() || 'pt_BR';

  // Detecta variáveis no corpo ({{nome}} nomeadas ou {{1}} posicionais)
  const varMatches = [...bodyText.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g)];
  const uniqueVars = [...new Set(varMatches.map(m => m[1]))];
  const hasNamedVars = uniqueVars.some(v => !/^\d+$/.test(v));
  const hasPositionalVars = uniqueVars.some(v => /^\d+$/.test(v));
  if (hasNamedVars && hasPositionalVars) {
    throw new Error('Não misture variáveis nomeadas ({{nome}}) com posicionais ({{1}}) no mesmo texto.');
  }

  const components = [];

  if (spec.header_text && String(spec.header_text).trim()) {
    components.push({
      type: 'HEADER',
      format: 'TEXT',
      text: String(spec.header_text).trim()
    });
  }

  const bodyComponent = {
    type: 'BODY',
    text: bodyText
  };
  if (hasNamedVars) {
    bodyComponent.example = {
      body_text_named_params: uniqueVars.map(v => ({
        param_name: v,
        example: v.includes('nome') ? 'Maria' : (v.includes('link') ? 'https://unne.com.br' : 'Exemplo')
      }))
    };
  } else if (hasPositionalVars) {
    bodyComponent.example = {
      body_text: [uniqueVars.map((_, i) => (i === 0 ? 'Maria' : `Exemplo ${i + 1}`))]
    };
  }
  components.push(bodyComponent);

  if (spec.footer_text && String(spec.footer_text).trim()) {
    components.push({
      type: 'FOOTER',
      text: String(spec.footer_text).trim().slice(0, 60)
    });
  }

  // Botões seguindo ordem estrita da Meta: QUICK_REPLY primeiro, depois URL (nunca intercalar!)
  const buttons = [];
  if (spec.include_opt_out_button) {
    buttons.push({
      type: 'QUICK_REPLY',
      text: String(spec.opt_out_label || 'Não tenho interesse').trim().slice(0, 25)
    });
  }
  if (spec.cta_url && String(spec.cta_url).trim()) {
    const cleanUrl = String(spec.cta_url).trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error('A URL do botão de link deve começar com https://');
    }
    const urlBtn = {
      type: 'URL',
      text: String(spec.cta_url_label || 'Acessar agora').trim().slice(0, 25),
      url: cleanUrl
    };
    if (cleanUrl.includes('{{1}}')) {
      const suffixExample = String(spec.cta_url_example || 'oferta').trim().replace(/^\/+/, '');
      urlBtn.example = [cleanUrl.replace('{{1}}', suffixExample)];
    }
    buttons.push(urlBtn);
  }
  if (buttons.length > 0) {
    components.push({
      type: 'BUTTONS',
      buttons
    });
  }

  const payload = {
    name: rawName,
    language,
    category,
    ...(hasNamedVars ? { parameter_format: 'NAMED' } : {}),
    components
  };

  const res = await fetch(`${KAPSO_API_BASE_URL}/meta/whatsapp/${META_GRAPH_VERSION}/${wabaId}/message_templates`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': cfg.api_key
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok) {
    const errMsg = data?.error?.error_user_msg || data?.error?.message || data?.message || `Erro ao criar template na Meta (${res.status})`;
    throw new Error(errMsg);
  }

  return { ...data, name: rawName, language, category };
}

async function listConversations(workspaceId = 1, limit = 20) {
  const cfg = await getKapsoConfig(workspaceId);
  const client = createClient(cfg?.api_key);
  return client.conversations.list({
    phoneNumberId: String(cfg.phone_number_id || DEFAULT_KAPSO_PHONE_NUMBER_ID),
    limit
  });
}

async function getStatus(workspaceId = 1) {
  const cfg = await getKapsoConfig(workspaceId);
  const isConnected = Boolean(cfg && cfg.api_key && cfg.phone_number_id);
  return {
    connected: isConnected,
    status: isConnected ? 'connected' : 'disconnected',
    enabled: Boolean(cfg?.enabled || isConnected),
    has_api_key: Boolean(cfg?.api_key),
    project_id: DEFAULT_KAPSO_PROJECT_ID,
    config_id: cfg?.config_id || DEFAULT_KAPSO_CONFIG_ID,
    phone_number_id: cfg?.phone_number_id || DEFAULT_KAPSO_PHONE_NUMBER_ID,
    business_account_id: cfg?.business_account_id || DEFAULT_KAPSO_WABA_ID,
    display_phone_number: cfg?.display_phone_number || DEFAULT_KAPSO_DISPLAY_PHONE
  };
}

async function saveKapsoMessageToDB(workspaceId, { id, phone, fromMe, text, type = 'text', timestamp, pushName }) {
  try {
    const database = await db.getDB();
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (!cleanPhone) return;
    await database.run(
      `INSERT OR REPLACE INTO messages (id, workspace_id, remote_jid, from_me, text, type, file_url, timestamp, push_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id || `kapso_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        workspaceId,
        `${cleanPhone}@kapso`,
        fromMe ? 1 : 0,
        String(text || ''),
        type,
        null,
        Number(timestamp) || Math.floor(Date.now() / 1000),
        pushName || cleanPhone
      ]
    );
  } catch (err) {
    console.warn('[Kapso] Erro ao salvar mensagem no histórico SQLite:', err.message);
  }
}

async function sendMessage(workspaceId, to, text, options = {}) {
  // Valida cota de mensagens antes do envio (totalmente independente do Baileys)
  const { checkMessageQuota } = require('./quota_service');
  await checkMessageQuota(workspaceId);

  const cfg = await getKapsoConfig(workspaceId);
  if (!cfg || !cfg.api_key || !cfg.phone_number_id) {
    throw new Error('Kapso (WhatsApp Oficial) não possui API Key configurada. Configure na aba Conexões.');
  }

  let result;
  let usedTemplateName = options.templateName || '';
  let fallbackUsed = false;

  if (options.templateName) {
    result = await sendTemplateMessage(
      cfg.phone_number_id,
      to,
      options.templateName,
      options.languageCode || 'pt_BR',
      options.components || [],
      cfg.api_key
    );
  } else if (Array.isArray(options.buttons) && options.buttons.length > 0) {
    result = await sendInteractiveButtons(cfg.phone_number_id, to, text, options.buttons, cfg.api_key);
  } else {
    try {
      result = await sendTextMessage(cfg.phone_number_id, to, text, cfg.api_key);
    } catch (sendErr) {
      const msgLower = String(sendErr?.message || '').toLowerCase();
      const isOutside24h =
        msgLower.includes('24-hour') ||
        msgLower.includes('24 hour') ||
        msgLower.includes('non-template') ||
        msgLower.includes('131047');

      if (isOutside24h) {
        if (options.autoFallbackTemplate) {
          usedTemplateName = options.autoFallbackTemplate;
          fallbackUsed = true;
          result = await sendTemplateMessage(
            cfg.phone_number_id,
            to,
            usedTemplateName,
            options.languageCode || 'pt_BR',
            [],
            cfg.api_key
          );
        } else {
          const err = new Error('Janela de 24h da Meta fechada para este contato. Envie um Template aprovado para abrir a conversa.');
          err.code = 'OUTSIDE_24H_WINDOW';
          err.statusCode = 422;
          err.suggestedTemplate = 'atendimento_unne';
          throw err;
        }
      } else {
        throw sendErr;
      }
    }
  }

  const msgId = result?.messages?.[0]?.id || `kapso_${Date.now()}`;
  const cleanTo = normalizeRecipient(to);
  await saveKapsoMessageToDB(workspaceId, {
    id: msgId,
    phone: cleanTo,
    fromMe: true,
    text: usedTemplateName ? `[Template: ${usedTemplateName}] ${fallbackUsed ? '(Abertura de janela 24h)' : (text || '')}`.trim() : text,
    type: usedTemplateName ? 'template' : 'text',
    timestamp: Math.floor(Date.now() / 1000),
    pushName: options.contactName || cleanTo
  });

  return {
    success: true,
    provider: 'kapso',
    fallbackUsed,
    templateName: usedTemplateName || undefined,
    messageId: msgId,
    key: { id: msgId },
    usedPhone: cfg.display_phone_number || cfg.phone_number_id,
    raw: result
  };
}

/**
 * Verificação criptográfica oficial do webhook Kapso:
 * Header: X-Webhook-Signature = HMAC-SHA256(webhook_secret_key, raw_request_body) em hex (64 chars)
 */
function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!secret) return { ok: true, reason: 'no_secret_configured' };
  const sig = String(signatureHeader || '').trim().replace(/^sha256=/i, '');
  if (!/^[a-f0-9]{64}$/i.test(sig)) {
    return { ok: false, reason: 'invalid_signature_format' };
  }
  const payloadBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''), 'utf8');
  const expectedHex = crypto.createHmac('sha256', secret).update(payloadBuf).digest('hex');
  const sigBuf = Buffer.from(sig.toLowerCase(), 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  if (sigBuf.length !== expBuf.length) {
    return { ok: false, reason: 'length_mismatch' };
  }
  const matches = crypto.timingSafeEqual(sigBuf, expBuf);
  return { ok: matches, reason: matches ? 'verified' : 'signature_mismatch' };
}

function extractTextFromMessage(msg) {
  if (!msg || typeof msg !== 'object') return '';
  if (typeof msg.text === 'string') return msg.text;
  if (msg.text?.body) return msg.text.body;
  if (msg.button?.text) return msg.button.text;
  if (msg.interactive?.button_reply?.title) return msg.interactive.button_reply.title;
  if (msg.interactive?.list_reply?.title) return msg.interactive.list_reply.title;
  if (msg.caption) return msg.caption;
  if (msg.image?.caption) return msg.image.caption;
  if (msg.document?.caption) return msg.document.caption;
  return `[${msg.type || 'mensagem'}]`;
}

const OPT_OUT_PATTERNS = [
  /^sair$/i,
  /^parar$/i,
  /^stop$/i,
  /^cancelar$/i,
  /^descadastrar$/i,
  /n[aã]o tenho interesse/i,
  /n[aã]o quero receber/i,
  /remover da lista/i
];

async function applyAutoOptOutIfNeeded(workspaceId, phone, text) {
  const cleanText = String(text || '').trim();
  if (!cleanText || !OPT_OUT_PATTERNS.some(rx => rx.test(cleanText))) {
    return false;
  }
  try {
    const cleanDigits = String(phone || '').replace(/\D/g, '');
    if (!cleanDigits) return false;
    const last8 = cleanDigits.slice(-8);
    const database = await db.getDB();
    const res = await database.run(
      `UPDATE contacts
       SET status = 'Opt-out'
       WHERE workspace_id = ?
         AND (REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '(', ''), ')', '') LIKE ? OR phone LIKE ?)`,
      [workspaceId, `%${last8}%`, `%${cleanDigits}%`]
    );
    console.log(`🛑 [Kapso Opt-out] Contato ${cleanDigits} marcou Opt-out ("${cleanText}"). Registros atualizados: ${res?.changes || 0}`);
    return true;
  } catch (err) {
    console.warn('[Kapso Opt-out] Falha ao atualizar contato:', err.message);
    return false;
  }
}

async function processWebhookEvent({ rawBody, body, headers = {}, workspaceId = 1 }) {
  const cfg = await getKapsoConfig(workspaceId);
  const secret = process.env.KAPSO_WEBHOOK_SECRET || cfg?.webhook_secret || '';
  const signatureHeader = headers['x-webhook-signature'] || headers['x-hub-signature-256'] || '';

  const verification = verifyWebhookSignature(rawBody, signatureHeader, secret);
  if (!verification.ok) {
    return { status: 401, error: `Assinatura de webhook inválida (${verification.reason})` };
  }

  const idempotencyKey = headers['x-idempotency-key'];
  if (idempotencyKey && rememberIdempotencyKey(idempotencyKey)) {
    return { status: 200, duplicate: true, processed: 0 };
  }

  const eventType = headers['x-webhook-event'] || body?.event || '';
  let processed = 0;
  let optOutApplied = false;

  // 1) Formato Kapso v2 (batch ou evento único)
  const items = Array.isArray(body?.data) ? body.data : (body?.message ? [body] : []);
  for (const item of items) {
    const msg = item?.message;
    if (!msg) continue;
    const isInbound =
      eventType === 'whatsapp.message.received' ||
      msg?.kapso?.direction === 'inbound' ||
      (!msg.from_me && msg.from && msg.from !== cfg?.display_phone_number?.replace(/\D/g, ''));
    const phone = isInbound ? (msg.from || item?.conversation?.phone_number) : (msg.to || item?.conversation?.phone_number);
    if (phone) {
      const msgText = extractTextFromMessage(msg);
      await saveKapsoMessageToDB(workspaceId, {
        id: msg.id,
        phone,
        fromMe: !isInbound,
        text: msgText,
        type: msg.type || 'text',
        timestamp: Number(msg.timestamp) || Math.floor(Date.now() / 1000),
        pushName: item?.conversation?.contact_name || item?.contact?.profile?.name || phone
      });
      if (isInbound && await applyAutoOptOutIfNeeded(workspaceId, phone, msgText)) {
        optOutApplied = true;
      }
      processed++;
    }
  }

  // 2) Formato Meta bruto (kind: 'meta' -> entry[].changes[].value.messages[])
  if (Array.isArray(body?.entry)) {
    for (const entry of body.entry) {
      for (const change of (entry.changes || [])) {
        const val = change?.value || {};
        const contactsMap = {};
        for (const c of (val.contacts || [])) {
          if (c.wa_id) contactsMap[c.wa_id] = c.profile?.name || c.wa_id;
        }
        for (const msg of (val.messages || [])) {
          const msgText = extractTextFromMessage(msg);
          await saveKapsoMessageToDB(workspaceId, {
            id: msg.id,
            phone: msg.from,
            fromMe: false,
            text: msgText,
            type: msg.type || 'text',
            timestamp: Number(msg.timestamp) || Math.floor(Date.now() / 1000),
            pushName: contactsMap[msg.from] || msg.from
          });
          if (await applyAutoOptOutIfNeeded(workspaceId, msg.from, msgText)) {
            optOutApplied = true;
          }
          processed++;
        }
      }
    }
  }

  return { status: 200, received: true, event: eventType || 'meta', processed, opt_out_applied: optOutApplied };
}

module.exports = {
  KAPSO_API_BASE_URL,
  META_GRAPH_VERSION,
  getEnvApiKey,
  persistKapsoEnv,
  DEFAULT_KAPSO_PROJECT_ID,
  DEFAULT_KAPSO_CONFIG_ID,
  DEFAULT_KAPSO_PHONE_NUMBER_ID,
  DEFAULT_KAPSO_WABA_ID,
  DEFAULT_KAPSO_DISPLAY_PHONE,
  ensureKapsoTable,
  getKapsoConfig,
  saveKapsoConfig,
  getStatus,
  getPhoneNumbers,
  listTemplates,
  createTemplate,
  listConversations,
  sendTextMessage,
  sendTemplateMessage,
  sendInteractiveButtons,
  sendMessage,
  verifyWebhookSignature,
  processWebhookEvent
};

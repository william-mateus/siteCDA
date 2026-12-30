import { supabase } from '../supabaseClient';

const EDGE_FUNCTION_NAME = 'admin-users';

async function extractFunctionError(error) {
  if (!error) return 'Erro inesperado na comunicação com o servidor.';

  // FunctionsHttpError traz o Response em error.context
  if (error.context && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json();
      if (body?.error) return body.error;
    } catch {
      // ignora parse inválido e cai no fallback abaixo
    }
  }

  return error.message || 'Erro ao chamar a função administrativa.';
}

export async function invokeAdminUsers(body) {
  const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
    body,
  });

  if (error) {
    const message = await extractFunctionError(error);
    const err = new Error(message);
    err.status = error.context?.status;
    err.isFunctionMissing =
      error.context?.status === 404 ||
      /failed to send a request to the edge function/i.test(message) ||
      /not found/i.test(message);
    throw err;
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

export async function fetchMyProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_active, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    const isTableMissing =
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      /could not find the table/i.test(error.message || '');
    return { profile: null, error, isTableMissing };
  }

  return { profile: data, error: null, isTableMissing: false };
}

export async function listProfilesFallback() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_active, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map((p) => ({ ...p, last_sign_in_at: null }));
}

export function generateTemporaryPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const pick = (charset) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return charset[buf[0] % charset.length];
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }

  // Embaralha com Fisher-Yates usando CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

// Supabase Edge Function: admin-users
// Deploy com: supabase functions deploy admin-users
// Usa os segredos de servidor do Supabase (nunca exponha chaves secretas/service_role no frontend).

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function getEnvKey(jsonEnvName: string, legacyEnvName: string): string | undefined {
  const jsonRaw = Deno.env.get(jsonEnvName);
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as Record<string, string>;
      if (parsed?.default) return parsed.default;
      const first = Object.values(parsed)[0];
      if (first) return first;
    } catch {
      // fallback para a chave legada
    }
  }
  return Deno.env.get(legacyEnvName);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseClientKey = getEnvKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');
    const supabaseSecretKey = getEnvKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseClientKey || !supabaseSecretKey) {
      return jsonResponse({ error: 'Variáveis de ambiente do Supabase não configuradas.' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Token de autenticação ausente.' }, 401);
    }
    const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();

    // Cliente com o token do usuário para validar identidade
    const callerClient = createClient(supabaseUrl, supabaseClientKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user: caller },
      error: callerError,
    } = await callerClient.auth.getUser(accessToken);

    if (callerError || !caller) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401);
    }

    // Cliente admin (chave secreta / service_role) - existe apenas no servidor
    const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('role, is_active')
      .eq('id', caller.id)
      .single();

    if (profileError || !callerProfile || callerProfile.role !== 'admin' || !callerProfile.is_active) {
      return jsonResponse({ error: 'Acesso negado. Apenas administradores ativos.' }, 403);
    }

    const payload = await req.json();
    const action = payload?.action;

    if (action === 'list') {
      const { data: profiles, error: listError } = await adminClient
        .from('profiles')
        .select('id, email, full_name, role, is_active, created_at, updated_at')
        .order('created_at', { ascending: false });

      if (listError) {
        return jsonResponse({ error: listError.message }, 400);
      }

      const { data: authUsersData } = await adminClient.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      const lastSignInMap = new Map<string, string | null>();
      for (const authUser of authUsersData?.users ?? []) {
        lastSignInMap.set(authUser.id, authUser.last_sign_in_at ?? null);
      }

      const users = (profiles ?? []).map((p) => ({
        ...p,
        last_sign_in_at: lastSignInMap.get(p.id) ?? null,
      }));

      return jsonResponse({ users });
    }

    if (action === 'create') {
      const email = String(payload?.email ?? '').trim().toLowerCase();
      const password = String(payload?.password ?? '');
      const fullName = String(payload?.full_name ?? '').trim();
      const role = payload?.role === 'admin' ? 'admin' : 'user';

      if (!email || !email.includes('@')) {
        return jsonResponse({ error: 'Informe um e-mail válido.' }, 400);
      }
      if (password.length < 8) {
        return jsonResponse({ error: 'A senha precisa ter pelo menos 8 caracteres.' }, 400);
      }

      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (createError || !created?.user) {
        return jsonResponse({ error: createError?.message || 'Erro ao criar usuário.' }, 400);
      }

      const { data: savedProfile, error: upsertError } = await adminClient
        .from('profiles')
        .upsert(
          {
            id: created.user.id,
            email,
            full_name: fullName,
            role,
            is_active: true,
          },
          { onConflict: 'id' }
        )
        .select('id, email, full_name, role, is_active, created_at, updated_at')
        .single();

      if (upsertError) {
        return jsonResponse({ error: upsertError.message }, 400);
      }

      return jsonResponse({ user: { ...savedProfile, last_sign_in_at: null } }, 201);
    }

    if (action === 'update') {
      const userId = String(payload?.id ?? '').trim();
      if (!userId) {
        return jsonResponse({ error: 'ID do usuário obrigatório.' }, 400);
      }

      const updates: Record<string, unknown> = {};
      if (typeof payload.full_name === 'string') {
        updates.full_name = payload.full_name.trim();
      }
      if (payload.role === 'admin' || payload.role === 'user') {
        if (userId === caller.id && payload.role !== 'admin') {
          return jsonResponse({ error: 'Você não pode remover seu próprio acesso de administrador.' }, 400);
        }
        updates.role = payload.role;
      }
      if (typeof payload.is_active === 'boolean') {
        if (userId === caller.id && payload.is_active === false) {
          return jsonResponse({ error: 'Você não pode desativar a própria conta.' }, 400);
        }
        updates.is_active = payload.is_active;
      }

      const authUpdates: Record<string, unknown> = {};
      if (typeof payload.full_name === 'string') {
        authUpdates.user_metadata = { full_name: payload.full_name.trim() };
      }
      if (typeof payload.is_active === 'boolean') {
        authUpdates.ban_duration = payload.is_active ? 'none' : '876000h';
      }
      if (typeof payload.password === 'string' && payload.password.length > 0) {
        if (payload.password.length < 8) {
          return jsonResponse({ error: 'A nova senha precisa ter pelo menos 8 caracteres.' }, 400);
        }
        authUpdates.password = payload.password;
      }

      if (Object.keys(authUpdates).length > 0) {
        const { error: authError } = await adminClient.auth.admin.updateUserById(userId, authUpdates);
        if (authError) {
          return jsonResponse({ error: authError.message }, 400);
        }
      }

      let updatedProfile = null;
      if (Object.keys(updates).length > 0) {
        const { data, error: updateError } = await adminClient
          .from('profiles')
          .update(updates)
          .eq('id', userId)
          .select('id, email, full_name, role, is_active, created_at, updated_at')
          .single();

        if (updateError) {
          return jsonResponse({ error: updateError.message }, 400);
        }
        updatedProfile = data;
      } else {
        const { data } = await adminClient
          .from('profiles')
          .select('id, email, full_name, role, is_active, created_at, updated_at')
          .eq('id', userId)
          .single();
        updatedProfile = data;
      }

      return jsonResponse({ user: updatedProfile });
    }

    if (action === 'delete') {
      const userId = String(payload?.id ?? '').trim();
      if (!userId) {
        return jsonResponse({ error: 'ID do usuário obrigatório.' }, 400);
      }
      if (userId === caller.id) {
        return jsonResponse({ error: 'Você não pode excluir a própria conta.' }, 400);
      }

      const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
      if (deleteError) {
        return jsonResponse({ error: deleteError.message }, 400);
      }

      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Ação inválida.' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno inesperado.';
    return jsonResponse({ error: message }, 500);
  }
});

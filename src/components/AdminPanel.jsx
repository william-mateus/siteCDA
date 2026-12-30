import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Shield,
  ShieldAlert,
  Search,
  RefreshCw,
  KeyRound,
  Trash2,
  Power,
  X,
  Eye,
  EyeOff,
  Loader2,
  Copy,
  Check,
  Wand2,
  AlertTriangle,
  UserCheck,
  UserX,
  Edit3,
} from 'lucide-react';
import {
  invokeAdminUsers,
  listProfilesFallback,
  generateTemporaryPassword,
} from '../lib/adminUsers';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export default function AdminPanel({ currentUserId, notify }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [edgeReady, setEdgeReady] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('todos');

  // Modal de criação
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'user',
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState('');

  // Modal de edição / troca de senha
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    role: 'user',
    password: '',
  });
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Modal de exclusão
  const [deletingUser, setDeletingUser] = useState(null);
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Ação rápida em linha (ativar/desativar)
  const [togglingId, setTogglingId] = useState(null);

  const loadUsers = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setLoadError('');

    try {
      const data = await invokeAdminUsers({ action: 'list' });
      setUsers(data.users || []);
      setEdgeReady(true);
    } catch (err) {
      if (err.isFunctionMissing) {
        setEdgeReady(false);
        try {
          const fallbackUsers = await listProfilesFallback();
          setUsers(fallbackUsers);
        } catch (fallbackErr) {
          setLoadError(fallbackErr.message || 'Não foi possível carregar os usuários.');
        }
      } else {
        setLoadError(err.message || 'Não foi possível carregar os usuários.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchInitial() {
      try {
        const data = await invokeAdminUsers({ action: 'list' });
        if (!active) return;
        setUsers(data.users || []);
        setEdgeReady(true);
      } catch (err) {
        if (!active) return;
        if (err.isFunctionMissing) {
          setEdgeReady(false);
          try {
            const fallbackUsers = await listProfilesFallback();
            if (!active) return;
            setUsers(fallbackUsers);
          } catch (fallbackErr) {
            if (!active) return;
            setLoadError(fallbackErr.message || 'Não foi possível carregar os usuários.');
          }
        } else {
          setLoadError(err.message || 'Não foi possível carregar os usuários.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchInitial();
    return () => {
      active = false;
    };
  }, []);

  // Fecha modais com Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
        setEditingUser(null);
        setDeletingUser(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.is_active).length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const blocked = total - active;
    return { total, active, admins, blocked };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesQuery =
        !q ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q);
      const matchesRole =
        roleFilter === 'todos' ||
        (roleFilter === 'admin' && u.role === 'admin') ||
        (roleFilter === 'user' && u.role === 'user') ||
        (roleFilter === 'inativo' && !u.is_active);
      return matchesQuery && matchesRole;
    });
  }, [users, searchQuery, roleFilter]);

  const openCreateModal = () => {
    setCreateError('');
    setShowCreatePassword(false);
    setCopiedPassword(false);
    setCreateForm({
      full_name: '',
      email: '',
      password: generateTemporaryPassword(12),
      role: 'user',
    });
    setShowCreateModal(true);
  };

  const handleGeneratePassword = (target) => {
    const next = generateTemporaryPassword(12);
    if (target === 'create') {
      setCreateForm((prev) => ({ ...prev, password: next }));
      setShowCreatePassword(true);
    } else {
      setEditForm((prev) => ({ ...prev, password: next }));
      setShowEditPassword(true);
    }
  };

  const handleCopyPassword = async (value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedPassword(true);
      notify('Senha copiada para a área de transferência.');
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      notify('Não foi possível copiar automaticamente.', 'error');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (createForm.password.length < 8) {
      setCreateError('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }

    setSubmittingCreate(true);
    try {
      const data = await invokeAdminUsers({
        action: 'create',
        full_name: createForm.full_name.trim(),
        email: createForm.email.trim().toLowerCase(),
        password: createForm.password,
        role: createForm.role,
      });
      setUsers((prev) => [data.user, ...prev]);
      setShowCreateModal(false);
      notify(`Usuário ${data.user.email} cadastrado com sucesso!`);
    } catch (err) {
      if (err.isFunctionMissing) {
        setEdgeReady(false);
        setCreateError(
          'A Edge Function "admin-users" ainda não foi publicada no Supabase. Faça o deploy dela para criar usuários pelo painel.'
        );
      } else {
        setCreateError(err.message || 'Erro ao cadastrar usuário.');
      }
    } finally {
      setSubmittingCreate(false);
    }
  };

  const openEditModal = (user) => {
    setEditError('');
    setShowEditPassword(false);
    setEditingUser(user);
    setEditForm({
      full_name: user.full_name || '',
      role: user.role || 'user',
      password: '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');

    if (editForm.password && editForm.password.length < 8) {
      setEditError('A nova senha precisa ter pelo menos 8 caracteres.');
      return;
    }

    setSubmittingEdit(true);
    try {
      const payload = {
        action: 'update',
        id: editingUser.id,
        full_name: editForm.full_name.trim(),
        role: editForm.role,
      };
      if (editForm.password) {
        payload.password = editForm.password;
      }

      const data = await invokeAdminUsers(payload);
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? { ...u, ...data.user } : u))
      );
      setEditingUser(null);
      notify('Usuário atualizado com sucesso!');
    } catch (err) {
      setEditError(err.message || 'Erro ao atualizar usuário.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleToggleActive = async (user) => {
    if (user.id === currentUserId) {
      notify('Você não pode desativar a sua própria conta.', 'error');
      return;
    }

    setTogglingId(user.id);
    try {
      const data = await invokeAdminUsers({
        action: 'update',
        id: user.id,
        is_active: !user.is_active,
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, ...data.user } : u))
      );
      notify(
        data.user.is_active
          ? `Acesso de ${user.email} reativado.`
          : `Acesso de ${user.email} bloqueado.`
      );
    } catch (err) {
      notify(err.message || 'Erro ao alterar status do usuário.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setSubmittingDelete(true);
    try {
      await invokeAdminUsers({ action: 'delete', id: deletingUser.id });
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      notify(`Usuário ${deletingUser.email} removido.`);
      setDeletingUser(null);
    } catch (err) {
      notify(err.message || 'Erro ao excluir usuário.', 'error');
    } finally {
      setSubmittingDelete(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-600/15 border border-red-400/30 text-red-300 text-[10px] font-bold uppercase tracking-widest mb-2">
            <Shield className="w-3 h-3" /> Administração
          </div>
          <h2
            className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Controle de Usuários
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Cadastre, bloqueie ou altere permissões. Ninguém consegue criar conta sozinho.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadUsers(true)}
            disabled={refreshing}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-500 via-red-600 to-rose-700 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-red-600/20 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Novo Usuário
          </button>
        </div>
      </div>

      {/* Aviso caso Edge Function não esteja publicada */}
      {!edgeReady && (
        <div className="p-4 rounded-2xl bg-red-600/10 border border-red-400/35 flex items-start gap-3 text-xs text-red-100">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-bold text-red-300">
              Edge Function &quot;admin-users&quot; pendente no Supabase
            </p>
            <p className="text-zinc-300">
              A leitura da tabela <code className="text-red-300">profiles</code> está funcionando,
              mas para criar, redefinir senhas, bloquear ou excluir contas com segurança sem expor a
              chave <code className="text-red-300">service_role</code> no navegador, publique a
              função em{' '}
              <code className="text-red-300">supabase/functions/admin-users/index.ts</code>.
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/35 flex items-start gap-3 text-xs text-rose-200"
        >
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total de Usuários', value: stats.total, icon: Users, color: 'text-red-400' },
          { label: 'Ativos', value: stats.active, icon: UserCheck, color: 'text-emerald-400' },
          { label: 'Administradores', value: stats.admins, icon: Shield, color: 'text-indigo-400' },
          { label: 'Bloqueados', value: stats.blocked, icon: UserX, color: 'text-rose-400' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-zinc-400">{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <p
                className="text-xl sm:text-2xl font-extrabold text-white"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Busca e Filtros */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nome ou e-mail..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-red-600/50 focus:outline-none text-sm text-zinc-100 placeholder:text-zinc-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'admin', label: 'Admins' },
            { id: 'user', label: 'Usuários' },
            { id: 'inativo', label: 'Bloqueados' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                roleFilter === f.id
                  ? 'bg-red-600/20 text-red-300 border border-red-600/40'
                  : 'bg-white/[0.03] text-zinc-400 border border-white/10 hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela Responsiva */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="admin-users-table-caption"
        className="admin-table-wrapper rounded-2xl border border-white/10 bg-[#0d0d14]/90 backdrop-blur-xl overflow-auto"
      >
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-400 text-sm">
            <Loader2 className="w-6 h-6 text-red-400 animate-spin" />
            Carregando usuários...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            Nenhum usuário encontrado com os filtros atuais.
          </div>
        ) : (
          <table className="admin-users-table w-full text-left text-sm">
            <caption id="admin-users-table-caption" className="sr-only">
              Lista de usuários cadastrados no QG da CDA
            </caption>
            <thead>
              <tr className="border-b border-white/10 bg-[#12121b] text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-4 font-bold">Usuário</th>
                <th className="py-3.5 px-4 font-bold">E-mail</th>
                <th className="py-3.5 px-4 font-bold">Perfil</th>
                <th className="py-3.5 px-4 font-bold">Status</th>
                <th className="py-3.5 px-4 font-bold">Cadastro</th>
                <th className="py-3.5 px-4 font-bold">Último Acesso</th>
                <th className="py-3.5 px-4 font-bold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredUsers.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <tr key={user.id} className="hover:bg-white/[0.03] transition-colors">
                    <th
                      scope="row"
                      className="py-3.5 px-4 font-semibold text-white bg-[#0d0d14] whitespace-nowrap"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-600/25 to-rose-500/25 border border-red-400/30 flex items-center justify-center text-xs font-bold text-red-200 shrink-0">
                          {(user.full_name || user.email || '?').slice(0, 1).toUpperCase()}
                        </div>
                        <span className="truncate max-w-[180px]">
                          {user.full_name || 'Sem nome'}
                          {isSelf && (
                            <span className="ml-1.5 text-[10px] font-bold uppercase text-red-400">
                              (você)
                            </span>
                          )}
                        </span>
                      </div>
                    </th>
                    <td className="py-3.5 px-4 text-zinc-300 font-mono text-xs whitespace-nowrap">
                      {user.email}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                          user.role === 'admin'
                            ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/35'
                            : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30'
                        }`}
                      >
                        {user.role === 'admin' ? 'Admin' : 'Usuário'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                          user.is_active
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {user.is_active ? 'Ativo' : 'Bloqueado'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 text-xs whitespace-nowrap">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 text-xs whitespace-nowrap">
                      {formatDate(user.last_sign_in_at)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(user)}
                          title="Editar / Redefinir senha"
                          aria-label={`Editar ${user.email}`}
                          className="p-2 rounded-lg bg-white/5 hover:bg-red-600/20 border border-white/10 text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || togglingId === user.id}
                          onClick={() => handleToggleActive(user)}
                          title={user.is_active ? 'Bloquear acesso' : 'Reativar acesso'}
                          aria-label={
                            user.is_active
                              ? `Bloquear ${user.email}`
                              : `Reativar ${user.email}`
                          }
                          className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            user.is_active
                              ? 'bg-white/5 hover:bg-rose-500/20 border-white/10 text-zinc-300 hover:text-rose-300'
                              : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                          }`}
                        >
                          {togglingId === user.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Power className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeletingUser(user)}
                          title="Excluir usuário"
                          aria-label={`Excluir ${user.email}`}
                          className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/25 border border-white/10 text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ================================================================== */}
      {/* MODAL: CADASTRAR USUÁRIO                                           */}
      {/* ================================================================== */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-title"
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3
                id="create-user-title"
                className="text-lg font-extrabold text-white"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Cadastrar Novo Usuário
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Fechar"
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200"
              >
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div>
                <label
                  htmlFor="create-user-name"
                  className="text-xs font-semibold text-zinc-400 block mb-1"
                >
                  Nome completo
                </label>
                <input
                  id="create-user-name"
                  name="fullname"
                  type="text"
                  autoComplete="name"
                  required
                  value={createForm.full_name}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))
                  }
                  placeholder="Ex: João Silva"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/45 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="create-user-email"
                  className="text-xs font-semibold text-zinc-400 block mb-1"
                >
                  E-mail
                </label>
                <input
                  id="create-user-email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="usuario@email.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/45 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="create-user-password"
                    className="text-xs font-semibold text-zinc-400"
                  >
                    Senha inicial (mín. 8 caracteres)
                  </label>
                  <button
                    type="button"
                    onClick={() => handleGeneratePassword('create')}
                    className="text-[11px] text-red-400 hover:text-red-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" /> Gerar senha
                  </button>
                </div>
                <div className="relative flex gap-1.5">
                  <div className="relative flex-1">
                    <input
                      id="create-user-password"
                      name="new-password"
                      type={showCreatePassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={createForm.password}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, password: e.target.value }))
                      }
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-black/45 border border-white/10 text-sm font-mono text-white focus:border-red-600/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword((v) => !v)}
                      aria-label={showCreatePassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-300 cursor-pointer"
                    >
                      {showCreatePassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPassword(createForm.password)}
                    title="Copiar senha"
                    aria-label="Copiar senha gerada"
                    className="px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-red-300 cursor-pointer"
                  >
                    {copiedPassword ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Copie e envie essa senha diretamente para a pessoa.
                </p>
              </div>

              <div>
                <label
                  htmlFor="create-user-role"
                  className="text-xs font-semibold text-zinc-400 block mb-1"
                >
                  Tipo de acesso
                </label>
                <select
                  id="create-user-role"
                  value={createForm.role}
                  onChange={(e) => setCreateForm((prev) => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/60 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                >
                  <option value="user">Usuário comum (sem painel admin)</option>
                  <option value="admin">Administrador (gerencia usuários)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingCreate && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Criar Usuário
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: EDITAR USUÁRIO / REDEFINIR SENHA                            */}
      {/* ================================================================== */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingUser(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="edit-user-title"
                  className="text-lg font-extrabold text-white"
                  style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Editar Usuário
                </h3>
                <p className="text-xs font-mono text-zinc-400 mt-0.5">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Fechar"
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200"
              >
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="edit-user-name"
                  className="text-xs font-semibold text-zinc-400 block mb-1"
                >
                  Nome completo
                </label>
                <input
                  id="edit-user-name"
                  type="text"
                  value={editForm.full_name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, full_name: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/45 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-user-role"
                  className="text-xs font-semibold text-zinc-400 block mb-1"
                >
                  Tipo de acesso
                </label>
                <select
                  id="edit-user-role"
                  disabled={editingUser.id === currentUserId}
                  value={editForm.role}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/60 border border-white/10 text-sm text-white focus:border-red-600/50 focus:outline-none disabled:opacity-50"
                >
                  <option value="user">Usuário comum</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="edit-user-password"
                    className="text-xs font-semibold text-zinc-400 flex items-center gap-1"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-red-400" />
                    Nova senha (opcional)
                  </label>
                  <button
                    type="button"
                    onClick={() => handleGeneratePassword('edit')}
                    className="text-[11px] text-red-400 hover:text-red-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" /> Gerar
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="edit-user-password"
                    type={showEditPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={editForm.password}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder="Deixe em branco para manter a atual"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-black/45 border border-white/10 text-sm font-mono text-white placeholder:font-sans placeholder:text-zinc-600 focus:border-red-600/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((v) => !v)}
                    aria-label={showEditPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-red-300 cursor-pointer"
                  >
                    {showEditPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: CONFIRMAR EXCLUSÃO                                          */}
      {/* ================================================================== */}
      {deletingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingUser(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-rose-500/30 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <h3 id="delete-user-title" className="text-base font-extrabold text-white">
                  Excluir usuário?
                </h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  A conta <strong className="text-zinc-200">{deletingUser.email}</strong> será
                  removida permanentemente do Supabase Auth e perderá acesso imediato.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submittingDelete}
                onClick={handleDeleteUser}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {submittingDelete && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

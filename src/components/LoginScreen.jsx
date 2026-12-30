import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import BrandLogo from './BrandLogo';

function translateAuthError(message) {
  const lower = String(message || '').toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado. Peça ao administrador para ativar sua conta.';
  }
  if (lower.includes('user is banned')) {
    return 'Esta conta foi desativada pelo administrador.';
  }
  if (lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Não foi possível conectar ao servidor. Verifique sua internet e a URL do Supabase.';
  }
  return message || 'Não foi possível entrar. Tente novamente.';
}

export default function LoginScreen({ notice }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(translateAuthError(signInError.message));
      }
    } catch (err) {
      setError(translateAuthError(err?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative isolate w-full min-h-screen bg-[#07070b] text-zinc-100 flex items-center justify-center p-4 sm:p-6 selection:bg-red-500/35 selection:text-red-100 overflow-hidden"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      {/* Decoração de fundo ambiente igual ao Studio */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="noise-overlay absolute inset-0 opacity-60" />
        <div className="animate-orb-slow absolute -top-40 -left-32 w-[32rem] h-[32rem] bg-red-600/20 rounded-full blur-[130px]" />
        <div className="animate-orb-reverse absolute -bottom-36 -right-32 w-[34rem] h-[34rem] bg-violet-600/16 rounded-full blur-[145px]" />
        <div className="animate-orb-slow absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] bg-rose-700/10 rounded-full blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Marca */}
        <div className="flex flex-col items-center text-center mb-7">
          <BrandLogo size="lg" className="mb-4 shadow-[0_0_38px_rgba(239,68,68,0.42)]" />
          <h1
            className="text-3xl font-extrabold tracking-tight text-white leading-none"
            style={{ fontFamily: "'Syne', 'Outfit', sans-serif" }}
          >
            QG da{' '}
            <span className="bg-gradient-to-r from-red-400 via-red-500 to-rose-400 bg-clip-text text-transparent">
              CDA
            </span>
          </h1>
          <p className="text-[11px] uppercase tracking-[0.22em] text-zinc-500 mt-2 font-semibold">
            Studio de Letras & Cifras
          </p>
        </div>

        {/* Cartão de Login */}
        <div className="rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
          <div className="mb-6">
            <h2
              className="text-xl font-bold text-white"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Entrar na sua conta
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Use o e-mail e a senha cadastrados pelo administrador.
            </p>
          </div>

          {notice && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  enterKeyHint="next"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/45 border border-white/10 focus:border-red-400/60 focus:ring-2 focus:ring-red-400/20 focus:outline-none text-sm text-white placeholder:text-zinc-600 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-black/45 border border-white/10 focus:border-red-400/60 focus:ring-2 focus:ring-red-400/20 focus:outline-none text-sm text-white placeholder:text-zinc-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-red-500 via-red-600 to-rose-700 hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(239,68,68,0.32)] transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 stroke-[2.5]" />
                  Entrar
                </>
              )}
            </button>
          </form>

          {/* Aviso de acesso controlado (sem auto-cadastro) */}
          <div className="mt-6 pt-5 border-t border-white/5 flex items-start gap-2.5 text-[11px] text-zinc-400 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-red-400/90 shrink-0 mt-0.5" />
            <p>
              Acesso exclusivo para usuários autorizados. O cadastro público está desativado —
              precisa de acesso ou esqueceu a senha? Fale com o administrador.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

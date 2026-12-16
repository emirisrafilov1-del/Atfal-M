import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  SUBJECT_COLOR_PRESETS,
  SubjectColorKey,
} from '../data/schoolData';
import {
  getOrFetchSheetValues,
  getOrFetchSpreadsheetMeta,
  loadSavedSheetConfig,
} from '../services/gradebookCache';
import {
  ACCOUNT_AVATAR_COLORS,
  changeStudentAccountPin,
  createStudentAccount,
  deleteStudentAccount,
  loadStudentAccounts,
  StudentAccount,
  updateStudentAccountProfile,
  verifyStudentAccountPin,
} from '../services/studentAccounts';
import { filterClass5MSubjects, parseSheetLayout } from '../utils/gradebookParser';

interface StudentAccountShelfProps {
  activeAccount: StudentAccount | null;
  onAccountUnlocked: (account: StudentAccount) => void;
  onAccountUpdated: (account: StudentAccount) => void;
  onLockAccount: () => void;
  onAccountDeleted: () => void;
}

export const StudentAccountShelf: React.FC<StudentAccountShelfProps> = ({
  activeAccount,
  onAccountUnlocked,
  onAccountUpdated,
  onLockAccount,
  onAccountDeleted,
}) => {
  const [accounts, setAccounts] = useState<StudentAccount[]>(() =>
    loadStudentAccounts()
  );
  const [rosterNames, setRosterNames] = useState<string[]>([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);

  // Selection for login/create when activeAccount is null (or switching)
  const [selectedName, setSelectedName] = useState<string>('');
  const [customNameInput, setCustomNameInput] = useState('');
  const [useCustomName, setUseCustomName] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [forceCreateNew, setForceCreateNew] = useState(false);

  // Unlock existing student account state
  const [loginCode, setLoginCode] = useState('');
  const [showLoginCode, setShowLoginCode] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  // Create new student account state
  const [profileLoginDraft, setProfileLoginDraft] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [showNewCode, setShowNewCode] = useState(false);
  const [secretHint, setSecretHint] = useState('');
  const [avatarColor, setAvatarColor] = useState<SubjectColorKey>(
    () => ACCOUNT_AVATAR_COLORS[accounts.length % ACCOUNT_AVATAR_COLORS.length]
  );
  const [requirePinOnOpen, setRequirePinOnOpen] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Active account edit/security state
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [nextPinDraft, setNextPinDraft] = useState('');
  const [confirmNextPinDraft, setConfirmNextPinDraft] = useState('');
  const [nextHintDraft, setNextHintDraft] = useState(
    activeAccount?.secretHint || ''
  );
  const [showChangePins, setShowChangePins] = useState(false);
  const [pinChangeMsg, setPinChangeMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [profileToast, setProfileToast] = useState<string | null>(null);

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteCodeInput, setDeleteCodeInput] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setNextHintDraft(activeAccount?.secretHint || '');
  }, [activeAccount?.id, activeAccount?.secretHint]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoadingRoster(true);
      try {
        const cfg = loadSavedSheetConfig();
        if (!cfg.spreadsheetId) return;
        const meta = await getOrFetchSpreadsheetMeta(cfg.spreadsheetId);
        const valid = filterClass5MSubjects(meta.sheets);
        const first = valid[0] || meta.sheets[0];
        if (!first) return;
        const rows = await getOrFetchSheetValues(cfg.spreadsheetId, first);
        const layout = parseSheetLayout(rows);
        const sec =
          [...layout.sections].reverse().find((x) => x.hasGrades) ||
          layout.sections[0];
        if (!sec || cancelled) return;
        const headerRow = rows[sec.headerRowIdx] || [];
        let nameCol = headerRow.findIndex((h) =>
          /фио|ученик|имя|фамилия|student|name/i.test(h || '')
        );
        if (nameCol === -1) nameCol = headerRow[0]?.trim() === '№' ? 1 : 0;
        const names: string[] = [];
        const maxR = Math.min(sec.endRowIdx, rows.length - 1);
        for (let r = sec.startRowIdx; r <= maxR; r++) {
          const nm = (rows[r]?.[nameCol] || '').trim();
          if (nm && !/^(итого|средний|всего)/i.test(nm)) {
            names.push(nm);
          }
        }
        if (!cancelled && names.length > 0) {
          setRosterNames(names);
        }
      } catch {
        // Offline or unreachable — custom name input still works
      } finally {
        if (!cancelled) setIsLoadingRoster(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Merge roster names + any locally saved accounts that might not match exact roster spelling
  const combinedStudents = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ name: string; accounts: StudentAccount[] }> = [];

    const findMatches = (name: string): StudentAccount[] =>
      accounts.filter(
        (a) =>
          a.studentName.toLowerCase() === name.toLowerCase() ||
          a.displayName.toLowerCase() === name.toLowerCase()
      );

    for (const nm of rosterNames) {
      const key = nm.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ name: nm, accounts: findMatches(nm) });
    }

    for (const acc of accounts) {
      const targetName = acc.studentName || acc.displayName;
      const key = targetName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({
          name: targetName,
          accounts: findMatches(targetName),
        });
      }
    }

    return list;
  }, [rosterNames, accounts]);

  const effectiveTargetName = useCustomName
    ? customNameInput.trim()
    : selectedName.trim();

  const matchingAccounts = useMemo(() => {
    if (!effectiveTargetName) return [];
    const targetLower = effectiveTargetName.toLowerCase();
    return accounts.filter(
      (a) =>
        a.studentName.toLowerCase() === targetLower ||
        a.displayName.toLowerCase() === targetLower
    );
  }, [accounts, effectiveTargetName]);

  const matchedExistingAccount = useMemo(() => {
    if (matchingAccounts.length === 0) return null;
    return (
      matchingAccounts.find((a) => a.id === selectedAccountId) ||
      matchingAccounts[0]
    );
  }, [matchingAccounts, selectedAccountId]);

  const lockedRemainingSec = matchedExistingAccount
    ? Math.max(
        0,
        Math.ceil((matchedExistingAccount.lockedUntil - nowTs) / 1000)
      )
    : 0;

  const suggestUniqueProfileLabel = (baseName: string): string => {
    const clean = baseName.trim();
    const isTaken = (candidate: string) =>
      accounts.some(
        (a) => a.displayName.toLowerCase() === candidate.toLowerCase()
      );
    if (!isTaken(clean)) return clean;
    const alt = `${clean} (мой)`;
    if (!isTaken(alt)) return alt;
    let n = 2;
    while (isTaken(`${clean} (${n})`)) n++;
    return `${clean} (${n})`;
  };

  const handleSelectStudent = (name: string) => {
    setUseCustomName(false);
    setSelectedName(name);
    setForceCreateNew(false);
    const firstMatch = accounts.find(
      (a) =>
        a.studentName.toLowerCase() === name.toLowerCase() ||
        a.displayName.toLowerCase() === name.toLowerCase()
    );
    setSelectedAccountId(firstMatch?.id || '');
    setProfileLoginDraft(suggestUniqueProfileLabel(name));
    setLoginCode('');
    setLoginError(null);
    setNewCode('');
    setConfirmCode('');
    setSecretHint('');
    setCreateError(null);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedExistingAccount) return;
    setIsUnlocking(true);
    setLoginError(null);
    const res = await verifyStudentAccountPin(
      matchedExistingAccount.id,
      loginCode
    );
    setIsUnlocking(false);
    setAccounts(loadStudentAccounts());

    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    setLoginCode('');
    onAccountUnlocked(res.account);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (effectiveTargetName.length < 2) {
      setCreateError('Выберите себя из списка или введите имя (минимум 2 буквы).');
      return;
    }
    const desiredLogin = (profileLoginDraft || effectiveTargetName).trim();
    if (desiredLogin.length < 2) {
      setCreateError('Укажите название / логин вашего профиля (минимум 2 символа).');
      return;
    }
    if (newCode.trim().length < 4) {
      setCreateError(
        'Придумайте личный секретный код или слово минимум из 4 символов.'
      );
      return;
    }
    if (newCode.trim() !== confirmCode.trim()) {
      setCreateError('Коды не совпадают. Проверьте ввод ещё раз.');
      return;
    }

    setIsCreating(true);
    const res = await createStudentAccount({
      displayName: desiredLogin,
      studentName: effectiveTargetName,
      secretCode: newCode.trim(),
      secretHint: secretHint.trim() || undefined,
      avatarColor,
      requirePinOnOpen,
    });
    setIsCreating(false);

    if (!res.ok) {
      setCreateError(res.error);
      return;
    }

    setAccounts(loadStudentAccounts());
    setForceCreateNew(false);
    setNewCode('');
    setConfirmCode('');
    setSecretHint('');
    onAccountUnlocked(res.account);
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    setPinChangeMsg(null);
    if (nextPinDraft.trim().length < 4) {
      setPinChangeMsg({
        ok: false,
        text: 'Новый код должен быть минимум из 4 символов.',
      });
      return;
    }
    if (nextPinDraft.trim() !== confirmNextPinDraft.trim()) {
      setPinChangeMsg({ ok: false, text: 'Новые коды не совпадают.' });
      return;
    }
    const res = await changeStudentAccountPin(
      activeAccount.id,
      currentPinDraft,
      nextPinDraft,
      nextHintDraft
    );
    if (!res.ok) {
      setPinChangeMsg({ ok: false, text: res.error });
      return;
    }
    setAccounts(loadStudentAccounts());
    onAccountUpdated(res.account);
    setCurrentPinDraft('');
    setNextPinDraft('');
    setConfirmNextPinDraft('');
    setPinChangeMsg({ ok: true, text: 'Секретный код и подсказка обновлены!' });
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    setDeleteError(null);
    const res = await deleteStudentAccount(activeAccount.id, deleteCodeInput);
    if (!res.ok) {
      setDeleteError(res.error);
      return;
    }
    setAccounts(loadStudentAccounts());
    setShowDeletePanel(false);
    setDeleteCodeInput('');
    onAccountDeleted();
  };

  if (activeAccount) {
    const style =
      SUBJECT_COLOR_PRESETS[activeAccount.avatarColor] ||
      SUBJECT_COLOR_PRESETS.gold;
    const initial = activeAccount.displayName.slice(0, 1).toUpperCase();

    return (
      <div className="pt-6 space-y-6">
        {/* Logged-in Account Overview */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#E5F6FE] via-[#FFFDF5] to-[#FEF9C3]/60 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-[#1D4ED8]/40 dark:border-slate-700 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-12 h-12 rounded-2xl border-b-2 font-display font-black text-xl flex items-center justify-center shrink-0 ${style.bg} ${style.text} ${style.border}`}
              >
                {initial}
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#166534] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-[#2BB656]/40">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Локальный аккаунт открыт
                </div>
                <h3 className="mt-1 font-display font-black text-lg sm:text-xl text-[#0E2954] dark:text-white truncate">
                  {activeAccount.displayName}
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-300">
                  Личные ДЗ, ссылки на уроки, темы и отметка в журнале сохраняются отдельно только в этом профиле.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAccounts(loadStudentAccounts());
                onLockAccount();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-black bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              Выйти / Сменить ученика
            </button>
          </div>

          {profileToast && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCFCE7] text-[#166534] border border-[#2BB656] text-xs font-bold">
              <Check className="w-3.5 h-3.5" />
              {profileToast}
            </div>
          )}
        </div>

        {/* Profile Preferences & Auto-Lock */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-4">
          <h4 className="font-display font-extrabold text-base text-[#0E2954] dark:text-white">
            Настройки вашего профиля
          </h4>

          <div>
            <label className="block text-xs font-bold text-[#475569] dark:text-slate-300 mb-2">
              Цвет значка профиля
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCOUNT_AVATAR_COLORS.map((cKey) => {
                const st = SUBJECT_COLOR_PRESETS[cKey];
                const isSelected = activeAccount.avatarColor === cKey;
                return (
                  <button
                    key={cKey}
                    type="button"
                    onClick={() => {
                      const upd = updateStudentAccountProfile(
                        activeAccount.id,
                        { avatarColor: cKey }
                      );
                      if (upd) {
                        onAccountUpdated(upd);
                        setProfileToast('Цвет профиля обновлён');
                        window.setTimeout(() => setProfileToast(null), 1800);
                      }
                    }}
                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                      isSelected
                        ? 'border-[#0E2954] dark:border-white scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: st.accentHex }}
                    aria-label={st.label}
                  >
                    {isSelected && <Check className="w-4 h-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={activeAccount.requirePinOnOpen}
              onChange={(e) => {
                const upd = updateStudentAccountProfile(activeAccount.id, {
                  requirePinOnOpen: e.target.checked,
                });
                if (upd) {
                  onAccountUpdated(upd);
                  setProfileToast(
                    e.target.checked
                      ? 'Включён автовыход при закрытии сайта'
                      : 'Устройство запомнит ваш вход'
                  );
                  window.setTimeout(() => setProfileToast(null), 2200);
                }
              }}
              className="mt-0.5 w-4 h-4 accent-[#1D4ED8] cursor-pointer shrink-0"
            />
            <span className="text-xs text-[#0E2954] dark:text-slate-200 leading-relaxed">
              <strong>
                Выходить из аккаунта автоматически при обновлении/закрытии сайта
              </strong>
              <br />
              <span className="text-[#475569] dark:text-slate-400">
                Полезно на общем планшете или школьном компьютере — другие ученики не смогут увидеть ваши ДЗ. Если это ваш личный телефон, можно снять галочку.
              </span>
            </span>
          </label>
        </div>

        {/* Change Secret Code */}
        <form
          onSubmit={handleChangePinSubmit}
          className="p-4 sm:p-5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-extrabold text-base text-[#0E2954] dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
              Сменить секретный код / слово
            </h4>
            <button
              type="button"
              onClick={() => setShowChangePins((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] dark:text-sky-300 cursor-pointer"
            >
              {showChangePins ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  Скрыть
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  Показать
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type={showChangePins ? 'text' : 'password'}
              value={currentPinDraft}
              onChange={(e) => setCurrentPinDraft(e.target.value)}
              placeholder="Текущий код или слово"
              autoComplete="current-password"
              className="px-3.5 py-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
            <input
              type="text"
              value={nextHintDraft}
              onChange={(e) => setNextHintDraft(e.target.value)}
              placeholder="Подсказка (необязательно)"
              className="px-3.5 py-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
            <input
              type={showChangePins ? 'text' : 'password'}
              value={nextPinDraft}
              onChange={(e) => setNextPinDraft(e.target.value)}
              placeholder="Новый код (от 4 символов)"
              autoComplete="new-password"
              className="px-3.5 py-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
            <input
              type={showChangePins ? 'text' : 'password'}
              value={confirmNextPinDraft}
              onChange={(e) => setConfirmNextPinDraft(e.target.value)}
              placeholder="Повторите новый код"
              autoComplete="new-password"
              className="px-3.5 py-2.5 text-xs sm:text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {pinChangeMsg && (
            <p
              className={`text-xs font-bold ${
                pinChangeMsg.ok ? 'text-[#166534]' : 'text-[#DC2626]'
              }`}
            >
              {pinChangeMsg.text}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#1D4ED8] text-white rounded-xl hover:opacity-90 cursor-pointer"
          >
            Обновить код
          </button>
        </form>

        {/* Delete Account */}
        <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
          {!showDeletePanel ? (
            <button
              type="button"
              onClick={() => {
                setShowDeletePanel(true);
                setDeleteError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-[#FCA5A5] text-[#DC2626] rounded-xl hover:bg-[#FEF2F2] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Удалить этот локальный аккаунт
            </button>
          ) : (
            <form
              onSubmit={handleDeleteSubmit}
              className="p-4 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/30 border border-[#FCA5A5] space-y-3"
            >
              <div className="text-xs font-bold text-[#991B1B] dark:text-red-300">
                Удалятся ваши личные ДЗ и настройки на этом устройстве. Введите ваш секретный код для подтверждения:
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={deleteCodeInput}
                  onChange={(e) => setDeleteCodeInput(e.target.value)}
                  placeholder="Ваш текущий код..."
                  className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-[#FCA5A5] rounded-xl text-[#0E2954] dark:text-white focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-bold bg-[#DC2626] text-white rounded-xl cursor-pointer"
                  >
                    Удалить навсегда
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeletePanel(false);
                      setDeleteCodeInput('');
                    }}
                    className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 text-[#475569] dark:text-slate-300 rounded-xl cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>
              </div>
              {deleteError && (
                <p className="text-xs font-bold text-[#DC2626]">{deleteError}</p>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6 space-y-6">
      {/* Friendly Explanation Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#E5F6FE] via-[#FFFDF5] to-[#FEF9C3]/60 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 border-2 border-[#1D4ED8]/40 dark:border-slate-700 space-y-2">
        <h3 className="font-display font-black text-lg text-[#0E2954] dark:text-white flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-[#1D4ED8] dark:text-sky-300 shrink-0" />
          Вход в локальный аккаунт ученика 5М
        </h3>
        <p className="text-xs sm:text-sm text-[#334E7B] dark:text-slate-300 leading-relaxed">
          Выберите <strong>себя</strong> из списка учеников ниже и придумайте личный секретный код или слово. Расписание, Журнал и Топ класса всегда открываются без паролей — вход защищает только ваши личные ДЗ, ссылки и оформление.
        </p>
        <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400">
          Аккаунт хранится только в вашем браузере на этом устройстве: одноклассники на своих телефонах не смогут занять ваше имя. А если кто-то в шутку занял имя на общем компьютере, вы всё равно сможете создать свой отдельный профиль с личным логином.
        </p>
      </div>

      {/* Step 1: Pick Student from Class 5M */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display font-extrabold text-sm sm:text-base text-[#0E2954] dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
            1. Выберите себя из класса 5М
          </h4>
          <button
            type="button"
            onClick={() => {
              setUseCustomName((v) => !v);
              setForceCreateNew(false);
              setLoginError(null);
              setCreateError(null);
            }}
            className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer"
          >
            {useCustomName
              ? 'Выбрать из списка 5М'
              : 'Меня нет в списке — ввести имя вручную'}
          </button>
        </div>

        {!useCustomName ? (
          isLoadingRoster && combinedStudents.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/60 border border-[#DCE8F5] dark:border-slate-700 text-xs font-semibold text-[#475569] dark:text-slate-300">
              Загружаем список учеников 5М из журнала...
            </div>
          ) : combinedStudents.length > 0 ? (
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2">
              {combinedStudents.map(({ name, accounts: studentAccs }) => {
                const isSelected = selectedName === name;
                const primaryAcc = studentAccs[0] || null;
                const style = primaryAcc
                  ? SUBJECT_COLOR_PRESETS[primaryAcc.avatarColor] ||
                    SUBJECT_COLOR_PRESETS.gold
                  : null;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleSelectStudent(name)}
                    className={`flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954] shadow-xs'
                        : 'bg-[#F8FBFE] dark:bg-slate-800/70 border-[#DCE8F5] dark:border-slate-700 text-[#0E2954] dark:text-white hover:border-[#1D4ED8]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {style ? (
                        <span
                          className={`w-7 h-7 rounded-lg font-display font-black text-xs flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                        >
                          {name.slice(0, 1).toUpperCase()}
                        </span>
                      ) : (
                        <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-600 font-display font-bold text-xs flex items-center justify-center shrink-0 text-[#475569] dark:text-slate-300">
                          {name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="text-xs sm:text-sm font-bold truncate">
                        {name}
                      </span>
                    </div>

                    {studentAccs.length > 0 ? (
                      <span
                        title="Есть локальный профиль с кодом"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/85 dark:bg-slate-900/80 text-[10px] font-extrabold text-[#166534] dark:text-emerald-300 shrink-0"
                      >
                        <Lock className="w-3 h-3" />
                        {studentAccs.length > 1 ? studentAccs.length : ''}
                      </span>
                    ) : (
                      <span
                        title="Создать новый профиль"
                        className="text-[10px] font-bold text-[#64748B] dark:text-slate-400 shrink-0"
                      >
                        +
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border border-[#DCE8F5] dark:border-slate-700 space-y-2">
              <p className="text-xs text-[#475569] dark:text-slate-300">
                Список из таблицы сейчас не загрузился. Введите своё имя вручную:
              </p>
              <input
                type="text"
                value={customNameInput}
                onChange={(e) => {
                  setUseCustomName(true);
                  setCustomNameInput(e.target.value);
                  setProfileLoginDraft(
                    suggestUniqueProfileLabel(e.target.value)
                  );
                }}
                placeholder="Например: Мухаммад"
                className="w-full px-3.5 py-2.5 text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          )
        ) : (
          <input
            type="text"
            value={customNameInput}
            onChange={(e) => {
              setCustomNameInput(e.target.value);
              setProfileLoginDraft(suggestUniqueProfileLabel(e.target.value));
            }}
            placeholder="Введите ваше имя или фамилию..."
            autoFocus
            className="w-full px-3.5 py-2.5 text-sm font-medium text-[#0E2954] dark:text-white bg-[#FFFDF8] dark:bg-slate-800 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
          />
        )}
      </div>

      {/* Step 2: Unlock Existing OR Create New Account */}
      {effectiveTargetName && matchedExistingAccount && !forceCreateNew && (
        <form
          onSubmit={handleUnlockSubmit}
          className="p-4 sm:p-5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#1D4ED8]/45 dark:border-slate-700 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-display font-black text-base text-[#0E2954] dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                2. Вход в профиль «{matchedExistingAccount.displayName}»
              </h4>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5">
                Введите ваш секретный код или слово, чтобы открыть свой профиль.
              </p>
            </div>
            {lockedRemainingSec > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-[#FEF2F2] text-[#DC2626] font-mono-tabular text-xs font-bold shrink-0">
                Пауза {lockedRemainingSec}с
              </span>
            )}
          </div>

          {matchingAccounts.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#475569] dark:text-slate-300">
                На этом устройстве несколько профилей для «{effectiveTargetName}» — выберите свой:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchingAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAccountId(acc.id);
                      setLoginCode('');
                      setLoginError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      matchedExistingAccount.id === acc.id
                        ? 'bg-[#FFE135] border-[#0E2954] text-[#0E2954]'
                        : 'bg-white dark:bg-slate-900 border-[#CBD8E6] dark:border-slate-700 text-[#334E7B] dark:text-slate-300'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    {acc.displayName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedExistingAccount.secretHint && (
            <div className="p-2.5 rounded-xl bg-[#FFF9DB] dark:bg-amber-950/40 border border-[#FFD43B] text-xs text-[#0E2954] dark:text-amber-200 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                Ваша подсказка: <strong>{matchedExistingAccount.secretHint}</strong>
              </span>
            </div>
          )}

          <div className="relative">
            <input
              type={showLoginCode ? 'text' : 'password'}
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value)}
              placeholder="Введите ваш секретный код или слово..."
              autoComplete="current-password"
              disabled={lockedRemainingSec > 0}
              className="w-full pl-3.5 pr-11 py-2.5 text-sm font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border-2 border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8] disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowLoginCode((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0E2954] cursor-pointer"
              aria-label={showLoginCode ? 'Скрыть код' : 'Показать код'}
            >
              {showLoginCode ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {loginError && (
            <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-bold text-[#991B1B]">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={isUnlocking || lockedRemainingSec > 0}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-black bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isUnlocking ? 'Открываем...' : 'Войти в мой аккаунт'}
          </button>

          {/* Anti-prank bypass: nobody can lock someone else out of their name */}
          <div className="pt-3 border-t border-[#DCE8F5] dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-xs text-[#475569] dark:text-slate-300">
              Кто-то другой создал профиль под вашим именем или вы забыли старый?
            </span>
            <button
              type="button"
              onClick={() => {
                setForceCreateNew(true);
                setProfileLoginDraft(suggestUniqueProfileLabel(effectiveTargetName));
                setCreateError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white dark:bg-slate-900 border border-[#1D4ED8]/45 text-[#1D4ED8] dark:text-sky-300 rounded-xl hover:bg-[#E5F6FE] dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Создать свой отдельный профиль
            </button>
          </div>
        </form>
      )}

      {effectiveTargetName && (!matchedExistingAccount || forceCreateNew) && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-4 sm:p-5 rounded-2xl bg-[#F8FBFE] dark:bg-slate-800/70 border-2 border-[#1D4ED8]/45 dark:border-slate-700 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-display font-black text-base text-[#0E2954] dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#1D4ED8] dark:text-sky-300" />
                2. Создать личный профиль: «{effectiveTargetName}»
              </h4>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5">
                Чтобы другие ученики не смогли зайти к вам на этом устройстве, задайте свой логин профиля и секретный код.
              </p>
            </div>
            {matchedExistingAccount && forceCreateNew && (
              <button
                type="button"
                onClick={() => setForceCreateNew(false)}
                className="text-xs font-bold text-[#1D4ED8] dark:text-sky-300 hover:underline cursor-pointer"
              >
                ← Вернуться ко входу
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1">
              Название / логин профиля на этом устройстве
            </label>
            <input
              type="text"
              value={profileLoginDraft}
              onChange={(e) => setProfileLoginDraft(e.target.value)}
              placeholder={`Например: ${effectiveTargetName} (мой)`}
              className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
            <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
              Оценки в Журнале всё равно будут загружаться для ученика «{effectiveTargetName}», даже если у профиля свой логин.
            </p>
          </div>

          {accounts.length === 0 && (
            <div className="p-2.5 rounded-xl bg-[#E5F6FE] dark:bg-sky-950/50 border border-[#1D4ED8]/30 text-xs text-[#0E2954] dark:text-sky-200">
              Если вы уже добавляли задания или ссылки на этом устройстве, они автоматически сохранятся в ваш новый аккаунт.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1">
                Секретный код или слово (от 4 символов)
              </label>
              <div className="relative">
                <input
                  type={showNewCode ? 'text' : 'password'}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Например: 2015 или тайное слово"
                  autoComplete="new-password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewCode((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#0E2954] cursor-pointer"
                  aria-label={showNewCode ? 'Скрыть' : 'Показать'}
                >
                  {showNewCode ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1">
                Повторите код или слово
              </label>
              <input
                type={showNewCode ? 'text' : 'password'}
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                placeholder="Введите ещё раз"
                autoComplete="new-password"
                className="w-full px-3.5 py-2.5 text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1">
              Подсказка для себя (необязательно — если забудете код)
            </label>
            <input
              type="text"
              value={secretHint}
              onChange={(e) => setSecretHint(e.target.value)}
              placeholder="Например: год рождения, имя кота или любимый предмет"
              className="w-full px-3.5 py-2 text-xs sm:text-sm text-[#0E2954] dark:text-white bg-white dark:bg-slate-900 border border-[#CBD8E6] dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0E2954] dark:text-slate-200 mb-1.5">
              Цвет значка
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCOUNT_AVATAR_COLORS.map((cKey) => {
                const st = SUBJECT_COLOR_PRESETS[cKey];
                const active = avatarColor === cKey;
                return (
                  <button
                    key={cKey}
                    type="button"
                    onClick={() => setAvatarColor(cKey)}
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                      active
                        ? 'border-[#0E2954] dark:border-white scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: st.accentHex }}
                    aria-label={st.label}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#DCE8F5] dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={requirePinOnOpen}
              onChange={(e) => setRequirePinOnOpen(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#1D4ED8] cursor-pointer shrink-0"
            />
            <span className="text-xs text-[#0E2954] dark:text-slate-200 leading-snug">
              <strong>Выходить при закрытии сайта</strong> (если устройством пользуются несколько человек; для личного телефона можно снять галочку).
            </span>
          </label>

          {createError && (
            <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-bold text-[#991B1B]">
              {createError}
            </div>
          )}

          <button
            type="submit"
            disabled={isCreating}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-black bg-[#FFE135] border-2 border-[#0E2954] text-[#0E2954] rounded-xl hover:brightness-95 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isCreating ? 'Создаём профиль...' : 'Создать мой аккаунт и войти'}
          </button>
        </form>
      )}
    </div>
  );
};

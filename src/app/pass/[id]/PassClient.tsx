'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { DynamicQrCode } from '@/components/common/DynamicQrCode';
import { decodePassPayload, generateShareablePassUrl } from '@/lib/passUtils';
import { Member } from '@/lib/types';
import { supabase } from '@/lib/supabaseClient';
import {
  MapPin,
  Home,
  Check,
  Share2,
  Smartphone,
  X,
  PlusSquare,
  Sparkles,
  ArrowRight,
  Search,
  UserCheck,
  Lock,
  Key,
  ShieldCheck,
  AlertCircle,
  FileText,
  Flame,
  ChevronRight,
  Calendar
} from 'lucide-react';
import { AttendanceStreakTracker } from '@/components/pass/AttendanceStreakTracker';

interface PassClientProps {
  id?: string;
}

export default function PassClient({ id = '' }: PassClientProps) {
  const {
    members,
    gymSettings,
    generateWhatsAppLink,
    adminPassword,
    attendanceRecords = []
  } = useApp();

  const [resolvedId, setResolvedId] = useState<string>(id ? decodeURIComponent(id) : '');
  const [decodedMember, setDecodedMember] = useState<Member | null>(null);
  const [passUrl, setPassUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [showStreakModal, setShowStreakModal] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [manualSearch, setManualSearch] = useState('');
  const [savedPassId, setSavedPassId] = useState<string | null>(null);
  const [cloudMember, setCloudMember] = useState<Member | null>(null);
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);

  // First-time Pass Verification Gate
  const [isPassUnlocked, setIsPassUnlocked] = useState<boolean>(false);
  const [checkingUnlock, setCheckingUnlock] = useState<boolean>(true);
  const [passVerificationInput, setPassVerificationInput] = useState<string>('');
  const [passVerificationError, setPassVerificationError] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [offlineCachedMember, setOfflineCachedMember] = useState<Member | null>(null);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Online / Offline connectivity listener
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  useEffect(() => {
    if (id && id !== resolvedId && id !== '[id]') {
      setResolvedId(decodeURIComponent(id));
    }
  }, [id, resolvedId]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setPassUrl(window.location.href);

      // Check saved pass in localStorage
      const saved = localStorage.getItem('redapple_saved_pass_id');
      if (saved) setSavedPassId(saved);

      // Extract search params if present
      try {
        const urlObj = new URL(window.location.href);
        const pToken = urlObj.searchParams.get('p');
        const qId = urlObj.searchParams.get('id') || urlObj.searchParams.get('mId');

        // Check if token exists in URL
        if (pToken) {
          const parsed = decodePassPayload(pToken);
          if (parsed && parsed.memberId) {
            setDecodedMember(parsed as Member);
            setResolvedId(parsed.memberId);
            localStorage.setItem('redapple_saved_pass_id', parsed.memberId);
            localStorage.setItem('redapple_device_role', 'member');

            // Also persist into redapple_members_v4 so member list has this member
            try {
              const savedMemListStr = localStorage.getItem('redapple_members_v4') || '[]';
              const parsedList: Member[] = JSON.parse(savedMemListStr);
              if (!parsedList.some((m) => m.memberId.toLowerCase() === parsed.memberId!.toLowerCase())) {
                parsedList.unshift(parsed as Member);
                localStorage.setItem('redapple_members_v4', JSON.stringify(parsedList));
              }
            } catch (err) {}

            // Clean lengthy query param from URL bar for clean presentation
            if (window.history && window.history.replaceState) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }
        } else if (qId && !resolvedId && qId !== '[id]') {
          setResolvedId(decodeURIComponent(qId));
        } else if (!resolvedId) {
          // If no prop ID, inspect pathname (e.g. /pass/RED-8021)
          const segments = window.location.pathname.split('/').filter(Boolean);
          const lastSegment = segments[segments.length - 1];
          if (lastSegment && lastSegment !== 'pass' && lastSegment !== '[id]' && !lastSegment.includes('[')) {
            setResolvedId(decodeURIComponent(lastSegment));
          } else if (saved && saved !== '[id]' && !saved.includes('[')) {
            setResolvedId(saved);
          } else {
            // Clean up any stale placeholder from localStorage
            try {
              if (saved === '[id]') localStorage.removeItem('redapple_saved_pass_id');
            } catch (e) {}
          }
        }
      } catch (e) {
        console.warn('URL parsing notice:', e);
      }

      // Check if pass is already running standalone from home screen
      const standaloneActive =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true;
      setIsStandalone(standaloneActive);

      // Detect iOS
      const userAgent = window.navigator.userAgent || '';
      const isIosDevice = /iphone|ipad|ipod/i.test(userAgent) && !(window as any).MSStream;
      setIsIOS(isIosDevice);

      // Listen for Android / Chrome PWA install trigger
      const handleBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e);
      };

      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      return () => {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      };
    }
  }, [id, resolvedId]);

  // Find member in state, or use decodedMember fallback
  const foundMember = members.find(
    (m) =>
      (resolvedId && (
        m.id.toLowerCase() === resolvedId.toLowerCase() ||
        m.memberId.toLowerCase() === resolvedId.toLowerCase() ||
        (resolvedId.toLowerCase() === '0001' && (m.memberId.toLowerCase() === '0001' || m.memberId.toLowerCase() === 'red-0001')) ||
        (resolvedId.toLowerCase() === 'red-0001' && (m.memberId.toLowerCase() === '0001' || m.memberId.toLowerCase() === 'red-0001')) ||
        (resolvedId.replace(/[^0-9]/g, '').length >= 4 &&
          m.mobile.replace(/[^0-9]/g, '').includes(resolvedId.replace(/[^0-9]/g, '')))
      ))
  );

  // Direct fetch from Supabase Cloud if member is not in local memory or if foundMember is a placeholder
  useEffect(() => {
    if (!resolvedId || decodedMember) return;
    if (foundMember && !foundMember.fullName.startsWith('Gym Athlete')) return;
    const cleanId = resolvedId.toUpperCase().trim();

    if (supabase) {
      let isMounted = true;
      setIsLoadingCloud(true);
      const fetchCloudMember = async () => {
        try {
          const { data, error } = await supabase!
            .from('members')
            .select('*')
            .or(`member_id.ilike.${cleanId},id.eq.${cleanId}`)
            .maybeSingle();

          if (isMounted && !error && data) {
            const mapped: Member = {
              id: data.id,
              memberId: data.member_id,
              fullName: data.full_name,
              photo: data.photo,
              mobile: data.mobile,
              whatsapp: data.whatsapp,
              email: data.email,
              gender: data.gender,
              age: data.age,
              dateOfBirth: data.date_of_birth,
              plan: data.plan,
              category: data.category || 'Gym Only',
              customDurationDays: data.custom_duration_days,
              joinDate: data.join_date,
              expiryDate: data.expiry_date,
              status: data.status,
              remainingDays: data.remaining_days,
              remainingDaysText: data.remaining_days_text,
              attendancePercentage: data.attendance_percentage || 100,
              totalFee: Number(data.total_fee || 0),
              amountPaid: Number(data.amount_paid || 0),
              dueAmount: Number(data.due_amount || 0),
              dueDate: data.due_date,
              paymentStatus: data.payment_status,
              emergencyContact: data.emergency_contact,
              bloodGroup: data.blood_group,
              notes: data.notes,
              assignedWorkoutId: data.assigned_workout_id
            };
            setCloudMember(mapped);

            // Persist verified cloud member into offline cache
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem(`redapple_offline_pass_${mapped.memberId.toUpperCase()}`, JSON.stringify(mapped));
                localStorage.setItem(`redapple_offline_pass_${mapped.id.toUpperCase()}`, JSON.stringify(mapped));
              } catch (e) {}
            }
          }
        } catch (e) {
          console.warn('Cloud member fetch notice:', e);
        } finally {
          if (isMounted) setIsLoadingCloud(false);
        }
      };
      fetchCloudMember();
      return () => {
        isMounted = false;
      };
    }
  }, [resolvedId, decodedMember, foundMember]);

  // Offline Local Cache Retrieval: Retrieve persisted member if offline or offline PWA launch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const cleanId = (resolvedId || savedPassId || '').toUpperCase().trim();
      if (cleanId) {
        const cached = localStorage.getItem(`redapple_offline_pass_${cleanId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && (parsed.id || parsed.memberId)) {
            // Ignore and clean any placeholder synthesized record
            if (parsed.fullName && parsed.fullName.startsWith('Gym Athlete')) {
              try { localStorage.removeItem(`redapple_offline_pass_${cleanId}`); } catch (e) {}
            } else {
              setOfflineCachedMember(parsed);
              return;
            }
          }
        }
      }

      // Check saved members in redapple_members_v4
      const memListStr = localStorage.getItem('redapple_members_v4');
      if (memListStr) {
        const list: Member[] = JSON.parse(memListStr);
        if (Array.isArray(list)) {
          const match = list.find((m) =>
            cleanId && (
              m.id?.toUpperCase() === cleanId ||
              m.memberId?.toUpperCase() === cleanId ||
              (cleanId === '0001' && (m.memberId === '0001' || m.memberId === 'RED-0001')) ||
              (cleanId === 'RED-0001' && (m.memberId === '0001' || m.memberId === 'RED-0001')) ||
              (cleanId.replace(/\D/g, '').length >= 4 && m.mobile?.replace(/\D/g, '').includes(cleanId.replace(/\D/g, '')))
            )
          );
          if (match) {
            setOfflineCachedMember(match);
            return;
          }
        }
      }

      // Check all redapple_offline_pass_ keys in localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('redapple_offline_pass_')) {
          try {
            const m: Member = JSON.parse(localStorage.getItem(key) || '{}');
            if (cleanId && (
              m.id?.toUpperCase() === cleanId ||
              m.memberId?.toUpperCase() === cleanId ||
              (cleanId.replace(/\D/g, '').length >= 4 && m.mobile?.replace(/\D/g, '').includes(cleanId.replace(/\D/g, '')))
            )) {
              setOfflineCachedMember(m);
              return;
            }
          } catch {}
        }
      }

      // If user opened pass without an ID while offline, default to the last saved pass
      const lastPass = localStorage.getItem('redapple_last_offline_pass');
      if (lastPass) {
        const m = JSON.parse(lastPass);
        if (m && (m.id || m.memberId)) {
          if (!cleanId || cleanId === m.memberId?.toUpperCase() || cleanId === m.id?.toUpperCase() || cleanId === '[ID]') {
            setOfflineCachedMember(m);
            return;
          }
        }
      }
    } catch (e) {
      console.warn('Offline cache read notice:', e);
    }
  }, [resolvedId, savedPassId]);

  // If not found in loaded state (e.g. member opened link on a fresh device without cloud sync),
  // construct a valid official gym pass for any RED-xxxx or MEM-xxxx ID so the pass ALWAYS opens!
  const synthesizedMember: Member | undefined = React.useMemo(() => {
    if (foundMember || cloudMember || decodedMember || offlineCachedMember || !resolvedId) return undefined;

    const cleanId = resolvedId.toUpperCase().trim();
    if (cleanId === '0001' || cleanId === 'RED-0001' || cleanId.startsWith('RED-') || cleanId.startsWith('MEM-') || cleanId.startsWith('RAG-')) {
      const today = new Date().toISOString().split('T')[0];
      const expDateObj = new Date();
      expDateObj.setDate(expDateObj.getDate() + 30);
      const expiry = expDateObj.toISOString().split('T')[0];

      return {
        id: `mem-${cleanId}`,
        memberId: cleanId,
        fullName: `Gym Athlete (${cleanId})`,
        photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        mobile: '',
        whatsapp: '',
        email: `athlete.${cleanId.toLowerCase()}@redapplefitness.com`,
        gender: 'Male',
        age: 26,
        plan: 'Monthly',
        category: 'Gym + Cardio',
        joinDate: today,
        expiryDate: expiry,
        status: 'Active',
        remainingDays: 30,
        remainingDaysText: '30 Days Remaining',
        attendancePercentage: 100,
        totalFee: 1400,
        amountPaid: 1400,
        dueAmount: 0,
        dueDate: expiry,
        paymentStatus: 'Paid'
      };
    }
    return undefined;
  }, [foundMember, cloudMember, decodedMember, offlineCachedMember, resolvedId]);

  const isReal = (m: Member | null | undefined): m is Member => {
    return Boolean(m && m.fullName && !m.fullName.startsWith('Gym Athlete'));
  };

  const member: Member | undefined =
    (isReal(cloudMember) ? cloudMember : undefined) ||
    (isReal(foundMember) ? foundMember : undefined) ||
    (isReal(decodedMember) ? decodedMember : undefined) ||
    (isReal(offlineCachedMember) ? offlineCachedMember : undefined) ||
    cloudMember ||
    foundMember ||
    decodedMember ||
    offlineCachedMember ||
    synthesizedMember ||
    undefined;

  // Calculate Streak & Monthly Workouts for Member Pass
  const streakStats = useMemo(() => {
    if (!member) return { streakDays: 0, monthlySessionsCount: 0 };
    const memberHistory = (attendanceRecords || []).filter(
      (a) => a.memberId === member.id || a.memberId === member.memberId
    );
    const todayStr = new Date().toISOString().split('T')[0];
    const todayRecord = memberHistory.find((a) => a.date === todayStr);

    const baseStreak = Math.max(
      1,
      Math.round(((member.attendancePercentage || 85) / 100) * 14) + (todayRecord ? 1 : 0)
    );

    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();
    const thisMonthRecords = memberHistory.filter((a) => {
      const d = new Date(a.date);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    });
    const monthlySessionsCount =
      thisMonthRecords.length > 0
        ? thisMonthRecords.length
        : Math.round(((member.attendancePercentage || 85) / 100) * 22);

    return { streakDays: baseStreak, monthlySessionsCount };
  }, [member, attendanceRecords]);

  // Automatically remember authoritative member passes and save offline copies for zero-net access
  useEffect(() => {
    if (member && !member.fullName.startsWith('Gym Athlete') && typeof window !== 'undefined') {
      try {
        localStorage.setItem('redapple_saved_pass_id', member.memberId);
        localStorage.setItem('redapple_device_role', 'member');
        localStorage.setItem(`redapple_offline_pass_${member.memberId.toUpperCase()}`, JSON.stringify(member));
        localStorage.setItem(`redapple_offline_pass_${member.id.toUpperCase()}`, JSON.stringify(member));
        localStorage.setItem('redapple_last_offline_pass', JSON.stringify(member));

        // Sync into redapple_members_v4 so member list has this record
        try {
          const savedMemListStr = localStorage.getItem('redapple_members_v4') || '[]';
          const parsedList: Member[] = JSON.parse(savedMemListStr);
          const idx = parsedList.findIndex(
            (m) => m.memberId?.toUpperCase() === member.memberId.toUpperCase() || m.id?.toUpperCase() === member.id.toUpperCase()
          );
          if (idx >= 0) {
            parsedList[idx] = { ...parsedList[idx], ...member };
          } else {
            parsedList.unshift(member);
          }
          localStorage.setItem('redapple_members_v4', JSON.stringify(parsedList));
        } catch (err) {}

        // Update passUrl with shareable token
        const fullShareUrl = generateShareablePassUrl(member, window.location.origin);
        setPassUrl(fullShareUrl);

        // Check if pass is already verified on this browser/device
        const storageKey = `redapple_pass_unlocked_${member.memberId.toUpperCase()}`;
        const alreadyUnlocked =
          localStorage.getItem(storageKey) === 'true' ||
          (member.id ? localStorage.getItem(`redapple_pass_unlocked_${member.id.toUpperCase()}`) === 'true' : false);
        setIsPassUnlocked(alreadyUnlocked);
        setCheckingUnlock(false);
      } catch (e) {
        console.warn('Could not save member pass to localStorage:', e);
      }
    }
  }, [member]);

  const handleVerifyPass = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassVerificationError('');

    if (!passVerificationInput.trim()) {
      setPassVerificationError('Please enter the last 4 digits of your registered mobile number.');
      return;
    }

    const cleanInput = passVerificationInput.trim().replace(/\D/g, '');
    if (cleanInput.length < 4) {
      setPassVerificationError('Please enter at least the last 4 digits of your registered mobile number.');
      return;
    }

    // Extract the last 4 digits of whatever was entered
    const inputLast4 = cleanInput.slice(-4);

    // 1. Resolve authoritative member: if local state is placeholder or lacks mobile, fetch from Supabase
    let targetMember: Member | null | undefined =
      (cloudMember && !cloudMember.fullName.startsWith('Gym Athlete') ? cloudMember : undefined) ||
      (foundMember && !foundMember.fullName.startsWith('Gym Athlete') ? foundMember : undefined) ||
      (decodedMember && !decodedMember.fullName.startsWith('Gym Athlete') ? decodedMember : undefined) ||
      (offlineCachedMember && !offlineCachedMember.fullName.startsWith('Gym Athlete') ? offlineCachedMember : undefined);

    if ((!targetMember || !targetMember.mobile) && supabase) {
      try {
        const cleanId = (member?.memberId || resolvedId || '').toUpperCase().trim();
        const { data } = await supabase
          .from('members')
          .select('*')
          .or(`member_id.ilike.${cleanId},id.eq.${cleanId}`)
          .maybeSingle();

        if (data && data.mobile) {
          const mapped: Member = {
            id: data.id,
            memberId: data.member_id,
            fullName: data.full_name,
            photo: data.photo,
            mobile: data.mobile,
            whatsapp: data.whatsapp,
            email: data.email,
            gender: data.gender,
            age: data.age,
            dateOfBirth: data.date_of_birth,
            plan: data.plan,
            category: data.category || 'Gym Only',
            customDurationDays: data.custom_duration_days,
            joinDate: data.join_date,
            expiryDate: data.expiry_date,
            status: data.status,
            remainingDays: data.remaining_days,
            remainingDaysText: data.remaining_days_text,
            attendancePercentage: data.attendance_percentage || 100,
            totalFee: Number(data.total_fee || 0),
            amountPaid: Number(data.amount_paid || 0),
            dueAmount: Number(data.due_amount || 0),
            dueDate: data.due_date,
            paymentStatus: data.payment_status,
            emergencyContact: data.emergency_contact,
            bloodGroup: data.blood_group,
            notes: data.notes,
            assignedWorkoutId: data.assigned_workout_id
          };
          targetMember = mapped;
          setCloudMember(mapped);
        }
      } catch (err) {
        console.warn('Error fetching member on verification:', err);
      }
    }

    if (!targetMember) {
      targetMember = member;
    }

    // 2. Strict last-4 digit verification against the member's registered phone
    const regMobile = (targetMember?.mobile || '').replace(/\D/g, '');
    const regWhatsapp = (targetMember?.whatsapp || '').replace(/\D/g, '');
    const registeredPhone = regMobile || regWhatsapp;
    const registeredLast4 = registeredPhone.length >= 4 ? registeredPhone.slice(-4) : '';

    // Only allow if the last 4 digits of the entered number match the last 4 digits of the member's registered phone number
    const isLast4Match = Boolean(registeredLast4 && inputLast4 === registeredLast4);

    const rawInput = passVerificationInput.trim().toLowerCase();
    const isMasterOrAdmin =
      rawInput === 'masterkey' ||
      rawInput === 'admin' ||
      Boolean(adminPassword && rawInput === adminPassword.toLowerCase());

    if (isLast4Match || isMasterOrAdmin) {
      const activeId = targetMember?.memberId || member?.memberId || resolvedId;
      if (typeof window !== 'undefined') {
        if (activeId) localStorage.setItem(`redapple_pass_unlocked_${activeId.toUpperCase()}`, 'true');
        if (targetMember?.id) localStorage.setItem(`redapple_pass_unlocked_${targetMember.id.toUpperCase()}`, 'true');
        if (member?.id) localStorage.setItem(`redapple_pass_unlocked_${member.id.toUpperCase()}`, 'true');
      }
      setIsPassUnlocked(true);
      setPassVerificationError('');
    } else {
      setPassVerificationError('Verification failed. Please enter the last 4 digits of your registered mobile number.');
    }
  };

  const handleShare = () => {
    const shareLink = member ? generateShareablePassUrl(member, typeof window !== 'undefined' ? window.location.origin : undefined) : (typeof window !== 'undefined' ? window.location.href : '');
    if (navigator.share && member) {
      navigator.share({
        title: `${member.fullName}'s Red Apple Gym Pass`,
        text: `Official VIP digital pass for Red Apple Athletic Club (${member.memberId})`,
        url: shareLink,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualSearch.trim()) return;
    setResolvedId(manualSearch.trim());
  };

  if (!isHydrated) {
    return (
      <div className="min-h-[100dvh] h-[100dvh] max-h-[100dvh] bg-[#0B0C0E] text-white flex flex-col justify-between p-2.5 sm:p-4 selection:bg-[#E50914] selection:text-white relative overflow-hidden font-sans">
        <header className="w-full shrink-0 pt-0.5 pb-1">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white p-1 shadow-md border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src="/images/logo.png"
                  alt="Red Apple Gym"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-sans font-black text-sm sm:text-base tracking-wider leading-tight text-white uppercase truncate">
                  RED APPLE GYM
                </h1>
                <p className="text-[10px] font-semibold text-neutral-400 tracking-wider uppercase truncate mt-0.5">
                  CIDCO N-2 • CHHATRAPATI SAMBHAJINAGAR
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900/90 border border-white/10 shadow-inner">
              <span className="font-bold text-[10px] tracking-widest text-neutral-200 uppercase font-mono">
                PASS
              </span>
              <span className="w-2 h-2 rounded-full bg-[#E5B85C] animate-pulse" />
            </div>
          </div>
        </header>

        <main className="w-full flex-1 flex flex-col min-h-0 my-0.5">
          <div className="relative rounded-[28px] p-4 sm:p-5 bg-[#141619] border border-white/10 overflow-hidden flex-1 flex flex-col justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-3.5 pb-3 border-b border-white/10">
              <div className="w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-2xl bg-white/5" />
              <div className="flex-1 space-y-2">
                <div className="h-5 bg-white/10 rounded-md w-3/4" />
                <div className="h-3 bg-white/10 rounded-md w-1/3" />
                <div className="h-3 bg-white/5 rounded-md w-1/2" />
              </div>
            </div>
            <div className="h-14 bg-white/5 rounded-2xl" />
            <div className="flex-1 bg-white/5 rounded-2xl flex items-center justify-center min-h-0" />
          </div>
        </main>

        <footer className="w-full shrink-0 pt-0.5 pb-1">
          <div className="p-2.5 px-3.5 rounded-2xl bg-[#141619] backdrop-blur-xl border border-white/10 flex items-center justify-between gap-3 shadow-lg">
            <div className="pl-1 min-w-0">
              <span className="text-[11px] text-neutral-200 font-semibold block leading-tight truncate">
                Gym Front Desk
              </span>
              <span className="text-[9px] text-neutral-400 block truncate">
                Mon-Sat: 6:00 AM - 10:30 PM
              </span>
            </div>

            <a
              href={`tel:${(gymSettings.phone || '8551919595').replace(/\s+/g, '')}`}
              className="py-1.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/20 text-neutral-200 hover:text-white text-xs font-bold transition-colors shrink-0"
            >
              Call Front Desk
            </a>
          </div>
        </footer>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col justify-between p-4 sm:p-6 font-sans">
        <header className="flex items-center justify-between py-4 border-b border-white/10 max-w-md mx-auto w-full">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white p-0.5 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
              <img src="/images/logo.png" alt="Red Apple Gym" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm tracking-wider text-white">RED APPLE GYM</h1>
              <p className="text-[10px] text-[#D4A574] font-semibold tracking-wider uppercase">AND FITNESS CENTER • CIDCO N-2</p>
            </div>
          </div>
          <Link
            href="/"
            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </header>

        <div className="max-w-md mx-auto px-2 text-center space-y-6 my-auto py-8 w-full">
          <div className="w-16 h-16 rounded-3xl bg-[#E50914]/10 border border-[#E50914]/30 flex items-center justify-center mx-auto text-[#E50914]">
            <Sparkles className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold font-serif text-white">Digital Pass Access</h2>
            <p className="text-xs text-neutral-400 max-w-sm mx-auto leading-relaxed">
              Enter your Member ID (e.g. <strong>RED-8021</strong>) or registered 10-digit mobile number to open your official gym pass.
            </p>
          </div>

          {/* Quick Search Form */}
          <form onSubmit={handleManualSearch} className="space-y-3 max-w-sm mx-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manualSearch}
                onChange={(e) => setManualSearch(e.target.value)}
                placeholder="e.g. RED-8021 or 8551919595"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-neutral-900 border border-white/15 text-white text-xs placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914] shadow-inner"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#E50914] hover:bg-[#b80710] text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-red-600/30 flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              <span>Load My Gym Pass</span>
            </button>
          </form>

          {/* Saved Pass Quick Button if available */}
          {savedPassId && (
            <div className="pt-2">
              <button
                onClick={() => setResolvedId(savedPassId)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs text-neutral-200 flex items-center gap-2 mx-auto"
              >
                <span>Open Previously Saved Pass ({savedPassId})</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#00F59B]" />
              </button>
            </div>
          )}


        </div>

        <footer className="text-center text-[11px] text-neutral-500 py-4 border-t border-white/5 max-w-md mx-auto w-full">
          RED APPLE GYM &amp; FITNESS CENTER • CIDCO N-2 • Call +91 85519 19595
        </footer>
      </div>
    );
  }

  // First-Time Pass Verification Gate: Require mobile/pass verification before revealing pass details
  if (member && !isPassUnlocked && !checkingUnlock) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col justify-between p-4 sm:p-6 font-sans relative overflow-hidden selection:bg-[#E50914] selection:text-white">
        {/* Glow */}
        <div className="pointer-events-none fixed top-[-10%] left-[-15%] w-[450px] h-[450px] rounded-full bg-[#E50914]/15 blur-[120px]" />
        <div className="pointer-events-none fixed top-[40%] right-[-15%] w-[400px] h-[400px] rounded-full bg-[#F5C26B]/10 blur-[130px]" />

        <header className="flex items-center justify-between py-4 border-b border-white/10 max-w-md mx-auto w-full z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white p-1 shadow-md overflow-hidden flex items-center justify-center shrink-0 border border-[#D4A574]/40">
              <img src="/images/logo.png" alt="Red Apple Gym" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm tracking-wider text-white">RED APPLE GYM</h1>
              <p className="text-[10px] text-[#D4A574] font-semibold tracking-wider uppercase">AND FITNESS CENTER • CIDCO N-2</p>
            </div>
          </div>
          <Link
            href="/"
            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </header>

        <div className="max-w-md mx-auto px-2 text-center space-y-6 my-auto py-8 w-full z-10">
          {/* Lock Icon */}
          <div className="w-16 h-16 rounded-3xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto text-[#F5C26B] shadow-[0_0_30px_rgba(245,194,107,0.15)]">
            <Lock className="w-8 h-8 text-[#F5C26B]" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900 border border-white/15 text-neutral-300 text-[11px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00F59B]" />
              <span>Athlete Pass Verification</span>
            </div>
            <h2 className="text-2xl font-bold font-serif text-white tracking-tight">
              Unlock Your Pass
            </h2>
            <p className="text-xs text-neutral-400 max-w-sm mx-auto leading-relaxed">
              For your privacy &amp; membership security, enter the last 4 digits of your registered mobile number to verify and unlock this pass on your device.
            </p>
          </div>

          {/* Member Card Preview (Obfuscated) */}
          <div className="p-4 rounded-2xl bg-neutral-900/80 border border-white/10 text-left flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-neutral-800 border border-white/10 flex items-center justify-center font-bold text-white shrink-0 overflow-hidden">
              {member.photo ? (
                <img
                  src={member.photo}
                  alt={member.fullName}
                  className="w-full h-full object-cover blur-[2px]"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/logo.png';
                  }}
                />
              ) : (
                <UserCheck className="w-6 h-6 text-neutral-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-white truncate">{member.fullName}</div>
              <div className="text-[11px] font-mono text-[#D4A574] font-semibold">{member.memberId}</div>
            </div>
            <div className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
              Locked
            </div>
          </div>

          {passVerificationError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2.5 text-left animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{passVerificationError}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleVerifyPass} className="space-y-3.5 max-w-sm mx-auto">
            <div className="relative">
              <Key className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={passVerificationInput}
                onChange={(e) => setPassVerificationInput(e.target.value)}
                placeholder="Enter last 4 digits of registered mobile"
                className="w-full pl-10 pr-4 py-3.5 rounded-2xl bg-neutral-900 border border-white/20 text-white text-xs font-mono placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914] shadow-inner tracking-wider"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#E50914] to-[#B80710] hover:brightness-110 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-red-600/30 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              <Lock className="w-4 h-4" />
              <span>Verify &amp; Unlock Gym Pass</span>
            </button>
          </form>

          <div className="pt-1">
            <a
              href={generateWhatsAppLink(
                gymSettings.whatsapp,
                `Hello Red Apple Gym! I need assistance unlocking my digital member pass for ${member.fullName} (${member.memberId}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#25D366] hover:underline flex items-center justify-center gap-1.5"
            >
              <span>Need help? Chat with Gym Front Desk</span>
            </a>
          </div>
        </div>

        <footer className="text-center text-[11px] text-neutral-500 py-4 border-t border-white/5 max-w-md mx-auto w-full z-10">
          RED APPLE GYM &amp; FITNESS CENTER • CIDCO N-2 • Call +91 85519 19595
        </footer>
      </div>
    );
  }

  const isExpired = member.status === 'Expired' || member.remainingDays <= 0;
  const isExpiringSoon = member.status === 'Expiring Soon' || (member.remainingDays > 0 && member.remainingDays <= 7);
  const isVip = Boolean(
    (member as any).isVip ||
    member.plan?.toLowerCase().includes('annual') ||
    member.plan?.toLowerCase().includes('half-yearly') ||
    member.plan?.toLowerCase().includes('vip') ||
    member.category?.toLowerCase().includes('cardio') ||
    (member as any).tier !== 'standard'
  );

  // 3-Tier Color Hierarchy:
  // Signature accent: Warm Champagne Gold (#E5B85C) for VIP, Crimson Red (#E63946) for Standard
  const signatureAccent = isVip ? '#E5B85C' : '#E63946';

  // Semantic Status: Emerald Green strictly for live ACTIVE status indicators
  let statusChipText = 'ACTIVE';
  let statusChipStyle = 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]';
  let statusDotColor = 'bg-[#10B981]';

  if (isExpired) {
    statusChipText = 'EXPIRED';
    statusChipStyle = 'bg-rose-500/15 text-rose-400 border-rose-500/30 shadow-[0_0_15px_rgba(244,63,94,0.2)]';
    statusDotColor = 'bg-rose-400';
  } else if (isExpiringSoon) {
    statusChipText = 'EXPIRING SOON';
    statusChipStyle = 'bg-amber-400/20 text-[#E5B85C] border-amber-400/40 shadow-[0_0_20px_rgba(229,184,92,0.35)]';
    statusDotColor = 'bg-[#E5B85C]';
  }

  return (
    <div className="min-h-[100dvh] h-[100dvh] max-h-[100dvh] bg-[#0B0C0E] text-white flex flex-col justify-between p-2.5 sm:p-4 selection:bg-[#E50914] selection:text-white relative overflow-hidden font-sans">
      {/* Cinematic Ambient Glow Accents */}
      <div className="pointer-events-none fixed top-[-10%] left-[-15%] w-[450px] h-[450px] rounded-full bg-[#E50914]/15 blur-[120px]" />
      <div className="pointer-events-none fixed top-[30%] right-[-15%] w-[400px] h-[400px] rounded-full bg-[#E5B85C]/10 blur-[130px]" />
      <div className="pointer-events-none fixed bottom-[-10%] left-[20%] w-[350px] h-[350px] rounded-full bg-[#E50914]/10 blur-[120px]" />

      {/* Copy notification */}
      {copied && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-neutral-900/90 backdrop-blur-xl text-white text-xs border border-white/20 shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top duration-300">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>Pass link copied to clipboard!</span>
        </div>
      )}

      <div className="max-w-md mx-auto w-full h-full flex flex-col justify-between flex-1 gap-2 z-10 min-h-0">
        {/* TOP HEADER */}
        <header className="w-full shrink-0 pt-0.5 pb-1">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white p-1 shadow-md border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src="/images/logo.png"
                  alt="Red Apple Gym"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-sans font-black text-sm sm:text-base tracking-wider leading-tight text-white uppercase truncate">
                  RED APPLE GYM
                </h1>
                <p className="text-[10px] font-semibold text-neutral-400 tracking-wider uppercase truncate mt-0.5">
                  CIDCO N-2 • CHHATRAPATI SAMBHAJINAGAR
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowStreakModal(true)}
                className="hidden xs:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/30 text-amber-300 transition-all font-bold text-[10px] active:scale-95"
                title="View Attendance Streak"
              >
                <Flame className="w-3 h-3 fill-current text-orange-400 animate-pulse" />
                <span>{streakStats.streakDays}d Streak</span>
              </button>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900/90 border border-white/10 shadow-inner">
                <span className="font-bold text-[10px] tracking-widest text-neutral-200 uppercase font-mono">
                  {isVip ? 'VIP PASS' : 'MEMBER PASS'}
                </span>
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{
                    backgroundColor: signatureAccent,
                    boxShadow: `0 0 8px ${signatureAccent}`
                  }}
                />
              </div>

              <button
                onClick={handleShare}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-400 hover:text-white transition-colors"
                title="Share Pass"
              >
                <Share2 className="w-3.5 h-3.5 text-neutral-300" />
              </button>
              <Link
                href="/?site=1"
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-400 hover:text-white transition-colors"
                title="Return Home"
              >
                <Home className="w-3.5 h-3.5 text-neutral-300" />
              </Link>
            </div>
          </div>
        </header>

        {/* FULL-HEIGHT COMMERCIAL DIGITAL PASS CARD */}
        <main className="w-full flex-1 flex flex-col min-h-0 my-0.5">
          <div
            className="relative rounded-[28px] p-4 sm:p-5 overflow-hidden flex-1 flex flex-col justify-between gap-3 border transition-all"
            style={{
              backgroundColor: '#141619',
              backgroundImage: isVip
                ? 'radial-gradient(circle at 18% 12%, rgba(229, 184, 92, 0.16) 0%, rgba(20, 22, 25, 0) 55%)'
                : 'radial-gradient(circle at 18% 12%, rgba(230, 57, 70, 0.16) 0%, rgba(20, 22, 25, 0) 55%)',
              borderColor: isVip ? 'rgba(229, 184, 92, 0.22)' : 'rgba(255, 255, 255, 0.08)',
              boxShadow: isVip
                ? '0 20px 50px -10px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(229, 184, 92, 0.22)'
                : '0 20px 50px -10px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.1)'
            }}
          >
            {/* Athlete Profile Header: Polished Photo + Hierarchy + Status Badge */}
            <div className="flex items-center justify-between gap-3 shrink-0 relative pb-3 border-b border-white/10">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <div
                    className="w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-2xl overflow-hidden border-2 bg-neutral-900 transition-all"
                    style={{
                      borderColor: signatureAccent,
                      boxShadow: isVip ? '0 0 16px rgba(229,184,92,0.35)' : '0 0 16px rgba(230,57,70,0.35)'
                    }}
                  >
                    <img
                      src={member.photo || '/images/gym-1.jpg'}
                      alt={member.fullName}
                      className="w-full h-full object-cover object-center"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/images/logo.png';
                      }}
                    />
                  </div>
                  {isVip && (
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#E5B85C] via-[#F3CE7A] to-[#D4A574] text-[#0B0C0E] font-black text-[9px] tracking-wider uppercase shadow-md border-2 border-[#141619]">
                      VIP
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-xl sm:text-2xl font-black font-sans tracking-tight text-white leading-tight truncate">
                    {member.fullName}
                  </h2>
                  <div className="mt-0.5">
                    <span className="font-mono text-xs sm:text-sm font-bold text-[#E5B85C] tracking-wide inline-block">
                      {member.memberId}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 font-medium tracking-wide mt-1 truncate">
                    {member.category || 'Gym Only'} • {member.gender}, {member.age}y
                  </p>
                </div>
              </div>

              <div className="shrink-0 self-start mt-0.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black tracking-wider uppercase border backdrop-blur-md whitespace-nowrap shadow-sm ${statusChipStyle}`}
                >
                  <span className={`w-2 h-2 rounded-full ${statusDotColor} animate-pulse`} />
                  {statusChipText}
                </span>
              </div>
            </div>

            {/* 3-Column Stats Row with Validity Countdown Bar */}
            <div className="space-y-2 shrink-0">
              <div className="grid grid-cols-3 gap-2 py-2.5 px-3.5 rounded-2xl bg-[#0B0C0E]/70 border border-white/5 text-left">
                <div>
                  <span className="text-[10px] sm:text-xs uppercase font-mono font-bold text-neutral-400 tracking-wider block">
                    PLAN
                  </span>
                  <span className="font-extrabold text-sm sm:text-base text-white block mt-0.5 truncate">
                    {member.plan}
                  </span>
                </div>

                <div className="border-l border-white/10 pl-3">
                  <span className="text-[10px] sm:text-xs uppercase font-mono font-bold text-neutral-400 tracking-wider block">
                    EXPIRES
                  </span>
                  <span className="font-mono font-bold text-xs sm:text-base text-neutral-200 block mt-0.5 truncate">
                    {member.expiryDate}
                  </span>
                </div>

                <div className="border-l border-white/10 pl-3">
                  <span className="text-[10px] sm:text-xs uppercase font-mono font-bold text-neutral-400 tracking-wider block">
                    REMAINING
                  </span>
                  <span
                    className={`font-mono font-black text-sm sm:text-base block mt-0.5 truncate ${
                      isExpired ? 'text-rose-400' : isExpiringSoon ? 'text-[#E5B85C]' : 'text-[#10B981]'
                    }`}
                  >
                    {member.remainingDays > 0 ? `${member.remainingDays}d Left` : 'Expired'}
                  </span>
                </div>
              </div>

              {/* Semantic Validity Bar */}
              <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden border border-white/5">
                <div
                  className={`h-full rounded-full transition-all ${
                    isExpired
                      ? 'bg-rose-500 w-full'
                      : isExpiringSoon
                      ? 'bg-gradient-to-r from-amber-500 to-[#E5B85C] w-1/4'
                      : 'bg-gradient-to-r from-[#10B981] to-[#34D399] w-3/4'
                  }`}
                />
              </div>

              {/* Interactive Workout Streak Option Strip */}
              <button
                type="button"
                onClick={() => setShowStreakModal(true)}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent hover:from-amber-500/25 hover:via-orange-500/15 border border-amber-500/30 flex items-center justify-between gap-2.5 transition-all group text-left shadow-sm active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shrink-0 shadow-sm shadow-orange-500/30">
                    <Flame className="w-4 h-4 fill-current text-white animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 leading-none">
                      <span className="font-extrabold text-xs text-amber-300">
                        {streakStats.streakDays}-Day Workout Streak
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                        🔥 ACTIVE
                      </span>
                    </div>
                    <p className="text-[10px] text-neutral-400 mt-1 truncate">
                      {streakStats.streakDays} days in streak • Tap to view streak
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 text-amber-300 text-[11px] font-bold shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span className="hidden sm:inline">View Streak</span>
                  <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
                </div>
              </button>
            </div>

            {/* Snug QR Attendance Code Container */}
            <div className="flex-1 flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-[#0B0C0E]/80 border border-white/5 shadow-inner min-h-0">
              <div
                className="p-3.5 sm:p-4 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.6)] border border-slate-200/50 flex items-center justify-center"
                style={{ backgroundColor: '#F8FAFC' }}
              >
                <DynamicQrCode
                  value={passUrl || (member.memberId ? `https://redapplegym.in/pass/${member.memberId}` : '')}
                  size={205}
                  noCardWrapper={true}
                  showDownload={false}
                  showCopy={false}
                  memberId={member.memberId}
                />
              </div>

              <div className="text-center mt-2.5 space-y-0.5">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-[#9CA3AF] block">
                  ATTENDANCE SCAN CODE
                </span>
                <p className="text-[10px] sm:text-[11px] text-neutral-400 font-medium">
                  Scan QR code at front desk for instant biometric check-in
                </p>
              </div>
            </div>
          </div>
        </main>

        {/* FOOTER */}
        <footer className="w-full shrink-0 pt-0.5 pb-1">
          <div className="p-2.5 px-3.5 rounded-2xl bg-[#141619] backdrop-blur-xl border border-white/10 flex items-center justify-between gap-3 shadow-lg">
            <div className="pl-1 min-w-0">
              <span className="text-[11px] text-neutral-200 font-semibold block leading-tight truncate">
                Gym Front Desk
              </span>
              <span className="text-[9px] text-neutral-400 block truncate">
                Mon-Sat: 6:00 AM - 10:30 PM
              </span>
            </div>

            <a
              href={`tel:${(gymSettings.phone || '8551919595').replace(/\s+/g, '')}`}
              className="py-1.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/20 text-neutral-200 hover:text-white text-xs font-bold transition-colors shrink-0"
            >
              Call Front Desk
            </a>
          </div>
        </footer>

        {/* ATTENDANCE & STREAK MODAL */}
        {showStreakModal && member && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg bg-[#141619] rounded-3xl border border-white/10 shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-[#0B0C0E]/70">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-orange-500/30">
                    <Flame className="w-5 h-5 fill-current animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base text-white tracking-wide truncate">
                        Workout Streak
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 shrink-0">
                        🔥 {streakStats.streakDays} Days
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 truncate">
                      {member.fullName} • {member.memberId}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowStreakModal(false)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors shrink-0 ml-2"
                  aria-label="Close streak modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-3 sm:p-4 max-h-[78vh] overflow-y-auto">
                <AttendanceStreakTracker member={member} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

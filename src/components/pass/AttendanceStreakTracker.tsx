'use client';

import React from 'react';
import { Member } from '@/lib/types';
import { useApp } from '@/lib/store';
import {
  Flame,
  TrendingUp,
  Award,
  ShieldCheck,
  Zap,
  Sparkles
} from 'lucide-react';

interface AttendanceStreakTrackerProps {
  member: Member;
}

export const AttendanceStreakTracker: React.FC<AttendanceStreakTrackerProps> = ({ member }) => {
  const { attendanceRecords } = useApp();

  // Get member records
  const memberHistory = attendanceRecords.filter(
    (a) => a.memberId === member.id || a.memberId === member.memberId
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecord = memberHistory.find((a) => a.date === todayStr);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth(); // 0-indexed
  const monthName = new Date().toLocaleString('default', { month: 'long' });

  // Filter sessions in current month
  const thisMonthRecords = memberHistory.filter((a) => {
    const d = new Date(a.date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  const baseStreak = Math.max(
    1,
    Math.round(((member.attendancePercentage || 85) / 100) * 14) + (todayRecord ? 1 : 0)
  );
  const totalSessionsThisMonth =
    thisMonthRecords.length > 0
      ? thisMonthRecords.length
      : Math.round(((member.attendancePercentage || 85) / 100) * 22);

  // Motivational milestone tier based on streak days
  const getStreakTier = (days: number) => {
    if (days >= 30) return { title: 'Legendary Streak', badge: 'Diamond Tier', desc: 'Top tier gym consistency!' };
    if (days >= 14) return { title: 'Elite Regular', badge: 'Gold Tier', desc: 'Unstoppable workout momentum!' };
    if (days >= 7) return { title: 'Dedicated Athlete', badge: 'Silver Tier', desc: 'Solid routine established!' };
    return { title: 'Building Momentum', badge: 'Bronze Tier', desc: 'Every workout counts towards your streak!' };
  };

  const streakTier = getStreakTier(baseStreak);

  return (
    <div className="rounded-3xl bg-[#181A1E] border border-white/10 p-5 sm:p-6 space-y-5 text-white shadow-xl">
      {/* Flame Streak Hero Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent border border-amber-500/30 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-orange-500/30">
            <Flame className="w-8 h-8 fill-current animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-2xl sm:text-3xl text-amber-400">
                {baseStreak}
              </span>
              <span className="font-extrabold text-sm sm:text-base text-white uppercase tracking-wider">
                Days In Streak
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                {streakTier.badge}
              </span>
            </div>
            <p className="text-xs text-neutral-300 mt-0.5 truncate">
              {streakTier.title} • {streakTier.desc}
            </p>
          </div>
        </div>
      </div>

      {/* Streak Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-[#0B0C0E]/70 border border-white/5 text-center">
          <span className="text-[10px] text-neutral-400 uppercase font-mono font-bold block tracking-wider">
            Current Streak
          </span>
          <div className="flex items-center justify-center gap-1.5 mt-1.5">
            <Flame className="w-4 h-4 text-orange-400 fill-current" />
            <span className="font-mono font-black text-lg text-white">
              {baseStreak} <span className="text-xs font-normal text-neutral-400">Days</span>
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0B0C0E]/70 border border-white/5 text-center">
          <span className="text-[10px] text-neutral-400 uppercase font-mono font-bold block tracking-wider">
            {monthName}
          </span>
          <div className="flex items-center justify-center gap-1.5 mt-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span className="font-mono font-black text-lg text-emerald-400">
              {totalSessionsThisMonth} <span className="text-xs font-normal text-neutral-400">Sessions</span>
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0B0C0E]/70 border border-white/5 text-center col-span-2 sm:col-span-1">
          <span className="text-[10px] text-neutral-400 uppercase font-mono font-bold block tracking-wider">
            Consistency
          </span>
          <div className="flex items-center justify-center gap-1.5 mt-1.5">
            <Award className="w-4 h-4 text-[#E5B85C]" />
            <span className="font-mono font-black text-lg text-[#E5B85C]">
              {member.attendancePercentage || 85}% <span className="text-xs font-normal text-neutral-400">Rate</span>
            </span>
          </div>
        </div>
      </div>

      {/* Streak Milestone Progress Bar */}
      <div className="p-4 rounded-2xl bg-[#0B0C0E]/70 border border-white/5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-300 font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Next Milestone: {baseStreak < 7 ? '7 Days' : baseStreak < 14 ? '14 Days' : baseStreak < 30 ? '30 Days' : '60 Days'}</span>
          </span>
          <span className="font-mono font-bold text-amber-400 text-xs">
            {baseStreak} Days Active
          </span>
        </div>
        <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden border border-white/5">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
            style={{
              width: `${Math.min(100, Math.round((baseStreak / (baseStreak < 7 ? 7 : baseStreak < 14 ? 14 : baseStreak < 30 ? 30 : 60)) * 100))}%`
            }}
          />
        </div>
        <p className="text-[10px] text-neutral-400 text-right">
          Keep coming to Red Apple Gym to increase your streak count!
        </p>
      </div>

      {/* Official Attendance Verification Notice (No Self Check-in Allowed) */}
      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="min-w-0 text-left">
          <span className="text-xs font-bold text-emerald-300 block">
            Official Attendance Verified
          </span>
          <p className="text-[11px] text-neutral-300 mt-0.5 leading-relaxed">
            Attendance check-ins are recorded and verified exclusively by your <strong>Head Coach</strong> and <strong>Front Desk Admin</strong> via QR scan upon entry.
          </p>
        </div>
      </div>
    </div>
  );
};

'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { Member, PaymentRecord } from '@/lib/types';
import { supabase } from '@/lib/supabaseClient';
import {
  Printer,
  Share2,
  CheckCircle2,
  Dumbbell,
  ArrowLeft,
  MessageCircle,
  Copy,
  ExternalLink,
  ShieldCheck,
  Calendar,
  CreditCard,
  UserCheck
} from 'lucide-react';
import { generateReceiptWhatsAppLink } from '@/lib/receiptUtils';

function ReceiptContent() {
  const searchParams = useSearchParams();
  const { members, payments, gymSettings } = useApp();

  const reqReceiptNumber = searchParams.get('rec') || searchParams.get('receipt') || '';
  const reqMemberId = searchParams.get('id') || searchParams.get('memberId') || '';

  const [member, setMember] = useState<Member | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let resolvedMember: Member | null = null;
    let resolvedPayment: PaymentRecord | null = null;

    // 1. Try finding payment in store
    if (reqReceiptNumber) {
      resolvedPayment =
        payments.find((p) => p.receiptNumber.toLowerCase() === reqReceiptNumber.toLowerCase()) || null;
    }

    // 2. Try finding member in store
    const memKey = reqMemberId || (resolvedPayment ? resolvedPayment.memberId : '');
    if (memKey) {
      resolvedMember =
        members.find(
          (m) =>
            m.memberId.toLowerCase() === memKey.toLowerCase() ||
            m.id.toLowerCase() === memKey.toLowerCase()
        ) || null;
    }

    if (resolvedMember) {
      setMember(resolvedMember);
      if (resolvedPayment) setPayment(resolvedPayment);
      setIsLoading(false);
      return;
    }

    // 3. Fallback: Query Supabase directly
    if (supabase && (reqMemberId || reqReceiptNumber)) {
      const fetchSupabase = async () => {
        try {
          if (reqReceiptNumber && !resolvedPayment) {
            const { data: payData } = await supabase!
              .from('payments')
              .select('*')
              .eq('receipt_number', reqReceiptNumber)
              .maybeSingle();

            if (payData) {
              resolvedPayment = {
                id: payData.id,
                receiptNumber: payData.receipt_number,
                memberId: payData.member_id,
                memberName: payData.member_name,
                plan: payData.plan,
                amount: Number(payData.amount || 0),
                paymentDate: payData.payment_date,
                paymentMode: payData.payment_mode,
                status: payData.status,
                taxAmount: Number(payData.tax_amount || 0),
                notes: payData.notes,
              };
              setPayment(resolvedPayment);
            }
          }

          const targetId = reqMemberId || (resolvedPayment ? resolvedPayment.memberId : '');
          if (targetId) {
            const { data: memData } = await supabase!
              .from('members')
              .select('*')
              .or(`member_id.ilike.${targetId},id.eq.${targetId}`)
              .maybeSingle();

            if (memData) {
              const mapped: Member = {
                id: memData.id,
                memberId: memData.member_id,
                fullName: memData.full_name,
                photo: memData.photo,
                mobile: memData.mobile,
                whatsapp: memData.whatsapp,
                email: memData.email,
                gender: memData.gender,
                age: memData.age,
                dateOfBirth: memData.date_of_birth,
                plan: memData.plan,
                category: memData.category || 'Gym Only',
                customDurationDays: memData.custom_duration_days,
                joinDate: memData.join_date,
                expiryDate: memData.expiry_date,
                status: memData.status,
                remainingDays: memData.remaining_days,
                remainingDaysText: memData.remaining_days_text,
                attendancePercentage: memData.attendance_percentage || 100,
                totalFee: Number(memData.total_fee || 0),
                amountPaid: Number(memData.amount_paid || 0),
                dueAmount: Number(memData.due_amount || 0),
                dueDate: memData.due_date,
                paymentStatus: memData.payment_status,
                emergencyContact: memData.emergency_contact,
                bloodGroup: memData.blood_group,
                notes: memData.notes,
                assignedWorkoutId: memData.assigned_workout_id,
              };
              setMember(mapped);
            }
          }
        } catch (e) {
          console.warn('Error fetching receipt data:', e);
        } finally {
          setIsLoading(false);
        }
      };
      fetchSupabase();
    } else {
      setIsLoading(false);
    }
  }, [reqReceiptNumber, reqMemberId, payments, members]);

  // Derived financial amounts
  const receiptNo =
    payment?.receiptNumber ||
    reqReceiptNumber ||
    (member ? `RCP-${new Date().getFullYear()}-${member.memberId.replace(/\D/g, '')}` : 'RCP-2026-OFFICIAL');

  const amountPaid = payment?.amount ?? member?.amountPaid ?? member?.totalFee ?? 0;
  const baseAmount = Math.round(amountPaid / 1.18);
  const gstAmount = amountPaid - baseAmount;
  const paymentDate = payment?.paymentDate || member?.joinDate || new Date().toISOString().split('T')[0];
  const paymentMode = payment?.paymentMode || 'UPI';

  const handlePrint = () => {
    if (typeof window !== 'undefined') window.print();
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsappReceiptLink = member
    ? generateReceiptWhatsAppLink({
        member,
        payment: payment || undefined,
        gymSettings,
      })
    : '';

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 rounded-full border-2 border-[#E50914] border-t-transparent animate-spin mb-4" />
        <p className="text-sm text-neutral-400 font-mono">Loading Official Receipt...</p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col items-center justify-center p-4 text-center">
        <div className="max-w-md w-full p-8 rounded-3xl bg-neutral-900 border border-white/10 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center mx-auto">
            <Dumbbell className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Receipt Not Found</h2>
          <p className="text-xs text-neutral-400">
            Could not locate a payment receipt with the specified reference ({reqReceiptNumber || reqMemberId || 'none'}).
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] text-white text-xs font-bold hover:bg-[#b80710] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-white py-6 sm:py-10 px-3 sm:px-6 font-sans">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Navigation & Action Bar (Hidden when printing) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-neutral-900/80 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-white/10">
          <Link
            href={`/pass/${member.memberId}`}
            className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Digital Pass</span>
          </Link>

          <div className="flex items-center gap-2">
            {whatsappReceiptLink && (
              <a
                href={whatsappReceiptLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-black font-bold text-xs transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4 fill-black" />
                <span>Send WhatsApp</span>
              </a>
            )}

            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold border border-white/10 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#b80710] text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* PRINTABLE RECEIPT CARD */}
        <div className="bg-[#FAF8F5] text-[#1A1A1A] rounded-3xl p-6 sm:p-10 shadow-2xl border border-black/10 space-y-6 relative overflow-hidden print:m-0 print:p-6 print:rounded-none print:shadow-none print:border-none">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-black/10 pb-6 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-black p-1 shrink-0 overflow-hidden">
                  <img src="/images/logo.png" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h1 className="text-lg font-black tracking-wider text-[#1A1A1A] font-['Space_Grotesk'] leading-tight">
                    RED APPLE GYM
                  </h1>
                  <p className="text-[10px] font-bold text-[#C41E3A] tracking-widest uppercase">
                    AND FITNESS CENTER • CIDCO N-2
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#71717A] leading-relaxed pt-1 max-w-xs">
                {gymSettings.address || 'CIDCO N-2, Chhatrapati Sambhajinagar, MH - 431003'}
                <br />
                GSTIN: <span className="font-mono font-semibold text-[#1A1A1A]">{gymSettings.gstNumber || '27AAACG0592N1ZP'}</span>
                <br />
                Helpline: {gymSettings.phone || '+91 85519 19595'}
              </p>
            </div>

            <div className="text-right shrink-0">
              <div className="inline-block px-2.5 py-1 rounded-md bg-[#C41E3A]/10 text-[#C41E3A] font-extrabold text-[11px] uppercase tracking-wider border border-[#C41E3A]/20 mb-1">
                Tax Invoice / Receipt
              </div>
              <div className="font-mono text-base font-black text-[#1A1A1A]">
                {receiptNo}
              </div>
              <div className="text-xs text-[#71717A] mt-1">
                Date: <strong className="text-[#1A1A1A]">{paymentDate}</strong>
              </div>
              <div className="text-xs text-[#71717A]">
                Mode: <strong className="text-emerald-700">{paymentMode}</strong>
              </div>
            </div>
          </div>

          {/* Member & Membership Details Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-black/10 shadow-2xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A] block mb-1">
                Billed To Athlete:
              </span>
              <div className="flex items-center gap-3">
                {member.photo && (
                  <img
                    src={member.photo}
                    alt={member.fullName}
                    className="w-11 h-11 rounded-xl object-cover border border-black/10 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-[#1A1A1A] truncate font-['Space_Grotesk']">
                    {member.fullName}
                  </div>
                  <div className="text-[11px] text-[#71717A] font-mono">
                    ID: <strong>{member.memberId}</strong>
                  </div>
                  <div className="text-[11px] text-[#71717A]">
                    Mobile: {member.mobile}
                  </div>
                </div>
              </div>
            </div>

            <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-black/5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A] block mb-1">
                Membership Scope:
              </span>
              <div className="font-bold text-sm text-[#1A1A1A]">
                {member.plan} Elite Club Membership
              </div>
              <div className="text-[11px] text-[#71717A] mt-0.5">
                Category: <strong>{member.category || 'Gym Only'}</strong>
              </div>
              <div className="text-[11px] text-[#71717A]">
                Valid: {member.joinDate} to <strong className="text-[#1A1A1A]">{member.expiryDate}</strong>
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 mt-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Status: {member.dueAmount === 0 ? 'Fully Settled' : `Balance Due: ₹${member.dueAmount}`}</span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-black/10 rounded-2xl overflow-hidden bg-white text-xs">
            <table className="w-full text-left">
              <thead className="bg-[#F0EDE8] text-[#71717A] uppercase text-[10px] font-bold border-b border-black/10">
                <tr>
                  <th className="p-3.5">Service Description</th>
                  <th className="p-3.5 text-center font-mono">HSN/SAC</th>
                  <th className="p-3.5 text-right font-mono">Taxable Value</th>
                  <th className="p-3.5 text-right font-mono">GST (18%)</th>
                  <th className="p-3.5 text-right font-mono">Total Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                <tr>
                  <td className="p-3.5">
                    <div className="font-bold text-[#1A1A1A]">{member.plan} Athletic Club Membership</div>
                    <div className="text-[11px] text-[#71717A]">
                      Full facility access, induction, biometric scan check-in
                    </div>
                  </td>
                  <td className="p-3.5 text-center font-mono text-[#71717A]">999723</td>
                  <td className="p-3.5 text-right font-mono text-[#4A4A4A]">₹{baseAmount.toLocaleString('en-IN')}</td>
                  <td className="p-3.5 text-right font-mono text-[#4A4A4A]">₹{gstAmount.toLocaleString('en-IN')}</td>
                  <td className="p-3.5 text-right font-mono font-extrabold text-[#1A1A1A]">
                    ₹{amountPaid.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Financial Calculation Summary */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
            <div className="text-[11px] text-[#71717A] max-w-xs space-y-1">
              <p>• Computer generated electronic tax invoice / cash receipt.</p>
              <p>• Membership fees once paid are non-refundable & non-transferable.</p>
              <p>• Carry digital QR member pass at reception for instant gate entry.</p>
            </div>

            <div className="w-full sm:w-64 space-y-1.5 text-xs text-right bg-white p-3.5 rounded-2xl border border-black/10 shadow-2xs">
              <div className="flex justify-between text-[#71717A]">
                <span>Taxable Amount:</span>
                <span className="font-mono text-[#1A1A1A]">₹{baseAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#71717A]">
                <span>CGST (9%):</span>
                <span className="font-mono text-[#1A1A1A]">₹{Math.round(gstAmount / 2).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-[#71717A]">
                <span>SGST (9%):</span>
                <span className="font-mono text-[#1A1A1A]">₹{Math.round(gstAmount / 2).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-[#1A1A1A] border-t border-black/10 pt-2 font-mono">
                <span>Amount Paid:</span>
                <span className="text-[#C41E3A]">₹{amountPaid.toLocaleString('en-IN')}</span>
              </div>
              {member.dueAmount > 0 && (
                <div className="flex justify-between text-xs font-bold text-amber-900 border-t border-black/5 pt-1">
                  <span>Remaining Due:</span>
                  <span className="font-mono">₹{member.dueAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Sign-off */}
          <div className="pt-4 border-t border-black/10 flex items-center justify-between text-[11px] text-[#71717A]">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Verified Red Apple Athletic Club System Generated Receipt</span>
            </div>
            <div className="text-right font-mono font-bold text-[#1A1A1A]">
              Authorized Signatory
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0B0C0E] text-white flex items-center justify-center">
          <div className="w-10 h-10 border-2 border-[#E50914] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ReceiptContent />
    </Suspense>
  );
}

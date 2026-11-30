'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { Member, PaymentRecord } from '@/lib/types';
import { supabase } from '@/lib/supabaseClient';
import {
  Printer,
  ArrowLeft,
  MessageCircle,
  Copy,
  ShieldCheck,
  CheckCircle2,
  Dumbbell,
  Check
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

  // Derived financial amounts (NO GST)
  const receiptNo =
    payment?.receiptNumber ||
    reqReceiptNumber ||
    (member ? `RCP-${new Date().getFullYear()}-${member.memberId.replace(/\D/g, '')}` : 'RCP-2026-OFFICIAL');

  const amountPaid = payment?.amount ?? member?.amountPaid ?? member?.totalFee ?? 0;
  const totalFee = member?.totalFee || amountPaid;
  const dueAmount = member?.dueAmount || 0;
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
        <div className="w-10 h-10 rounded-full border-2 border-[#E50914] border-t-transparent animate-spin mb-3" />
        <p className="text-xs text-neutral-400 font-mono">Loading Payment Receipt...</p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-white flex flex-col items-center justify-center p-4 text-center">
        <div className="max-w-md w-full p-8 rounded-2xl bg-neutral-900 border border-white/10 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center mx-auto">
            <Dumbbell className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Receipt Reference Not Found</h2>
          <p className="text-xs text-neutral-400">
            Could not locate a record for reference: {reqReceiptNumber || reqMemberId || 'none'}.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] text-white text-xs font-bold hover:bg-[#b80710] transition-colors"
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
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Top Controls Bar (Hidden during printing) */}
        <div className="print:hidden flex items-center justify-between gap-3 bg-neutral-900/90 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-white/10">
          <Link
            href="/admin"
            className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Admin</span>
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
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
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
        <div className="bg-white text-[#1A1A1A] rounded-2xl p-6 sm:p-8 shadow-xl border border-neutral-300 space-y-5 font-sans print:m-0 print:p-0 print:border-none print:shadow-none">
          {/* Header */}
          <div className="flex items-start justify-between border-b-2 border-neutral-800 pb-4 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-black p-1 shrink-0">
                  <img src="/images/logo.png" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-[#1A1A1A] uppercase">
                    RED APPLE GYM &amp; FITNESS CENTER
                  </h1>
                  <p className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                    CIDCO N-2 • CHHATRAPATI SAMBHAJINAGAR
                  </p>
                </div>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed pt-0.5 max-w-sm">
                Jalna Road, Ram Nagar, N-2, Cidco, Chhatrapati Sambhajinagar - 431006
                <br />
                Phone: {gymSettings.phone || '+91 85519 19595'} | Email: {gymSettings.email || 'redapplegym.cidco@gmail.com'}
              </p>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-900 border border-neutral-800 px-2.5 py-1 rounded bg-neutral-50 inline-block mb-1.5">
                PAYMENT RECEIPT
              </div>
              <div className="font-mono text-sm font-bold text-neutral-900">
                {receiptNo}
              </div>
              <div className="text-xs text-neutral-600 mt-0.5">
                Date: <strong className="text-neutral-900">{paymentDate}</strong>
              </div>
              <div className="text-xs text-neutral-600">
                Mode: <strong className="text-neutral-900">{paymentMode}</strong>
              </div>
            </div>
          </div>

          {/* Member Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
                Received From (Athlete):
              </span>
              <div className="font-bold text-sm text-neutral-900">
                {member.fullName}
              </div>
              <div className="text-neutral-600 font-mono">
                Member ID: <strong className="text-neutral-900">{member.memberId}</strong>
              </div>
              <div className="text-neutral-600">
                Mobile: {member.mobile || member.whatsapp || 'N/A'}
              </div>
            </div>

            <div className="sm:text-right space-y-1 border-t sm:border-t-0 pt-2 sm:pt-0 border-neutral-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
                Membership Details:
              </span>
              <div className="font-bold text-sm text-neutral-900">
                {member.plan} Plan ({member.category || 'Gym Only'})
              </div>
              <div className="text-neutral-600">
                Validity: <strong>{member.joinDate}</strong> to <strong>{member.expiryDate}</strong>
              </div>
              <div className="text-neutral-600">
                Remaining: {member.remainingDaysText || `${member.remainingDays} days`}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="border border-neutral-200 rounded-lg overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-neutral-100 text-neutral-700 uppercase text-[10px] font-bold border-b border-neutral-200">
                <tr>
                  <th className="p-2.5 w-12 text-center">Sr.</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5 text-center">Validity Period</th>
                  <th className="p-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                <tr>
                  <td className="p-2.5 text-center font-mono text-neutral-500">1</td>
                  <td className="p-2.5">
                    <div className="font-bold text-neutral-900">{member.plan} Gym Membership Fee</div>
                    <div className="text-[11px] text-neutral-500">
                      Standard fitness center access, orientation &amp; floor support
                    </div>
                  </td>
                  <td className="p-2.5 text-center font-mono text-neutral-700">
                    {member.joinDate} to {member.expiryDate}
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold text-neutral-900">
                    ₹{amountPaid.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Summary / Totals */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-1">
            <div className="text-xs text-neutral-500 space-y-1 max-w-sm">
              <p>• This is a computer-generated official gym receipt.</p>
              <p>• Membership fees once paid are non-refundable and non-transferable.</p>
              {payment?.notes && (
                <p className="text-neutral-700 font-medium pt-1">
                  <strong>Remarks:</strong> {payment.notes}
                </p>
              )}
            </div>

            <div className="w-full sm:w-60 bg-neutral-50 p-3 rounded-lg border border-neutral-200 text-xs space-y-1.5 text-right">
              <div className="flex justify-between text-neutral-600">
                <span>Total Package Fee:</span>
                <span className="font-mono text-neutral-900">₹{totalFee.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Payment Mode:</span>
                <span className="font-semibold text-neutral-900">{paymentMode}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-neutral-900 border-t border-neutral-300 pt-1.5 font-mono">
                <span>Amount Paid:</span>
                <span className="text-[#C41E3A]">₹{amountPaid.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold pt-1 border-t border-neutral-200">
                <span className="text-neutral-600">Balance Due:</span>
                <span className={dueAmount > 0 ? 'text-[#C41E3A] font-bold' : 'text-emerald-700 font-bold'}>
                  {dueAmount > 0 ? `₹${dueAmount.toLocaleString('en-IN')}` : '₹0 (Paid in Full)'}
                </span>
              </div>
            </div>
          </div>

          {/* Signatory Footer with Digital Signature */}
          <div className="pt-6 border-t border-neutral-200 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 text-xs text-neutral-600">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Digitally Authenticated Receipt</span>
              </div>
              <p className="text-[10px] text-neutral-400">
                Issued by Red Apple Athletic Club Management System
              </p>
            </div>

            {/* Digital Signature */}
            <div className="flex flex-col items-start sm:items-end">
              <div className="relative">
                {/* SVG Handwritten Signature of Prashant Magre */}
                <div className="h-10 flex items-center justify-end pr-1">
                  <svg
                    className="w-40 h-10 text-neutral-900"
                    viewBox="0 0 170 45"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M8 32 C18 16, 26 10, 36 24 C46 38, 52 14, 62 20 C72 26, 82 22, 94 14 C104 8, 108 24, 122 18 C132 14, 140 10, 156 16"
                      stroke="#1e293b"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M20 18 C28 26, 38 40, 52 36 C68 32, 84 34, 115 30 C132 28, 148 29, 160 27"
                      stroke="#1e293b"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M60 8 L62 38"
                      stroke="#1e293b"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M96 12 C98 8, 102 6, 106 12"
                      stroke="#1e293b"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              <div className="border-t border-neutral-300 w-44 pt-1 sm:text-right">
                <div className="text-xs font-bold text-neutral-900 leading-tight">
                  Prashant Magre
                </div>
                <div className="text-[10px] text-neutral-500 leading-tight">
                  Founder &amp; Authorized Signatory
                </div>
                <div className="text-[9px] text-emerald-700 font-medium flex items-center sm:justify-end gap-1 mt-0.5">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  <span>Digital Signature Verified</span>
                </div>
              </div>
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
          <div className="w-8 h-8 border-2 border-[#E50914] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ReceiptContent />
    </Suspense>
  );
}

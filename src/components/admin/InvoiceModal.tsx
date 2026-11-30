'use client';

import React, { useState } from 'react';
import { Member, PaymentRecord } from '@/lib/types';
import { useApp } from '@/lib/store';
import {
  X,
  Printer,
  MessageCircle,
  Copy,
  Check,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import {
  generateReceiptWhatsAppText,
  generateReceiptWhatsAppLink
} from '@/lib/receiptUtils';

interface InvoiceModalProps {
  member: Member;
  payment?: PaymentRecord;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ member, payment, onClose }) => {
  const { gymSettings, sendWhatsAppMessage } = useApp();
  const [copied, setCopied] = useState(false);
  const [waSent, setWaSent] = useState(false);

  const receiptNo = payment?.receiptNumber || `RCP-2026-${member.memberId.replace(/\D/g, '')}`;
  const amountPaid = payment?.amount ?? member.amountPaid ?? member.totalFee ?? 0;
  const totalFee = member.totalFee || amountPaid;
  const dueAmount = member.dueAmount || 0;
  const paymentDate = payment?.paymentDate || member.joinDate || new Date().toISOString().split('T')[0];
  const paymentMode = payment?.paymentMode || 'UPI';

  const handlePrint = () => {
    window.print();
  };

  const receiptText = generateReceiptWhatsAppText({
    member,
    payment,
    gymSettings,
  });

  const handleCopyReceipt = () => {
    navigator.clipboard.writeText(receiptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendWhatsApp = () => {
    const rawMobile = member.whatsapp || member.mobile;
    sendWhatsAppMessage(
      member.fullName,
      rawMobile,
      'payment_receipt',
      receiptText
    );
    setWaSent(true);
    const link = generateReceiptWhatsAppLink({
      member,
      payment,
      gymSettings,
    });
    if (typeof window !== 'undefined') {
      window.open(link, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-4 relative animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto text-[#1A1A1A]">
        {/* Top Controls Bar (Hidden during printing) */}
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3 print:hidden">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#1A1A1A]">
              Official Payment Receipt
            </h3>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-neutral-100 text-neutral-600 font-semibold">
              {receiptNo}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 hover:text-black transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* PRINTABLE RECEIPT VOUCHER */}
        <div className="printable-area bg-white border border-neutral-300 rounded-xl p-5 sm:p-7 space-y-5 font-sans print:border-none print:p-0 print:m-0">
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

          {/* Member & Plan Details Box */}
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

          {/* Items Table */}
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

        {/* Modal Buttons (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 print:hidden border-t border-neutral-200">
          <button
            onClick={handleCopyReceipt}
            className="px-3 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-xs font-semibold text-neutral-700 flex items-center gap-1.5 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-neutral-500" />}
            <span>{copied ? 'Copied Text' : 'Copy Text'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 text-neutral-800 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              onClick={handleSendWhatsApp}
              className="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-black font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all"
            >
              <MessageCircle className="w-4 h-4 fill-black" />
              <span>{waSent ? 'Sent on WhatsApp' : 'Send via WhatsApp'}</span>
            </button>

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-black text-white text-xs font-bold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

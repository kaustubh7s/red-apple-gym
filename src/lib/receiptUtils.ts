import { Member, PaymentRecord, GymSettings } from './types';

export interface ReceiptMessageParams {
  member: Member;
  payment?: PaymentRecord;
  gymSettings: GymSettings;
  origin?: string;
  notes?: string;
}

export function generateReceiptNumber(member?: Member): string {
  const year = new Date().getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  if (member?.memberId) {
    const num = member.memberId.replace(/\D/g, '');
    return `RCP-${year}-${num || randomSuffix}`;
  }
  return `RCP-${year}-${randomSuffix}`;
}

export function generatePublicReceiptUrl(params: {
  receiptNumber?: string;
  memberId: string;
  origin?: string;
}): string {
  const base = params.origin || (typeof window !== 'undefined' ? window.location.origin : 'https://redapplefitness.netlify.app');
  const query = new URLSearchParams();
  if (params.receiptNumber) query.set('rec', params.receiptNumber);
  if (params.memberId) query.set('id', params.memberId);
  return `${base}/receipt?${query.toString()}`;
}

export function generateReceiptWhatsAppText(params: ReceiptMessageParams): string {
  const { member, payment, gymSettings } = params;
  const receiptNo = payment?.receiptNumber || generateReceiptNumber(member);
  const amountPaid = payment?.amount ?? member.amountPaid ?? member.totalFee;
  const payMode = payment?.paymentMode || 'UPI';
  const payDate = payment?.paymentDate || new Date().toISOString().split('T')[0];
  const balanceDue = member.dueAmount || 0;

  return `*RED APPLE GYM • CIDCO N-2*
*Fee Payment Receipt*

• *Receipt No:* ${receiptNo}
• *Date:* ${payDate}
• *Member:* ${member.fullName} (${member.memberId})
• *Plan:* ${member.plan}
• *Amount Paid:* ₹${amountPaid.toLocaleString('en-IN')} (${payMode})
• *Valid Till:* ${member.expiryDate}
${balanceDue > 0 ? `• *Balance Due:* ₹${balanceDue.toLocaleString('en-IN')}\n` : ''}
✍️ *Digitally Signed by:* Prashant Magre (Founder)
📞 *Helpdesk:* ${gymSettings.phone || '+91 85519 19595'}`;
}

export function generateReceiptWhatsAppLink(params: ReceiptMessageParams): string {
  const text = generateReceiptWhatsAppText(params);
  const rawMobile = params.member.whatsapp || params.member.mobile || '';
  const cleanMobile = rawMobile.replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanMobile}?text=${encodeURIComponent(text)}`;
}

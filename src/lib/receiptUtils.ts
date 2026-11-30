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
  const { member, payment, gymSettings, origin, notes } = params;
  const receiptNo = payment?.receiptNumber || generateReceiptNumber(member);
  const amountPaid = payment?.amount ?? member.amountPaid ?? member.totalFee;
  const payMode = payment?.paymentMode || 'UPI';
  const payDate = payment?.paymentDate || new Date().toISOString().split('T')[0];
  const balanceDue = member.dueAmount || 0;
  const receiptLink = generatePublicReceiptUrl({
    receiptNumber: receiptNo,
    memberId: member.memberId,
    origin,
  });
  const passBase = origin || (typeof window !== 'undefined' ? window.location.origin : 'https://redapplefitness.netlify.app');
  const passLink = `${passBase}/pass/${member.memberId}`;

  const paymentStatusText =
    balanceDue === 0
      ? '✅ Paid in Full (No balance)'
      : `⚠️ Part Payment (Balance Due: ₹${balanceDue.toLocaleString('en-IN')})`;

  return `*🧾 RED APPLE GYM & FITNESS CENTER*
*OFFICIAL PAYMENT RECEIPT*
━━━━━━━━━━━━━━━━━━━━━
*Receipt No:* ${receiptNo}
*Date:* ${payDate}
*Member:* ${member.fullName} (${member.memberId})
*Package:* ${member.plan} Plan
*Valid Till:* ${member.expiryDate}

*💰 PAYMENT BREAKDOWN:*
• Amount Received: *₹${amountPaid.toLocaleString('en-IN')}*
• Payment Mode: *${payMode}*
• Total Plan Fee: ₹${member.totalFee.toLocaleString('en-IN')}
• Payment Status: ${paymentStatusText}
${payment?.notes || notes ? `• Remarks: ${payment?.notes || notes}\n` : ''}━━━━━━━━━━━━━━━━━━━━━
📄 *View Digital Receipt:*
${receiptLink}

📱 *Digital Member Pass:*
${passLink}

*Red Apple Athletic Club (CIDCO N-2)*
📍 Cidco N-2, Chhatrapati Sambhajinagar
📞 Front Desk: ${gymSettings.phone || '+91 85519 19595'}
_Thank you for your payment! Keep pushing your limits! 💪🏋️_`;
}

export function generateReceiptWhatsAppLink(params: ReceiptMessageParams): string {
  const text = generateReceiptWhatsAppText(params);
  const rawMobile = params.member.whatsapp || params.member.mobile || '';
  const cleanMobile = rawMobile.replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanMobile}?text=${encodeURIComponent(text)}`;
}

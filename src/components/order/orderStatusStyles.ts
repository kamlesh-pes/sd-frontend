export const orderStatusStyles: Record<string, { badgeClassName: string; chartColor: string }> = {
  PENDING: { badgeClassName: 'bg-[#FEF3C7] text-[#92400E]', chartColor: '#92400E' },
  CONFIRMED: { badgeClassName: 'bg-[#DBEAFE] text-[#1D4ED8]', chartColor: '#1D4ED8' },
  PACKED: { badgeClassName: 'bg-[#EDE9FE] text-[#6D28D9]', chartColor: '#6D28D9' },
  SHIPPED: { badgeClassName: 'bg-[#DBEAFE] text-[#1D4ED8]', chartColor: '#1D4ED8' },
  OUT_FOR_DELIVERY: { badgeClassName: 'bg-[#CFFAFE] text-[#0E7490]', chartColor: '#0E7490' },
  DELIVERED: { badgeClassName: 'bg-[#DCFCE7] text-[#15803D]', chartColor: '#15803D' },
  CANCELLED: { badgeClassName: 'bg-[#FEE2E2] text-[#B91C1C]', chartColor: '#B91C1C' },
}

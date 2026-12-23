export type RentPeriod = {
  key: string;
  dueDate: Date;
};

export function monthKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getLeaseRentPeriods(startValue: Date | string, endValue: Date | string): RentPeriod[] {
  const start = startValue instanceof Date ? startValue : new Date(startValue);
  const end = endValue instanceof Date ? endValue : new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];

  const periods: RentPeriod[] = [];
  const startYear = start.getUTCFullYear();
  const startMonth = start.getUTCMonth();
  const billingDay = start.getUTCDate();
  let year = startYear;
  let month = startMonth;

  while (year < end.getUTCFullYear() || (year === end.getUTCFullYear() && month <= end.getUTCMonth())) {
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const dueDate = new Date(Date.UTC(year, month, Math.min(billingDay, lastDay)));
    if (dueDate >= start && dueDate <= end) {
      periods.push({ key: monthKey(dueDate), dueDate });
    }

    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return periods;
}

export function periodPaid(period: RentPeriod, payments: { period: Date | string; amount: number }[]) {
  return payments
    .filter((payment) => monthKey(payment.period) === period.key)
    .reduce((total, payment) => total + payment.amount, 0);
}

/** Fixed methods from the supplied archive; existing owner settings always win. */
const DEFAULT_PAYMENT_TYPES = [
  { code: "nagad", pay_id: 1, name: "NAGAD", system_name: "Nagad", sort: 1, active: true },
  { code: "bkash", pay_id: 2, name: "Bkash", system_name: "bKash", sort: 2, active: true },
  { code: "sm-nagad", pay_id: 3, name: "Send Money Nagad", system_name: "Manual Nagad", sort: 3, active: true },
  { code: "sm-bkash", pay_id: 4, name: "Send Money Bkash", system_name: "Manual bKash", sort: 4, active: true },
  { code: "usdt", pay_id: 5, name: "USDT—TRC20", system_name: "USDT-TRC20", sort: 5, active: false },
  { code: "bep20", pay_id: 6, name: "USDT—BEP20", system_name: "USDT-BEP20", sort: 6, active: false },
  { code: "jazzcash", pay_id: 7, name: "JazzCash", system_name: "JazzCash", sort: 7, active: false },
  { code: "easypaisa", pay_id: 8, name: "Easypaisa", system_name: "Easypaisa", sort: 8, active: false },
];

export function missingPaymentTypes(existing: string[]) {
  const have = new Set(existing);
  return DEFAULT_PAYMENT_TYPES.filter(row => !have.has(row.code)).map(row => ({
    ...row, icon_url: "", icon_url2: "", min_price: 0, max_price: 0, rifts: 0, deleted: false,
  }));
}
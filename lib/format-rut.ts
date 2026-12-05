// Keep the check digit separate even for older, shorter RUTs.
export function formatRut(value: string) {
  const compact = value.trim().toUpperCase().replace(/[.\s-]/g, "");
  if (!/^\d{1,8}[\dK]$/.test(compact)) return value;
  const digits = compact.slice(0, -1);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + compact.slice(-1);
}

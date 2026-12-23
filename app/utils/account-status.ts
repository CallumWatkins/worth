export function isAccountClosed(closedDate: string | null | undefined, today: string) {
  return closedDate != null && closedDate <= today;
}

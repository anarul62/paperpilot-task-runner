/** Client profile edits never include balance, identity or administrator fields. */
export function cloudProfilePatch(account: { nickname: string; wallet?: string }) {
  return { nickname: account.nickname, wallet: account.wallet ?? '' };
}
export const MIN_LEN: number;
export type LockRecord = {
  v: number;
  iter: number;
  pw: { salt: string; hash: string };
  rec: { salt: string; hash: string };
};
export function checkPassword(pw: string): string | null;
export function createRecord(password: string): Promise<{ record: LockRecord; recoveryCode: string }>;
export function verifyPassword(record: LockRecord, pw: string): Promise<boolean>;
export function verifyRecovery(record: LockRecord, code: string): Promise<boolean>;
export function withNewPassword(record: LockRecord, password: string): Promise<LockRecord>;
export function createLimiter(now?: () => number): { waitMs(): number; fail(): void; ok(): void };
export function makeRecoveryCode(): string;

import { getFirebaseAuth } from './firebaseClient';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): string {
  const errObj = error instanceof Error ? error : new Error(String(error));
  const currentUser = getFirebaseAuth()?.currentUser ?? null;

  const providerInfo =
    currentUser?.providerData.map((p) => ({
      providerId: p.providerId,
      email: p.email,
    })) ?? [];

  const payload = {
    error: errObj.message || String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo,
    },
  };

  const jsonString = JSON.stringify(payload);
  console.error('[FirestoreError]', jsonString);
  return jsonString;
}

export function toReadableError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

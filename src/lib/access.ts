import type { Prisma, RoleKey } from "@prisma/client";
import { cache } from "react";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import type { PermissionKey } from "@/lib/permissions";

export { hashPassword } from "@/lib/password";
export { permissionTitles, type PermissionKey } from "@/lib/permissions";

export type Actor = {
  id: string;
  name: string;
  email: string;
  role: RoleKey;
  permissions: string[];
};

export class AccessError extends Error {
  constructor(public readonly status: 401 | 403) {
    super(status === 401 ? "Sign in to continue." : "Your role does not allow this action.");
    this.name = "AccessError";
  }
}

export const getActor = cache(async (): Promise<Actor | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      active: true,
      sessionVersion: true,
      role: { select: { key: true, permissions: { select: { key: true } } } },
    },
  });

  if (!user?.active || user.sessionVersion !== session.user.sessionVersion) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.key,
    permissions: user.role.permissions.map((permission) => permission.key),
  };
});

export function hasPermission(actor: Actor | null, key: PermissionKey) {
  return actor?.permissions.includes(key) ?? false;
}

export async function requirePermission(key: PermissionKey) {
  const actor = await getActor();
  if (!actor) throw new AccessError(401);
  if (!hasPermission(actor, key)) throw new AccessError(403);
  return actor;
}

export function audit(
  actor: Pick<Actor, "id"> | null,
  action: string,
  entity: string,
  entityId?: string,
  details: Prisma.InputJsonValue = {},
  client: Pick<Prisma.TransactionClient, "auditLog"> = db,
) {
  return client.auditLog.create({ data: { actorId: actor?.id, action, entity, entityId, details } });
}
